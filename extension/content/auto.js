/**
 * 자동 실행 + 자동 저장 (팝업 버튼 없이).
 *
 * 자동 실행을 켜 두면 백그라운드가 지원서처럼 보이는 화면에서 AA.run('autoStart', payload)를 부른다 (shared/rules.js).
 *  1) 채우기: 엔진이 한 번 더 확인(looksLikeForm)한 뒤 빈칸만 채움.
 *     React·Next.js처럼 새로고침 없이 단계가 바뀌는 화면은 새 입력칸이 나타날 때마다 그 칸만 다시 채움.
 *     한 번 본 칸은 다시 채우지 않음 (사용자가 일부러 지운 칸을 되살리지 않게).
 *  2) 저장: 사용자가 직접 넣은 값 중 프로필에 없던 값을, 사용자가 확인하고 사이트의 '다음'·'제출'·'저장'을
 *     누르는 순간 지금 쓰는 프로필에 저장 (입력하는 동안·페이지를 그냥 떠날 때는 저장 안 함).
 *     이미 프로필에 있는 값을 바꾼 경우는 자동으로 덮어쓰지 않고 결과 패널에서 묻는다.
 *     자기소개서도 같은 때 답변 보관함에 저장.
 *  '다음'·'제출'은 누르지 않는다 (사용자가 누름).
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  if (AA.auto) return;
  const U = AA.util;

  const CONTROL = 'input,select,textarea';
  // 열렸다 닫히는 임시 영역 (검색 창·드롭다운 목록·결과 패널) — 여기 생긴 칸으로는 다시 채우지 않음
  const TRANSIENT = '[role="document"],[role="dialog"],[role="listbox"],[role="menu"],#dropdown-body,#autoapply-panel-host,[data-aa-ignore]';
  // 누르면 프로필에 저장할 버튼 (사용자가 확인하고 넘어가는 버튼). '이전'·'취소'·페이지 이동 등은 아님
  const SAVE_BTN = /다음|제출|지원하기|지원\s*완료|작성\s*완료|임시\s*저장|저장|완료|next|submit|save/i;
  const NOT_SAVE = /취소|삭제|닫기|이전|나가기\s*없이|cancel|delete|close|prev/i;
  const MIN_MATCHED = 3;
  const inExtension = () => typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.storage;

  const stateOf = (doc) => doc.__aaAuto || null;
  const trusted = (e) => e.isTrusted || !!(AA.testHooks && AA.testHooks.trustEvents); // 테스트 하네스는 가짜 이벤트로 '사용자 입력' 흉내
  const isTop = (doc) => { try { return doc.defaultView === doc.defaultView.top; } catch (e) { return false; } };

  // 지원서에만 있는 항목 (쇼핑몰 주문서·회원정보 수정처럼 이름·전화·주소만 있는 화면과 구분)
  const APP_KEY = /^(military|preference)\.|^basic\.(nameHanja|nameEn)$/;
  const APP_LIST = new Set(['education', 'courses', 'training', 'certificates', 'languages', 'careers', 'experiences', 'awards']);
  const isAppMatch = (m) => !!m && (APP_LIST.has(m.list) || APP_KEY.test(m.key || ''));
  /** 프로필에 값이 하나라도 있는지 (처음 설치한 빈 프로필 구분) */
  const hasValue = (o) => !!o && Object.values(o).some((v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? hasValue(v) : typeof v === 'boolean' ? v : String(v == null ? '' : v).trim() !== ''));

  /** 주소·제목·소제목·단계 이름 (머리말·메뉴·바닥글 제외) */
  function headText(doc) {
    const parts = [doc.defaultView.location.href, doc.title];
    for (const el of doc.querySelectorAll('h1,h2,h3,h4,legend,caption,[class*=title],[class*=step],[aria-current]')) {
      if (el.closest('header,nav,footer,#autoapply-panel-host')) continue;
      parts.push(el.textContent);
      if (parts.length > 200) break;
    }
    return parts.join(' ').slice(0, 20000);
  }

  /**
   * 지원서 화면인지: 비밀번호 칸 없음 + 프로필 항목으로 알아본 칸 3개 이상 +
   * (구조를 아는 플랫폼의 지원서 화면이면 그걸로 충분 / 그 밖의 사이트는 학력·병역·자격 같은 지원서 항목이 있거나,
   *  지원서·채용 같은 말이 주소·제목·소제목에 있고 알아본 칸이 4개 이상)
   */
  function looksLikeForm(doc, s, strong) {
    const why = (ok, w) => ({ ok, why: w || '' });
    const matchedGroups = s.groups.filter((gp) => gp.match);
    const matched = matchedGroups.length + s.grids.length * 2;
    const app = s.grids.length > 0 || matchedGroups.some((gp) => isAppMatch(gp.match));
    // 비밀번호 칸: 로그인·회원가입일 수 있음. 지원서 항목(학력·병역·보훈 등)이 있으면 지원서 (지원서 확인용 비밀번호 — 비밀번호 칸은 채우지 않음)
    const pw = Array.from(doc.querySelectorAll('input[type=password]')).some((el) => U.isVisible(el));
    if (matched < MIN_MATCHED) return why(false, `알아본 프로필 항목이 적음 (${matched}개)`);
    if (strong) return why(true);
    if (pw && !(app && matched >= MIN_MATCHED + 1)) return why(false, '로그인·회원가입 화면으로 보임 (비밀번호 칸, 지원서 항목 없음)');
    if (app) return why(true);
    const words = AA.rules ? AA.rules.APPLY_WORDS : /지원서|채용|이력서/;
    if (matched >= MIN_MATCHED + 1 && words.test(headText(doc))) return why(true);
    return why(false, '지원서 항목(학력·병역·자격·보훈 등)이 없음 — 주문서·회원정보 화면일 수 있음');
  }

  /** 지금 주소에서 자동 실행해도 되는지 (새로고침 없이 주소가 바뀌는 사이트) → { on, strong } */
  function ruleOf(doc, st) {
    if (!AA.rules) return { on: true, strong: !!st.payload.strong };
    if (!isTop(doc)) return { on: st.payload.settings.autoRun !== false, strong: !!st.payload.strong }; // iframe은 백그라운드 판단을 따름
    return AA.rules.decide(doc.defaultView.location.href, st.payload.settings);
  }

  function schedule(doc, ms) {
    const st = stateOf(doc);
    if (!st) return;
    clearTimeout(st.timer);
    st.timer = setTimeout(() => runOnce(doc), ms);
  }

  async function runOnce(doc) {
    const st = stateOf(doc);
    if (!st || st.stopped) return;
    if (st.busy) { st.again = true; return; }
    st.busy = true;
    try {
      const rule = ruleOf(doc, st);
      if (!rule.on) return;
      const s = AA.scanner.scan(doc);
      const gate = looksLikeForm(doc, s, rule.strong || st.payload.strong);
      st.why = gate.why;
      if (!gate.ok) return; // 아직 화면이 덜 그려졌거나 지원서가 아님 — 새 칸이 생기면 다시
      const p = st.payload;
      AA.lastPayload = { profile: p.profile, options: p.options, auto: false, mode: 'autoRun', profileId: p.profileId, profileName: p.profileName, profiles: p.profiles, settings: p.settings };
      const opts = Object.assign({}, p.options, { overwrite: false, seen: st.seen });
      const r = await AA.filler.fill(doc, p.profile || {}, opts);
      doc.querySelectorAll(CONTROL).forEach((c) => st.seen.add(c));
      r.blockers = AA.filler.blockers(doc, r);
      const name = AA.autopilotNav ? AA.autopilotNav.currentStepName(doc) : '';
      const last = st.steps[st.steps.length - 1];
      const step = { name, action: 'filled', counts: r.counts, items: r.items, blockers: r.blockers, essays: r.essays };
      // 같은 화면에서 새 칸만 채운 경우는 앞 단계에 합침
      if (last && last.name === name && last.url === doc.defaultView.location.href) {
        last.items = last.items.concat(r.items.filter((it) => it.status !== 'kept'));
        last.counts = { filled: (last.counts.filled || 0) + r.counts.filled, kept: last.counts.kept, attention: r.counts.attention, essays: r.counts.essays };
        last.blockers = r.blockers;
        last.essays = r.essays;
      } else {
        step.url = doc.defaultView.location.href;
        st.steps.push(step);
      }
      st.runs++;
      renderPanel(doc);
    } catch (e) {
      st.error = String((e && e.message) || e);
      st.why = `오류: ${st.error}`;
    } finally {
      st.busy = false;
      if (st.again) { st.again = false; schedule(doc, 300); }
    }
  }

  function renderPanel(doc) {
    const st = stateOf(doc);
    if (!st || !st.steps.length || !AA.panel) return;
    const cur = st.steps[st.steps.length - 1];
    const n = (cur.blockers || []).length;
    // 처음 쓰는 사람 (프로필이 비어 있음): 채운 칸이 없으니 '직접 입력 → 다음 때 저장'을 안내
    const fresh = !hasValue(st.payload.profile) && !st.steps.some((s) => s.counts && s.counts.filled);
    AA.panel.render(doc, {
      title: 'AutoApply 자동 입력',
      message: fresh
        ? `프로필이 아직 비어 있어요 — 이번 지원서에 직접 입력하고 '다음'·'임시저장'을 누르면 '${st.payload.profileName || '프로필'}'에 저장돼서, 다음 지원서부터 자동으로 채워져요`
        : n ? `빈칸을 채웠어요 · 직접 확인할 칸 ${n}개` : "빈칸을 채웠어요 — 확인 후 '다음'을 직접 누르세요",
      tone: fresh ? 'run' : n ? 'warn' : 'done',
      steps: st.steps.slice(-6),
    });
    if (st.lastNotice) AA.panel.notice(doc, st.lastNotice.text, st.lastNotice.tone);
  }

  // ───────────────────────── 새 입력칸 감시 ─────────────────────────
  function observe(doc) {
    const st = stateOf(doc);
    const W = doc.defaultView;
    st.observer = new W.MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.closest && n.closest(TRANSIENT)) continue;
          const els = n.matches && n.matches(CONTROL) ? [n] : n.querySelectorAll ? Array.from(n.querySelectorAll(CONTROL)) : [];
          if (els.some((el) => !st.seen.has(el) && !el.closest(TRANSIENT))) { schedule(doc, 700); return; }
        }
      }
    });
    st.observer.observe(doc.documentElement, { childList: true, subtree: true });
  }

  // ───────────────────────── 저장 ('다음'·'제출'·'저장'을 누를 때만) ─────────────────────────
  // 입력하는 동안에는 저장하지 않음 — 사용자가 확인하고 사이트의 '다음'·'제출'·'저장'을 누르는 순간에만.
  // 누르는 순간 페이지가 바로 넘어갈 수 있어서, 기다리지 않고(동기) 새 프로필을 계산해 백그라운드로 바로 보냄.
  function saveNow(doc, why) {
    const st = stateOf(doc);
    if (!st) return [];
    if (!st.payload.settings || st.payload.settings.autoSave === false) { report(doc, why, [], '저장이 꺼져 있음 (팝업 스위치)'); return []; }
    if (!AA.lastPayload || !AA.filler.collectLearn) { report(doc, why, [], '아직 이 화면을 채우기 전'); return []; }
    let all = [];
    try {
      all = AA.filler.collectLearn(doc, AA.lastPayload.profile, { touched: st.touched });
    } catch (e) { report(doc, why, [], `오류: ${e.message}`); return []; }
    const picks = all.filter((c) => !c.update);
    if (!picks.length) {
      const upd = all.filter((c) => c.update).length;
      report(doc, why, [], upd ? `프로필에 있던 값을 바꾼 칸 ${upd}개만 있음 — 패널의 '프로필도 바꾸기'로` : '새로 저장할 값 없음 (직접 입력한 칸이 없거나, 무슨 항목인지 모르는 칸)');
      return [];
    }
    const done = persist(st, picks);
    if (done && done.then) { // 테스트 하네스 (저장소 흉내)
      done.then((d) => { if (d.length) notice(doc, savedText(st, d, why), 'done'); report(doc, why, d, d.length ? '' : '이미 프로필에 있음'); })
        .catch((e) => { notice(doc, `저장 실패: ${e.message}`, 'warn'); report(doc, why, [], `실패: ${e.message}`); });
      return [];
    }
    if (done.length) notice(doc, savedText(st, done, why), 'done');
    report(doc, why, done, done.length ? '' : (done.error || '이미 프로필에 있음'));
    return done;
  }

  /** 저장 시도 기록 → 백그라운드가 브라우저 메모리에 보관, 팝업이 '마지막 저장'으로 보여 줌 (값은 안 보냄, 항목 이름만) */
  function report(doc, why, done, reason) {
    const st = stateOf(doc);
    const rec = { at: Date.now(), host: doc.defaultView.location.hostname, button: why || '', saved: (done || []).slice(0, 10), reason: reason || '', profileName: st ? st.payload.profileName : '' };
    if (st) st.lastSave = rec;
    if (!inExtension()) return;
    try { chrome.runtime.sendMessage({ type: 'aaSaveLog', rec }); } catch (e) { /* 확장이 새로고침됨 */ }
  }

  /** 이전 화면에서 저장한 기록 → 패널 한 줄 */
  function lastSaveNotice(rec) {
    const t = new Date(rec.at);
    const hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    return rec.saved && rec.saved.length
      ? { text: `${hhmm} '${rec.button}' 때 '${rec.profileName || '프로필'}'에 저장했어요: ${rec.saved.slice(0, 4).join(', ')}${rec.saved.length > 4 ? ' …' : ''}`, tone: 'done' }
      : { text: `${hhmm} '${rec.button}' 때 저장 안 함 — ${rec.reason || ''}`, tone: 'warn' };
  }

  const savedText = (st, done, why) => `'${why || '다음'}'을 눌러 '${st.payload.profileName || '프로필'}'에 저장: ${done.slice(0, 4).join(', ')}${done.length > 4 ? ` 외 ${done.length - 4}` : ''}`;

  /** 프로필에 반영 — 확장에서는 동기로 계산해 백그라운드에 보내고(페이지가 넘어가도 저장됨), 테스트에서는 저장소 흉내로 */
  function persist(st, picks) {
    if ((AA.testHooks && AA.testHooks.profileStore) || !inExtension()) {
      return AA.filler.saveLearn(picks).then((done) => { st.payload.profile = AA.lastPayload.profile; return done; });
    }
    const { profile, done } = AA.filler.applyLearn(AA.lastPayload.profile, picks);
    if (!done.length) return done;
    try {
      chrome.runtime.sendMessage({ type: 'aaSaveProfile', profileId: st.payload.profileId, data: profile });
    } catch (e) {
      // 확장을 새로고침하면 이미 열려 있던 페이지의 확장 코드는 끊김 → 페이지를 새로고침해야 함
      const r = [];
      r.error = '확장과 연결이 끊김 — 페이지를 새로고침한 뒤 다시';
      notice(stDoc(st), `저장 못 함: ${r.error}`, 'warn');
      return r;
    }
    AA.lastPayload.profile = profile;
    st.payload.profile = profile;
    return done;
  }

  function notice(doc, text, tone) {
    const st = stateOf(doc);
    if (st) st.lastNotice = { text, tone };
    if (AA.panel && AA.panel.notice) AA.panel.notice(doc, text, tone);
  }

  /** 누르면 저장할 버튼이면 그 말('다음'·'제출' 등), 아니면 null. 글자 없는 이미지 버튼은 alt·title·onclick 함수 이름도 봄 */
  function saveButtonWord(b) {
    const imgs = Array.from(b.querySelectorAll ? b.querySelectorAll('img[alt]') : []).map((i) => i.getAttribute('alt'));
    // 버튼 글자는 짧음 — onclick이 걸린 큰 상자(글자가 긴 것)를 누른 걸 '다음'으로 보지 않게
    const own = U.textOf(b) || '';
    const txt = U.clean([b.value, own.length <= 30 ? own : '', b.getAttribute('title'), b.getAttribute('aria-label'), b.getAttribute('alt'), ...imgs].filter(Boolean).join(' '));
    if (NOT_SAVE.test(txt)) return null;
    const m = txt.match(SAVE_BTN);
    if (m) return m[0];
    const fn = `${b.getAttribute('onclick') || ''} ${b.getAttribute('href') || ''}`;
    if (/(submit|save|apply|regist|next)\w*\s*\(/i.test(fn) && !/(cancel|del|close|prev|back)\w*\s*\(/i.test(fn)) return '제출';
    if ((b.type === 'submit' || b.type === 'image') && b.form) return '제출'; // 글자 없는 폼 제출 버튼
    return null;
  }
  const stDoc = (st) => st.doc;

  function listen(doc) {
    const st = stateOf(doc);
    const fromPanel = (e) => e.target && e.target.id === 'autoapply-panel-host';
    const onEdit = (e) => {
      if (!trusted(e) || fromPanel(e)) return; // 확장이 넣은 값(가짜 이벤트)은 '직접 입력'이 아님
      const t = e.target;
      if (!t || !t.matches || !t.matches(CONTROL)) return;
      st.touched.add(t); // 휴대폰 3칸처럼 묶인 칸은 그중 하나만 건드려도 묶음 전체가 '직접 입력'으로 봄 (collectLearn). 저장은 '다음' 등을 누를 때
    };
    const onClick = (e) => {
      if (!trusted(e) || fromPanel(e)) return;
      const b = e.target && e.target.closest && e.target.closest('button,a,input[type=submit],input[type=button],input[type=image],[role=button],[onclick]');
      if (!b || b.closest('#autoapply-panel-host')) return;
      const m = saveButtonWord(b);
      if (m) saveNow(doc, m); // 사이트 처리보다 먼저(capture)
    };
    st.listeners = [
      ['input', onEdit], ['change', onEdit], ['click', onClick], ['submit', (e) => { if (trusted(e)) saveNow(doc, '제출'); }],
    ];
    st.listeners.forEach(([t, f]) => doc.addEventListener(t, f, true));
  }

  // 다른 곳(팝업·프로필 편집)에서 프로필을 바꾸면 따라감
  function followStore(doc) {
    if (!inExtension() || !chrome.storage.onChanged) return;
    const st = stateOf(doc);
    st.onStore = async (changes, area) => {
      if (area !== 'local' || st.stopped) return;
      if (changes.activeProfileId && changes.activeProfileId.newValue !== st.payload.profileId) {
        await switchProfile(doc, changes.activeProfileId.newValue, true);
      } else if (changes.profiles && AA.store) {
        const a = await AA.store.active();
        if (a.id === st.payload.profileId) {
          st.payload.profile = a.data;
          st.payload.profiles = await AA.store.list();
          if (AA.lastPayload) { AA.lastPayload.profile = a.data; AA.lastPayload.profiles = st.payload.profiles; }
        }
      } else if (changes.settings && changes.settings.newValue) {
        st.payload.settings = changes.settings.newValue;
      }
    };
    chrome.storage.onChanged.addListener(st.onStore);
  }

  /** 프로필 바꾸기 (패널·팝업에서) → 빈칸을 새 프로필로 다시 채움 (이미 값이 있는 칸은 그대로) */
  async function switchProfile(doc, id, fromStore) {
    const st = stateOf(doc);
    if (!st || !AA.store) return null;
    const a = fromStore ? await AA.store.active() : await AA.store.setActive(id);
    st.payload.profile = a.data;
    st.payload.profileId = a.id || id;
    st.payload.profileName = a.name;
    st.payload.profiles = await AA.store.list();
    st.seen = new WeakSet(); // 새 프로필로 빈칸 다시 확인
    st.lastNotice = { text: `프로필을 '${a.name}'(으)로 바꿨어요 — 비어 있는 칸만 새 프로필로 채워요`, tone: 'run' };
    schedule(doc, 50);
    return a;
  }

  /** 시작 (여러 번 불려도 한 번만 설치, 이후엔 프로필·설정만 바꾸고 다시 확인) */
  function start(doc, payload) {
    const p = Object.assign({ options: {}, settings: {} }, payload || {});
    let st = stateOf(doc);
    if (st && !st.stopped) {
      Object.assign(st.payload, p);
      schedule(doc, 200);
      return { started: false, running: true };
    }
    st = doc.__aaAuto = {
      doc, payload: p, seen: new WeakSet(), touched: new WeakSet(), steps: [], runs: 0,
      timer: null, busy: false, again: false, stopped: false,
    };
    if (p.lastSave) st.lastNotice = lastSaveNotice(p.lastSave);
    observe(doc);
    listen(doc);
    followStore(doc);
    schedule(doc, 0);
    // 화면이 늦게 그려지는 사이트 대비 (새 칸 감시와 별도로 몇 번 더)
    [1200, 3000, 6000].forEach((ms) => setTimeout(() => { if (!st.runs) runOnce(doc); }, ms));
    return { started: true };
  }

  /** 끄기 (패널 '닫기', 테스트) */
  function stop(doc) {
    const st = stateOf(doc);
    if (!st) return;
    st.stopped = true;
    clearTimeout(st.timer);
    if (st.observer) st.observer.disconnect();
    (st.listeners || []).forEach(([t, f]) => doc.removeEventListener(t, f, true));
    if (st.onStore && inExtension()) chrome.storage.onChanged.removeListener(st.onStore);
    doc.__aaAuto = null;
  }

  AA.auto = { start, stop, runOnce, saveNow, switchProfile, state: stateOf, looksLikeForm: (doc, s, strong) => looksLikeForm(doc, s, strong).ok, check: looksLikeForm };
})(typeof window !== 'undefined' ? window : globalThis);
