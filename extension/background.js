/**
 * 백그라운드
 *
 * 1) 자동 실행 (팝업에서 켜기/끄기): 페이지가 열리면(새로고침 없이 주소만 바뀌어도)
 *    - 구조를 아는 플랫폼의 지원서 작성 화면 → 바로 확장을 넣고 AA.run('autoStart')
 *    - 그 밖의 사이트 → 가벼운 검사(rules.PROBE)만 넣음. '지원서처럼 보이면' 그 프레임에 확장을 넣고 autoStart (엔진이 한 번 더 확인)
 *    autoStart = 빈칸 채우기 + 직접 입력한 값 자동 저장 (content/auto.js)
 *
 * 2) 이어서 진행: 페이지가 통째로 새로 로드되는 사이트(리크루터 '다음' = 저장 후 새로고침 등)에서 '채우고 다음 단계로'를 이어 감.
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
  'shared/rules.js',
  'shared/store.js',
  'content/util.js',
  'content/dictionary.js',
  'content/adapters.js',
  'content/sites/fairy.js',
  'content/sites/jobnlab.js',
  'content/sites/airecruit.js',
  'content/sites/recruiter.js',
  'content/sites/yonsei.js',
  'content/sites/incruit.js',
  'content/scanner.js',
  'content/filler.js',
  'content/panel.js',
  'content/autopilot.js',
  'content/report.js',
  'content/auto.js',
  'content/main.js',
];
importScripts('shared/schema.js', 'shared/rules.js', 'shared/store.js');
const AA = self.AutoApply;
const TTL = 30 * 60 * 1000;
const MAX_RESUMES = 10;
const key = (tabId) => `aa:${tabId}`;

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab && sender.tab.id;
  if (tabId == null || !msg) return;
  // 가벼운 검사(PROBE)가 '지원서처럼 보이는 화면'이라고 알림 → 그 프레임에 엔진을 넣고 자동 실행 (엔진이 한 번 더 확인)
  // 사용자가 '다음'·'제출'·'저장'을 누른 순간 페이지가 계산해 보낸 프로필 (페이지가 넘어가도 여기서 저장됨)
  if (msg.type === 'aaSaveProfile') {
    if (msg.data && typeof msg.data === 'object') AA.store.saveData(msg.data, msg.profileId).catch(() => {});
    return;
  }
  // 저장 시도 기록 (팝업의 '마지막 저장') — 브라우저 메모리에만
  if (msg.type === 'aaSaveLog') {
    if (msg.rec) chrome.storage.session.set({ 'aa:lastSave': Object.assign({}, msg.rec, { tabId }) }).catch(() => {});
    return;
  }
  // '안 된 칸 신고' (결과 패널 버튼): 보고서를 브라우저 메모리에 잠시 두고 신고 화면을 새 탭으로
  if (msg.type === 'aaOpenReport') {
    openReport([{ report: msg.report, snapshot: msg.snapshot }]).catch(() => {});
    return;
  }
  // 못 채운 칸 기록 (이 PC, 최근 20개 — 칸 이름·이유만, 값 없음). 팝업·신고 화면의 '문제 기록'
  if (msg.type === 'aaIssueLog') {
    if (msg.rec) logIssue(msg.rec).catch(() => {});
    return;
  }
  if (msg.type === 'aaProbe') {
    AA.store.getSettings().then((st) => { if (st.autoRun !== false) autoStart(tabId, sender.frameId, false); }).catch(() => {});
    return;
  }
  if (sender.frameId !== 0) return;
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

/** 신고 화면 열기: frames = [{ report, snapshot }] (프레임별) */
async function openReport(frames) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await chrome.storage.session.set({ [`aa:report:${id}`]: { frames, at: Date.now() } });
  await chrome.tabs.create({ url: chrome.runtime.getURL(`report/report.html?id=${id}`) });
}

async function logIssue(rec) {
  const { issueLog } = await chrome.storage.local.get('issueLog');
  const key = (r) => `${r.url}#${r.step || ''}`;
  const list = (Array.isArray(issueLog) ? issueLog : []).filter((r) => key(r) !== key(rec)); // 같은 화면은 최신 것만
  list.unshift(rec);
  await chrome.storage.local.set({ issueLog: list.slice(0, 20) });
}

/** 탭의 모든 프레임에 확장 넣기 (일부 프레임이 막히면 메인 프레임만) → 넣은 대상 */
async function inject(tabId, allFrames) {
  const tryOn = async (target) => { await chrome.scripting.executeScript({ target, files: CONTENT_FILES }); return target; };
  if (!allFrames) return tryOn({ tabId, frameIds: [0] });
  try { return await tryOn({ tabId, allFrames: true }); } catch (e) { return tryOn({ tabId, frameIds: [0] }); }
}

/** 자동 실행 시작 (지원서 화면이 아니면 페이지 쪽에서 아무것도 안 함) */
/** 자동 실행 시작. frameId 없으면 탭의 모든 프레임. strong: 구조를 아는 플랫폼의 지원서 화면 (페이지 쪽 검사를 느슨하게) */
async function autoStart(tabId, frameId, strong) {
  const [settings, active, profiles, opt] = await Promise.all([
    AA.store.getSettings(), AA.store.active(), AA.store.list(), chrome.storage.local.get('popupOptions'),
  ]);
  const payload = {
    profile: active.data, profileId: active.id, profileName: active.name, profiles,
    options: Object.assign({ addRows: true, blindSchool: false }, opt.popupOptions || {}, { overwrite: false }),
    settings, strong: !!strong,
  };
  // 같은 탭에서 방금 '임시저장'·'다음'으로 저장했으면 새 화면의 결과 패널에도 보여 줌 (주소창 없는 팝업 창은 확장 팝업을 못 여니까)
  try {
    const rec = (await chrome.storage.session.get('aa:lastSave'))['aa:lastSave'];
    if (rec && rec.tabId === tabId && Date.now() - rec.at < 10 * 60 * 1000) payload.lastSave = rec;
  } catch (e) { /* noop */ }
  const target = frameId != null ? { tabId, frameIds: [frameId] } : await inject(tabId, true);
  if (frameId != null) await chrome.scripting.executeScript({ target, files: CONTENT_FILES });
  await chrome.scripting.executeScript({
    target,
    func: (p) => (self.AutoApply && self.AutoApply.run ? self.AutoApply.run('autoStart', p) : null),
    args: [payload],
  });
}

const lastAuto = new Map(); // tabId → 마지막으로 자동 실행한 주소 (같은 주소로 여러 번 오는 알림 거르기)

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (!tab || !tab.url) return;
  const complete = info.status === 'complete';
  const urlChanged = !!info.url && tab.status === 'complete'; // 새로고침 없이 주소만 바뀜 (React 등)
  if (!complete && !urlChanged) return;

  // '채우고 다음 단계로' 진행 중이면 그걸 이어 감 (아래 자동 실행보다 우선)
  const k = key(tabId);
  const st = complete ? (await chrome.storage.session.get(k))[k] : null;
  let origin = '';
  try { origin = new URL(tab.url).origin; } catch (e) { /* noop */ }
  if (st && (Date.now() > st.expires || origin !== st.origin)) await chrome.storage.session.remove(k);
  const live = st && Date.now() <= st.expires && origin === st.origin;
  if (live && st.mode === 'auto' && st.resumes < MAX_RESUMES) {
    await chrome.storage.session.set({ [k]: Object.assign({}, st, { resumes: st.resumes + 1 }) });
    try {
      const target = await inject(tabId, false);
      await chrome.scripting.executeScript({
        target,
        func: (payload, steps) => {
          const A = self.AutoApply;
          if (!A || !A.run) return;
          A.run('autopilotStart', Object.assign({}, payload, { options: Object.assign({}, payload.options, { prevSteps: steps }) }));
        },
        args: [st.payload, st.steps],
      });
    } catch (e) { /* 확장을 넣을 수 없는 페이지 */ }
    return;
  }

  // 자동 실행 (켜 둔 경우): 아는 플랫폼의 지원서 화면은 바로, 그 밖의 사이트는 가벼운 검사 → 지원서처럼 보이면 실행
  try {
    const settings = await AA.store.getSettings();
    const d = AA.rules.decide(tab.url, settings);
    if (d.on) {
      if (urlChanged && lastAuto.get(tabId) === tab.url) return;
      lastAuto.set(tabId, tab.url);
      if (d.strong) await autoStart(tabId, null, true);
      else await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: AA.rules.PROBE });
      if (d.strong || !live) return;
    }
  } catch (e) { /* 확장을 넣을 수 없는 페이지 등 */ }

  // 직접 '다음'을 눌러 새로 로드된 화면: 결과 패널만 다시 (버튼을 눌러야 채움)
  if (live && complete) {
    await chrome.storage.session.set({ [k]: Object.assign({}, st, { mode: 'manual' }) });
    try {
      const target = await inject(tabId, false);
      await chrome.scripting.executeScript({
        target,
        func: (payload, steps) => {
          const A = self.AutoApply;
          if (!A || !A.run) return;
          A.run('panelIdle', Object.assign({}, payload, { options: Object.assign({}, payload.options, { prevSteps: steps }) }));
        },
        args: [st.payload, st.steps],
      });
    } catch (e) { /* noop */ }
  }
});

// 처음 설치하면 시작 안내가 있는 프로필 화면을 열어 줌 (업데이트 때는 안 염)
chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html?welcome=1') }).catch(() => {});
});

chrome.tabs.onRemoved.addListener((tabId) => { chrome.storage.session.remove(key(tabId)); lastAuto.delete(tabId); });
