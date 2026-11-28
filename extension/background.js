/**
 * 백그라운드: 페이지가 통째로 새로 로드되는 사이트(리크루터 '다음' = 저장 후 새로고침 등)에서 이어서 진행.
 *
 * 탭에서 확장을 쓰면 페이지가 '세션'을 알려 줌 (aaSession: 프로필·옵션·지금까지 단계·모드).
 * 같은 탭에서 같은 사이트(origin)의 새 페이지가 다 열리면:
 *   - mode 'auto'  ('채우고 다음 단계로' 진행 중 '다음'으로 넘어감) → 확장을 다시 넣고 이어서 진행
 *   - mode 'manual' (직접 '다음'을 누름 등)                          → 결과 패널만 다시 띄움 (버튼을 눌러야 채움)
 * 패널 '닫기', 다른 사이트로 이동, 탭 닫기, 30분 경과, 자동 이어가기 10번이면 끝.
 * 세션은 chrome.storage.session(메모리, 브라우저 닫으면 사라짐)에만 둔다.
 */
const CONTENT_FILES = [
  'shared/schema.js',
  'content/util.js',
  'content/dictionary.js',
  'content/adapters.js',
  'content/sites/fairy.js',
  'content/sites/jobnlab.js',
  'content/sites/airecruit.js',
  'content/sites/recruiter.js',
  'content/sites/yonsei.js',
  'content/scanner.js',
  'content/filler.js',
  'content/panel.js',
  'content/autopilot.js',
  'content/main.js',
];
const TTL = 30 * 60 * 1000;
const MAX_RESUMES = 10;
const key = (tabId) => `aa:${tabId}`;

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab && sender.tab.id;
  if (tabId == null || !msg || sender.frameId !== 0) return;
  if (msg.type === 'aaSession') {
    let origin = '';
    try { origin = new URL(sender.url).origin; } catch (e) { return; }
    chrome.storage.session.get(key(tabId)).then((r) => {
      const prev = r[key(tabId)] || {};
      chrome.storage.session.set({
        [key(tabId)]: {
          payload: msg.payload, mode: msg.mode, steps: msg.steps || [], origin,
          resumes: msg.mode === 'auto' && prev.origin === origin ? prev.resumes || 0 : 0,
          expires: Date.now() + TTL,
        },
      });
    });
  } else if (msg.type === 'aaSessionEnd') {
    chrome.storage.session.remove(key(tabId));
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== 'complete' || !tab || !tab.url) return;
  const k = key(tabId);
  const st = (await chrome.storage.session.get(k))[k];
  if (!st) return;
  let origin = '';
  try { origin = new URL(tab.url).origin; } catch (e) { /* noop */ }
  if (Date.now() > st.expires || origin !== st.origin) { await chrome.storage.session.remove(k); return; }
  const auto = st.mode === 'auto' && st.resumes < MAX_RESUMES;
  await chrome.storage.session.set({ [k]: Object.assign({}, st, { resumes: st.resumes + (auto ? 1 : 0), mode: auto ? 'auto' : 'manual' }) });
  try {
    const target = { tabId, frameIds: [0] };
    await chrome.scripting.executeScript({ target, files: CONTENT_FILES });
    await chrome.scripting.executeScript({
      target,
      func: (isAuto, payload, steps) => {
        const AA = self.AutoApply;
        if (!AA || !AA.run) return;
        const p = Object.assign({}, payload, { options: Object.assign({}, payload.options, { prevSteps: steps }) });
        AA.run(isAuto ? 'autopilotStart' : 'panelIdle', p);
      },
      args: [auto, st.payload, st.steps],
    });
  } catch (e) {
    // 확장을 넣을 수 없는 페이지 (크롬 설정 화면 등) — 무시
  }
});

chrome.tabs.onRemoved.addListener((tabId) => { chrome.storage.session.remove(key(tabId)); });
