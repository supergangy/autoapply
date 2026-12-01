/**
 * 자동 실행 규칙. 백그라운드(service worker)·팝업·페이지 모두에서 쓰므로 DOM·사이트 어댑터에 의존하지 않음.
 *
 * 설정은 켜기/끄기 하나 (settings.autoRun). 켜 두면:
 *  - 구조를 아는 플랫폼(아래 BUILTIN): '지원서 작성' 화면 주소면 바로 실행 (strong), 그 플랫폼의 다른 화면(로그인·공고·미리보기)은 안 함
 *  - 그 밖의 모든 사이트: 먼저 가벼운 검사(PROBE)로 '지원서처럼 보이는지' 보고, 그렇다면 엔진을 넣어 한 번 더 확인한 뒤 실행
 */
(function (g) {
  'use strict';
  const AA = (g.AutoApply = g.AutoApply || {});
  if (AA.rules) return;

  const BUILTIN = [
    // 리크루터: 새 화면(v1) 지원서 작성 / 예전 화면(MRS2) 지원서 작성. 미리보기·최종 점검·완료 화면은 제외
    { id: 'recruiter', name: '리크루터', host: /(^|\.)recruiter\.co\.kr$/i, path: /^\/v1\/applicant\/resume-form\/\d+|^\/mrs2\/applicant\/resume\/writeResume/i },
    { id: 'fairy', name: '페어리', host: /(^|\.)(fairy\.im|fairyhr\.com)$/i, path: /^\/application\/application-forms\/\d+/i },
    { id: 'jobnlab', name: '잡앤피플랩', host: /(^|\.)jobnlab\.co\.kr$/i, path: /^\/application\/reg\/form/i },
    { id: 'airecruit', name: 'AI-Recruit', host: /(^|\.)ai-recruit\.kr$/i, path: /^\/applicant\//i },
    // 인크루트: recruit.incruit.com/<기관>/resumeinfoapply/<공고> (지원서 작성·수정). 지원 내역·공고 화면 제외
    { id: 'incruit', name: '인크루트', host: /(^|\.)recruit\.incruit\.com$/i, path: /^\/[^/]+\/resumeinfo(apply)?\/\d+/i },
    { id: 'yonsei', name: '연세대 직원채용', host: /(^|\.)staff\.yonsei\.ac\.kr$/i, path: /^\/apply\/form\.asp/i },
  ];

  const DEFAULT_SETTINGS = { autoRun: true, autoSave: true };

  // 지원서 화면을 알리는 말 (주소·제목·소제목·단계 이름에서 찾음 — 페이지 맨 아래 '인재채용' 링크 같은 건 보지 않음)
  const APPLY_WORDS = /지원서|입사\s*지원|응시\s*원서|원서\s*작성|이력서|지원자\s*정보|지원\s*분야|채용|recruit|resume|apply|application|career|입사/i;

  /**
   * 이 주소에서 자동 실행할지 → { on, strong, why, rule }
   *  strong: 구조를 아는 플랫폼의 지원서 화면 (검사 없이 바로)
   */
  function decide(url, settings) {
    const st = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    let u;
    try { u = new URL(url); } catch (e) { return { on: false, why: 'bad-url' }; }
    if (!/^https?:$/.test(u.protocol)) return { on: false, why: 'not-web' };
    if (!st.autoRun) return { on: false, why: 'off' };
    const rule = BUILTIN.find((r) => r.host.test(u.hostname));
    if (rule) return rule.path.test(u.pathname) ? { on: true, strong: true, why: 'builtin', rule } : { on: false, why: 'not-form-page', rule };
    return { on: true, strong: false, why: 'detect' };
  }

  /**
   * 가벼운 검사 (백그라운드가 모든 페이지에 넣음 — 확장 엔진을 넣기 전, 확장 코드 없이 혼자 동작).
   * 입력칸 5개 이상 + 주소·제목·소제목·입력칸 라벨에 지원서 관련 말 → chrome.runtime.sendMessage({ type: 'aaProbe' })
 * 비밀번호 칸이 보이면(로그인·회원가입일 수 있음) 학력·병역·보훈 같은 지원서 항목 라벨이 있고 입력칸이 8개 이상일 때만
 * (기관 자체 지원 시스템은 지원서 안에 '지원서 확인용 비밀번호' 칸이 있음 — 비밀번호 칸은 채우지도 저장하지도 않음)
 * 안 보낸 이유는 self.__aaProbe.why (팝업이 보여 줌)
   * 화면이 늦게 그려지는 사이트를 위해 10분 동안 바뀔 때마다 다시 봄. 한 번 알리면 끝.
   */
  function PROBE() {
    if (self.__aaProbe) { self.__aaProbe.check(); return; }
    const WORDS = /지원서|입사\s*지원|응시\s*원서|원서\s*작성|이력서|지원자\s*정보|지원\s*분야|채용|recruit|resume|apply|application|career|입사/i;
    const FIELDS = /학력|최종\s*학교|전공|자격\s*증|자격\s*사항|병역|군별|어학|외국어|경력\s*사항|근무\s*기간|보훈|국가\s*유공|취업\s*지원\s*대상|장애|저소득|우대\s*사항|자기\s*소개|지원\s*동기|지원\s*분야|지원\s*구분/;
    const st = (self.__aaProbe = { sent: false, t: null, why: '' });
    const visible = (el) => !!(el.offsetParent || el.getClientRects().length);
    const check = () => {
      if (st.sent || !document.documentElement) return;
      const ctrls = Array.from(document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=search]):not([type=image]),select,textarea')).filter(visible);
      if (ctrls.length < 5) { st.why = `입력칸이 적음 (${ctrls.length}개)`; return; }
      const heads = Array.from(document.querySelectorAll('h1,h2,h3,h4,legend,caption,th,dt,label,[class*=title],[class*=step],[aria-current]')).slice(0, 400).map((e) => e.textContent).join(' ').slice(0, 30000);
      const text = `${location.href} ${document.title} ${heads}`;
      const pw = Array.from(document.querySelectorAll('input[type=password]')).some(visible);
      if (pw && !(FIELDS.test(heads) && ctrls.length >= 8)) { st.why = '로그인·회원가입 화면으로 보임 (비밀번호 칸)'; return; }
      if (!WORDS.test(text) && !FIELDS.test(heads)) { st.why = '지원서 관련 말(지원서·채용·학력·자격증 등)을 못 찾음'; return; }
      st.why = '';
      st.sent = true;
      obs.disconnect();
      try { chrome.runtime.sendMessage({ type: 'aaProbe' }); } catch (e) { /* 확장이 새로고침됨 */ }
    };
    st.check = check;
    const obs = new MutationObserver(() => { clearTimeout(st.t); st.t = setTimeout(check, 700); });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => obs.disconnect(), 10 * 60 * 1000);
    check();
  }

  AA.rules = { BUILTIN, DEFAULT_SETTINGS, APPLY_WORDS, decide, PROBE };
})(typeof self !== 'undefined' ? self : globalThis);
