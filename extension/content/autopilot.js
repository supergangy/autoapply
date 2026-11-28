/**
 * 자동 진행: [현재 단계 채우기 → 확인 → '다음' 클릭 → 다음 단계 로딩 대기]를 반복.
 *
 * 멈추는 조건 (안전장치)
 *  - 필수(*) 칸이 비어 있음 — 동의·확인 항목 포함 (동의는 절대 자동으로 체크하지 않음)
 *  - '다음' 버튼이 없음 = 마지막 단계 → 제출·지원 버튼은 절대 누르지 않음
 *  - '다음'을 눌렀는데 페이지가 안 바뀜 (사이트 검증 오류 등)
 *  - 사용자가 '중지'를 누름 / 최대 10단계
 *
 * 화면이 통째로 새로 로드되는 사이트는 '다음' 클릭 후 여기서 끝나므로, 새 페이지에서 다시 실행하면 이어서 진행된다.
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  if (AA.autopilotRun) return;
  const U = AA.util;

  const ICON_WORDS = /\b(keyboard_arrow_\w+|arrow_\w+|chevron_\w+|navigate_\w+|east|west)\b/g;
  const NEXT_RE = /^(다음|다음\s*단계|다음\s*페이지|다음으로|(저장\s*후|저장하고)\s*다음(\s*단계)?|next)$/i;
  const SUBMIT_RE = /제출|최종|접수\s*완료|지원\s*완료|지원하기|submit/i;
  const MAX_STEPS = 10;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(fn, timeout, interval) {
    const t0 = Date.now();
    for (;;) {
      const r = fn();
      if (r) return r;
      if (Date.now() - t0 > timeout) return null;
      await sleep(interval || 200);
    }
  }

  function navLabel(b) {
    const raw = b.tagName === 'INPUT' ? b.value : b.textContent || '';
    return U.clean(raw.replace(ICON_WORDS, ' ').replace(/[<>‹›«»→←]/g, ' '));
  }

  /** 화면의 '다음' 버튼과 제출 버튼 */
  function findNav(doc) {
    const btns = Array.from(doc.querySelectorAll('button, a, input[type=button], input[type=submit], [role=button]')).filter(
      (b) => U.isVisible(b) && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !b.closest('header,nav,[role="dialog"]'),
    );
    let next = null;
    let submit = null;
    for (const b of btns) {
      const t = navLabel(b);
      if (!t || t.length > 15) continue;
      if (SUBMIT_RE.test(t)) { submit = submit || b; continue; }
      if (NEXT_RE.test(t)) next = b;
    }
    return { next, submit };
  }

  /** 현재 단계 이름: 진행 표시(stepper)의 활성 항목 → 없으면 첫 소제목 */
  function currentStepName(doc) {
    const sels = ['[aria-current="step"]', '.MuiStepLabel-label.Mui-active', '.mat-step-header[aria-selected="true"] .mat-step-text-label', '[role="tab"][aria-selected="true"]', '[class*="step" i][class*="active" i]', '[class*="step" i] [class*="active" i]'];
    for (const sel of sels) {
      const e = doc.querySelector(sel);
      const t = e && U.textOf(e).replace(/^\d+\s*/, '');
      if (t && t.length <= 30) return t;
    }
    const hd = U.collectHeadings(doc, AA.dict.sectionKey)[0];
    return hd ? hd.text : doc.title || '현재 페이지';
  }

  /** 페이지가 바뀌었는지 판단하는 지문: 주소 + 단계 이름 + 보이는 입력칸 이름들 */
  function signature(doc) {
    const names = Array.from(doc.querySelectorAll(U.CONTROL_SEL))
      .filter((e) => U.isControl(e) && U.isVisible(e))
      .slice(0, 40)
      .map((e) => e.name || e.id || e.getAttribute('formcontrolname') || e.type)
      .join(',');
    return `${doc.defaultView.location.href}|${currentStepName(doc)}|${names}`;
  }

  function visibleErrors(doc) {
    const out = new Set();
    for (const e of doc.querySelectorAll('.Mui-error, [class*="error" i], [class*="invalid" i], [role="alert"]')) {
      if (!U.isVisible(e)) continue;
      const t = U.textOf(e);
      if (t && t.length <= 80 && /[가-힣a-z]/i.test(t)) out.add(t);
      if (out.size >= 5) break;
    }
    return Array.from(out);
  }

  // '다음'을 누르면 사이트가 띄우는 확인창 (예: 리크루터 "설정을 저장하시겠습니까?") — 방금 누른 '다음'을 확정하는 것만
  const CONFIRM_Q = /(저장|이동|진행|넘어가)[^?？]{0,20}(하시겠습니까|할까요|하시겠어요)/;
  const CONFIRM_DANGER = /제출|최종|삭제|초기화|취소하시겠|포기|결제|로그아웃|지원\s*하시겠/;
  const OK_RE = /^(확인|예|네|ok)$/i;
  function siteConfirm(doc) {
    const btns = Array.from(doc.querySelectorAll('button, a, input[type=button], [role=button]'))
      .filter((b) => OK_RE.test(U.clean(b.value || U.textOf(b))) && U.isVisible(b) && !b.closest('#autoapply-panel-host'));
    for (const b of btns) {
      let box = b.parentElement;
      for (let k = 0; box && k < 6; k++, box = box.parentElement) {
        const t = U.clean(box.textContent || '');
        if (t.length > 300) break;
        if (CONFIRM_Q.test(t)) return CONFIRM_DANGER.test(t) ? null : { btn: b, text: t.slice(0, 60) };
      }
    }
    return null;
  }

  async function clickNext(doc, btn, onConfirm) {
    const before = signature(doc);
    if (btn.scrollIntoView) btn.scrollIntoView({ block: 'center' });
    btn.click();
    let confirmed = 0;
    const changed = await waitFor(() => {
      if (signature(doc) !== before) return true;
      const c = confirmed < 2 ? siteConfirm(doc) : null;
      if (c) {
        confirmed++;
        if (onConfirm) onConfirm(c.text);
        c.btn.click(); // 저장 확인 = '다음' 확정 (확인 후 사이트가 페이지를 새로 불러옴)
      }
      return null;
    }, 15000, 250);
    if (changed) {
      await sleep(800); // 새 단계 화면이 다 그려질 시간
      return { changed: true, confirmed };
    }
    return { changed: false, confirmed, errors: visibleErrors(doc) };
  }

  function copyState(st) {
    return JSON.parse(JSON.stringify({ running: st.running, message: st.message, tone: st.tone, steps: st.steps }));
  }

  function show(doc, st) {
    AA.panel.render(doc, Object.assign({ title: 'AutoApply 자동 진행' }, copyState(st)));
  }

  async function run(doc, profile, options) {
    if (AA.autopilot && AA.autopilot.running) return copyState(AA.autopilot);
    const prev = (options && options.prevSteps) || []; // 새로고침 전 단계들 (백그라운드가 이어 줄 때)
    const st = (AA.autopilot = { running: true, stop: false, steps: prev.slice(), message: '진행 중…', tone: 'run' });
    const payload = { profile, options };
    try {
      for (let i = 0; i < MAX_STEPS; i++) {
        if (st.stop) { st.message = '중지했어요.'; st.tone = 'warn'; break; }
        const step = { name: currentStepName(doc), url: doc.defaultView.location.href, action: 'filling', counts: null, items: [], blockers: [], essays: [] };
        st.steps.push(step);
        st.message = `${step.name} 채우는 중…`;
        show(doc, st);

        U.clearMarks(doc);
        const report = await AA.filler.fill(doc, profile, options);
        step.counts = report.counts;
        step.items = report.items;
        step.essays = report.essays;
        step.blockers = AA.filler.blockers(doc, report);

        const nav = findNav(doc);
        if (!nav.next) {
          step.action = 'last';
          st.tone = 'done';
          st.message = nav.submit
            ? `마지막 단계예요. 내용을 확인한 뒤 '${navLabel(nav.submit)}'는 직접 눌러 주세요.`
            : "'다음' 버튼을 찾지 못해 여기서 멈췄어요.";
          break;
        }
        if (step.blockers.length) {
          step.action = 'blocked';
          st.tone = 'warn';
          st.message = `직접 확인할 칸 ${step.blockers.length}개가 있어 멈췄어요. 채운 뒤 다시 '채우고 다음 단계로'를 누르세요.`;
          break;
        }
        if (st.stop) { st.message = '중지했어요.'; st.tone = 'warn'; break; }

        step.action = 'next';
        st.message = `${step.name} 완료 → '다음' 누르는 중…`;
        show(doc, st);
        // '다음'이 페이지를 통째로 새로 불러오면 여기 코드는 사라짐 → 백그라운드가 새 페이지에서 이어 가도록 미리 알림
        if (AA.session) AA.session.set('auto', payload, st.steps);
        const r = await clickNext(doc, nav.next, (t) => { step.confirmed = t; });
        if (!r.changed) {
          step.action = 'stuck';
          st.tone = 'warn';
          st.message = `'다음'을 눌렀지만 넘어가지 않았어요${r.errors.length ? `: ${r.errors.join(' / ')}` : ' (사이트 경고창이나 오류 표시를 확인하세요)'}`;
          break;
        }
        if (i === MAX_STEPS - 1) { st.message = `최대 ${MAX_STEPS}단계까지만 자동 진행해요.`; st.tone = 'warn'; }
      }
    } catch (e) {
      st.tone = 'warn';
      st.message = `오류로 멈췄어요: ${(e && e.message) || e}`;
    }
    st.running = false;
    if (AA.session) AA.session.set('manual', payload, st.steps); // 멈춤 — 새로 로드되면 패널만 다시
    show(doc, st);
    return copyState(st);
  }

  AA.autopilotRun = run;
  AA.autopilotNav = { findNav, navLabel, currentStepName, signature, siteConfirm };
})(typeof window !== 'undefined' ? window : globalThis);
