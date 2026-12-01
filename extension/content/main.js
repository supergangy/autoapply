/**
 * 진입점: 팝업이 chrome.scripting.executeScript로 각 프레임에서 AutoApply.run(...)을 호출한다.
 * 테스트 하네스에서는 run(action, payload, iframeDocument)로 직접 호출한다.
 *
 *  scan            분석만 (값 안 넣음)
 *  fill            현재 페이지 채우기 + 결과 패널
 *  autopilot       채우고 '다음'까지 반복 (끝날 때까지 기다림 — 테스트용)
 *  autopilotStart  위와 같지만 바로 반환 (팝업이 닫혀도 페이지에서 계속 진행)
 *  autopilotStatus 진행 상황
 *  autopilotStop   중지 요청
 *  autoStart       자동 실행 시작 (content/auto.js) — 지원서 화면이면 빈칸 채우기 + 자동 저장
 *  autoState       자동 실행 상태
 *  report          '안 된 칸 신고'용 진단 보고서 + 화면 구조 파일 (값 없음)
 *  clear           색 표시·패널 지우기
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  if (AA.run) return;
  const U = AA.util;

  /**
   * 탭 세션 알리기 (백그라운드가 새로 로드된 페이지에서 이어 가도록). 확장 밖(테스트 하네스)에선 아무것도 안 함.
   *  mode 'auto': '채우고 다음 단계로' 진행 중 / 'manual': 패널만 다시 띄움
   */
  const inExtension = () => typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.runtime.sendMessage;
  const lightSteps = (steps) => (steps || []).map((s) => ({
    name: s.name, action: s.action, counts: s.counts,
    blockers: (s.blockers || []).map((b) => ({ label: b.label, reason: b.reason })), essays: s.essays || [],
  }));
  AA.session = {
    set(mode, payload, steps) {
      if (!inExtension()) return;
      const opts = Object.assign({}, (payload && payload.options) || {});
      delete opts.prevSteps;
      try { chrome.runtime.sendMessage({ type: 'aaSession', mode, payload: { profile: (payload && payload.profile) || {}, options: opts }, steps: lightSteps(steps) }); } catch (e) { /* noop */ }
    },
    end() {
      if (!inExtension()) return;
      try { chrome.runtime.sendMessage({ type: 'aaSessionEnd' }); } catch (e) { /* noop */ }
    },
  };

  AA.run = async function (action, payload, doc) {
    doc = doc || g.document;
    const p = payload || {};
    try {
      switch (action) {
        case 'scan': {
          U.clearMarks(doc);
          const s = AA.scanner.scan(doc);
          if (!s.total && !s.widgets.length) return null; // 입력칸 없는 프레임은 생략
          AA.scanner.mark(s);
          return AA.scanner.summarize(s);
        }
        case 'fill': {
          AA.lastPayload = { profile: p.profile || {}, options: p.options, auto: false, profileId: p.profileId, profileName: p.profileName, profiles: p.profiles }; // 결과 패널의 '다음 단계로' 버튼·프로필 바꾸기용
          AA.session.set('manual', p);
          U.clearMarks(doc);
          const r = await AA.filler.fill(doc, p.profile || {}, p.options);
          if (!r.items.length && !r.essays.length) return null;
          r.blockers = AA.filler.blockers(doc, r);
          r.step = AA.autopilotNav.currentStepName(doc);
          AA.panel.render(doc, {
            title: 'AutoApply 자동 채우기',
            message: r.blockers.length ? `입력 ${r.counts.filled}칸 · 직접 확인할 칸 ${r.blockers.length}개` : `입력 ${r.counts.filled}칸 — 아래 목록과 색 표시를 확인하세요`,
            tone: r.blockers.length ? 'warn' : 'done',
            steps: [{ name: r.step, action: 'filled', counts: r.counts, items: r.items, blockers: r.blockers, essays: r.essays }],
          });
          return r;
        }
        case 'autopilot':
          AA.lastPayload = { profile: p.profile || {}, options: p.options, auto: true };
          return await AA.autopilotRun(doc, p.profile || {}, p.options);
        case 'autopilotStart':
          AA.lastPayload = { profile: p.profile || {}, options: p.options, auto: true };
          AA.autopilotRun(doc, p.profile || {}, p.options); // 기다리지 않음
          return { started: true };
        case 'autopilotStatus':
          return AA.autopilot ? JSON.parse(JSON.stringify({ running: AA.autopilot.running, message: AA.autopilot.message, tone: AA.autopilot.tone, steps: AA.autopilot.steps })) : null;
        case 'autopilotStop':
          if (AA.autopilot) AA.autopilot.stop = true;
          return { stopping: true };
        case 'panelIdle': {
          // 새로 로드된 페이지에서 패널만 다시 띄움 (백그라운드가 호출) — 버튼을 눌러야 채움
          AA.lastPayload = { profile: p.profile || {}, options: Object.assign({}, p.options, { prevSteps: undefined }), auto: true };
          AA.panel.render(doc, {
            title: 'AutoApply',
            message: "새 화면이에요. 이어서 채우려면 '채우고 다음 단계로'를 누르세요.",
            tone: 'run',
            steps: ((p.options && p.options.prevSteps) || []),
          });
          return { idle: true };
        }
        case 'autoStart':
          // 백그라운드가 규칙에 맞는 지원서 화면에서 호출 (버튼 없이 빈칸 채우기 + 직접 입력한 값 자동 저장)
          return AA.auto.start(doc, p);
        case 'autoState': {
          const st = AA.auto && AA.auto.state(doc);
          return st ? { running: !st.stopped, runs: st.runs, profileName: st.payload.profileName } : null;
        }
        case 'report': {
          // '안 된 칸 신고' (팝업): 이 프레임의 진단 보고서 + 화면 구조 파일 (값 없음, 개인정보 가림)
          const report = await AA.report.build(doc);
          if (!report.counts.fields) return null;
          return { report, snapshot: await AA.report.snapshot(doc) };
        }
        case 'clear':
          U.clearMarks(doc);
          AA.panel.close(doc);
          AA.session.end();
          return null;
        default:
          return { error: `알 수 없는 동작: ${action}` };
      }
    } catch (e) {
      let frame = null;
      try { frame = AA.scanner.frameInfo(doc); } catch (_) { /* noop */ }
      return { error: String((e && e.stack) || e), frame };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
