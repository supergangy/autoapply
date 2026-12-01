/**
 * 페이지 위 결과 패널 (Shadow DOM — 사이트 CSS·스크립트와 분리, 분석 대상에서도 제외).
 * 단계별로: 입력한 칸(이전 값 → 새 값), 직접 확인할 칸, 멈춘 이유를 보여 준다.
 * 항목을 누르면 해당 입력칸으로 스크롤한다.
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  if (AA.panel) return;
  const U = AA.util;

  const HOST_ID = 'autoapply-panel-host';
  const CSS = `
    :host { all: initial; }
    .box { position: fixed; top: 76px; right: 16px; width: 360px; max-height: calc(100vh - 160px); display: flex; flex-direction: column;
      background: #fff; color: #1f2937; border: 1px solid #d1d5db; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,.18);
      font: 13px/1.45 "Pretendard", "Malgun Gothic", system-ui, sans-serif; z-index: 2147483647; }
    .box.min .body { display: none; }
    .head { display: flex; align-items: center; gap: 6px; padding: 9px 12px; border-bottom: 1px solid #e5e7eb; }
    .title { font-weight: 700; flex: 1; }
    button { font: inherit; font-size: 12px; border: 1px solid #d1d5db; background: #f9fafb; color: #1f2937; border-radius: 6px; padding: 3px 8px; cursor: pointer; }
    button:hover { border-color: #6b7280; }
    button.stop { color: #b91c1c; border-color: #fca5a5; }
    .act { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; }
    button.go { width: 100%; padding: 7px 10px; font-size: 13px; font-weight: 700; background: #2563eb; color: #fff; border-color: #2563eb; }
    button.go:hover { background: #1d4ed8; }
    button.go.armed { background: #b45309; border-color: #b45309; }
    button.go:disabled { opacity: .6; cursor: default; }
    .msg { padding: 8px 12px; font-weight: 600; border-bottom: 1px solid #e5e7eb; }
    .msg.run { color: #2563eb; }
    .msg.warn { color: #b45309; background: #fffbeb; }
    .msg.done { color: #15803d; background: #f0fdf4; }
    .body { overflow: auto; padding: 4px 0 8px; }
    details { border-bottom: 1px solid #f3f4f6; }
    summary { cursor: pointer; padding: 7px 12px; display: flex; gap: 6px; align-items: center; list-style: none; }
    summary::-webkit-details-marker { display: none; }
    .sname { font-weight: 600; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .badge { font-size: 11px; border-radius: 999px; padding: 1px 7px; border: 1px solid currentColor; white-space: nowrap; }
    .b-next { color: #15803d; } .b-blocked, .b-stuck { color: #b45309; } .b-last { color: #2563eb; } .b-filling { color: #6b7280; } .b-filled { color: #15803d; }
    .cnt { color: #6b7280; font-size: 12px; white-space: nowrap; }
    ul { list-style: none; margin: 0; padding: 0 12px 6px 12px; }
    li { padding: 4px 6px; border-radius: 6px; cursor: pointer; display: grid; grid-template-columns: 16px 1fr; gap: 4px; }
    li:hover { background: #f3f4f6; }
    .ic { font-weight: 700; }
    .ok .ic { color: #16a34a; } .warn .ic { color: #d97706; } .same .ic { color: #9ca3af; } .stop .ic { color: #dc2626; }
    .lb { font-weight: 600; }
    .sec { color: #9ca3af; font-size: 12px; }
    .val { color: #4b5563; word-break: break-all; }
    .old { color: #9ca3af; text-decoration: line-through; }
    .sub { color: #6b7280; font-size: 12px; padding: 2px 12px 6px; }
    .learn { padding: 6px 12px 8px; border-bottom: 1px solid #e5e7eb; background: #f8fafc; }
    .learn .lt { font-size: 12px; color: #374151; margin-bottom: 4px; }
    .learn label { display: flex; gap: 6px; align-items: flex-start; font-size: 12px; padding: 2px 0; cursor: pointer; }
    .learn .lv { color: #1d4ed8; word-break: break-all; }
    .learn .row2 { display: flex; gap: 6px; margin-top: 6px; }
    button.save { background: #15803d; color: #fff; border-color: #15803d; font-weight: 700; }
    .learn .ok { color: #15803d; font-weight: 600; font-size: 12px; }
    .upd { padding: 8px 12px; border-bottom: 1px solid #f59e0b; background: #fffbeb; }
    .upd:empty { display: none; }
    .upd .lt { font-size: 12px; color: #92400e; font-weight: 700; margin-bottom: 4px; }
    .upd label { display: flex; gap: 6px; align-items: flex-start; font-size: 12px; padding: 2px 0; cursor: pointer; }
    .upd .lv { color: #1d4ed8; word-break: break-all; }
    .upd .row2 { display: flex; gap: 6px; margin-top: 6px; }
    .upd .ok { color: #15803d; font-weight: 600; font-size: 12px; }
    .sug { display: flex; gap: 8px; align-items: center; padding: 3px 12px 6px; font-size: 12px; color: #374151; }
    .sug > div { flex: 1; }
    button.ins { background: #eef2ff; border-color: #6366f1; color: #3730a3; font-weight: 700; }
    .warnline { color: #b45309; font-weight: 600; font-size: 12px; padding: 2px 12px 6px; }
    .prof { display: flex; gap: 6px; align-items: center; padding: 6px 12px; border-bottom: 1px solid #e5e7eb; font-size: 12px; color: #374151; }
    .prof select { flex: 1; font: inherit; font-size: 12px; padding: 2px 4px; border: 1px solid #d1d5db; border-radius: 6px; }
    .ntc { padding: 5px 12px; font-size: 12px; border-bottom: 1px solid #e5e7eb; }
    .ntc:empty { display: none; }
    .ntc.done { color: #15803d; background: #f0fdf4; } .ntc.warn { color: #b45309; background: #fffbeb; } .ntc.run { color: #2563eb; }
    .foot { display: flex; justify-content: flex-end; align-items: center; gap: 6px; padding: 6px 12px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280; }
    .foot button.rep { font-size: 12px; padding: 2px 8px; }
    .autoline { padding: 6px 12px; font-size: 12px; color: #4b5563; border-bottom: 1px solid #e5e7eb; background: #f8fafc; }
  `;

  function h(doc, tag, cls, text) {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function host(doc) {
    let el = doc.getElementById(HOST_ID);
    if (!el) {
      el = doc.createElement('div');
      el.id = HOST_ID;
      el.setAttribute('data-aa-ignore', '');
      (doc.documentElement || doc.body).appendChild(el);
      el.attachShadow({ mode: 'open' });
    }
    return el;
  }

  function goTo(doc, id) {
    const controls = AA.refs && AA.refs.get(id);
    const el = controls && controls.find((c) => c.isConnected);
    if (!el) return;
    const target = U.isChoice(el) && !el.getClientRects().length ? U.ownLabelEl(el) || el : el;
    target.scrollIntoView({ block: 'center' });
    const prev = target.style.getPropertyValue('box-shadow');
    target.style.setProperty('box-shadow', '0 0 0 4px rgba(37,99,235,.45)', 'important');
    setTimeout(() => target.style.setProperty('box-shadow', prev || ''), 1400);
  }

  const short = (s, n) => {
    const t = String(s == null ? '' : s);
    return t.length > n ? `${t.slice(0, n)}…` : t;
  };

  const ACTION = {
    filling: '입력 중', next: '다음 ▶', blocked: '멈춤', stuck: '안 넘어감', last: '마지막', filled: '입력 완료', stopped: '중지',
  };
  const ATTENTION = new Set(['unmatched', 'consent', 'nomatch', 'disabled', 'unsupported', 'error', 'rowsShort', 'blind', 'pending']);

  function itemLi(doc, cls, icon, label, valueNode, onClick, section) {
    const li = h(doc, 'li', cls);
    li.append(h(doc, 'span', 'ic', icon));
    const right = h(doc, 'span');
    right.append(h(doc, 'span', 'lb', label));
    if (section && section !== label) right.append(h(doc, 'span', 'sec', ` · ${section}`));
    if (valueNode) right.append(h(doc, 'br'), valueNode);
    li.append(right);
    if (onClick) li.addEventListener('click', onClick);
    return li;
  }

  function stepBlock(doc, step, i, open) {
    const det = h(doc, 'details');
    if (open) det.open = true;
    const sum = h(doc, 'summary');
    sum.append(h(doc, 'span', 'sname', `${i + 1}. ${step.name || '현재 페이지'}`));
    if (step.counts) sum.append(h(doc, 'span', 'cnt', `입력 ${step.counts.filled}`));
    sum.append(h(doc, 'span', `badge b-${step.action}`, ACTION[step.action] || step.action));
    det.append(sum);

    const ul = h(doc, 'ul');
    // 1) 멈춘 이유 / 직접 확인할 칸
    for (const b of step.blockers || []) {
      ul.append(itemLi(doc, 'stop', '!', b.label, h(doc, 'span', 'val', b.reason), () => goTo(doc, b.id)));
    }
    const items = step.items || [];
    for (const it of items) {
      if (!(ATTENTION.has(it.status) || (it.status === 'novalue' && !it.repeat))) continue;
      if ((step.blockers || []).some((b) => b.label === it.label)) continue;
      ul.append(itemLi(doc, 'warn', '?', it.label, h(doc, 'span', 'val', it.note || it.status), () => goTo(doc, it.id), it.section));
    }
    // 안내 (행 추가, 사이트 규정으로 뺀 항목 등)
    for (const it of items) {
      if (it.status !== 'info' || !it.note) continue;
      ul.append(itemLi(doc, 'same', 'i', it.label, h(doc, 'span', 'val', it.note), () => goTo(doc, it.id), it.section));
    }
    // 2) 입력한 칸: 이전 값 → 새 값
    for (const it of items) {
      if (it.status !== 'filled') continue;
      const same = (it.before || '') === (it.after || '');
      const val = h(doc, 'span', 'val');
      if (same) val.textContent = `${short(it.after, 60)} (같은 값 다시 입력)`;
      else {
        if (it.before) { val.append(h(doc, 'span', 'old', short(it.before, 40)), doc.createTextNode(' → ')); }
        val.append(doc.createTextNode(short(it.after || it.value, 60) || '(비어 있음)'));
      }
      ul.append(itemLi(doc, same ? 'same' : 'ok', '✓', it.label, val, () => goTo(doc, it.id), it.section));
    }
    const kept = items.filter((it) => it.status === 'kept').length;
    det.append(ul);
    if (kept) det.append(h(doc, 'div', 'sub', `이미 값이 있어 그대로 둔 칸 ${kept}개 ('덮어쓰기'를 켜면 다시 입력)`));
    if (step.essays && step.essays.length) {
      det.append(h(doc, 'div', 'sub', `자기소개서 문항 ${step.essays.length}개 — 직접 작성`));
      // 답변 보관함에서 비슷한 문항의 이전 답변 추천 → [넣기] (자동으로 넣지 않음: 기관명·지원분야를 고쳐야 하니까)
      step.essays.forEach((e, i) => {
        const ref = AA.essayRefs && AA.essayRefs[i];
        if (!e.suggest || !ref || !ref.el.isConnected || U.clean(ref.question) !== U.clean(e.question)) return;
        const row = h(doc, 'div', 'sug');
        const info = h(doc, 'div', null);
        info.append(h(doc, 'b', null, `문항 ${i + 1}`), doc.createTextNode(` 비슷한 이전 답변 — ${e.suggest.org || '이전 지원서'} (${e.suggest.savedAt || ''}, 유사 ${Math.round(e.suggest.score * 100)}%, ${e.suggest.len}자${e.suggest.over ? ` · 이 문항 제한 ${e.limit}자 초과` : ''})`));
        const btn = h(doc, 'button', 'ins', '넣기');
        btn.addEventListener('click', () => {
          const sg = AA.filler.insertEssay(i);
          row.replaceChildren(h(doc, 'div', 'warnline', sg ? `문항 ${i + 1}에 ${sg.answer.length}자 넣었어요 — 기관명·지원분야·문항에 맞게 꼭 고쳐 주세요` : '넣지 못했어요 (칸이 바뀜)'));
          if (ref.el.scrollIntoView) ref.el.scrollIntoView({ block: 'center' });
        });
        row.append(info, btn);
        det.append(row);
      });
    }
    return det;
  }

  /**
   * state = { title, running, message, tone: 'run'|'warn'|'done', steps: [{ name, action, counts, items, blockers, essays }] }
   */
  function render(doc, state) {
    const root = host(doc).shadowRoot;
    const wasMin = !!root.querySelector('.box.min');
    root.innerHTML = '';
    root.append(h(doc, 'style', null, CSS));
    const box = h(doc, 'div', `box${wasMin ? ' min' : ''}`);

    const head = h(doc, 'div', 'head');
    head.append(h(doc, 'span', 'title', state.title || 'AutoApply'));
    if (state.running) {
      const stop = h(doc, 'button', 'stop', '중지');
      stop.addEventListener('click', () => { if (AA.autopilot) AA.autopilot.stop = true; stop.textContent = '중지 요청됨'; });
      head.append(stop);
    }
    const min = h(doc, 'button', null, wasMin ? '펼치기' : '접기');
    min.addEventListener('click', () => { box.classList.toggle('min'); min.textContent = box.classList.contains('min') ? '펼치기' : '접기'; });
    const clear = h(doc, 'button', null, '표시 지우기');
    clear.addEventListener('click', () => U.clearMarks(doc));
    const x = h(doc, 'button', null, '닫기');
    x.addEventListener('click', () => { close(doc); if (AA.session) AA.session.end(); if (AA.auto) AA.auto.stop(doc); }); // 닫으면 새 페이지에서도 다시 안 뜸, 이 화면의 자동 입력·저장도 끝
    head.append(min, clear, x);
    box.append(head);

    if (state.message) box.append(h(doc, 'div', `msg ${state.tone || (state.running ? 'run' : 'done')}`, state.message));

    // 프로필 바꾸기 (여러 프로필이 있을 때)
    const lp = AA.lastPayload;
    if (lp && lp.profiles && lp.profiles.length > 1 && AA.store) {
      const row = h(doc, 'div', 'prof');
      row.append(h(doc, 'span', null, '프로필'));
      const sel = h(doc, 'select');
      for (const pf of lp.profiles) {
        const o = h(doc, 'option', null, pf.name);
        o.value = pf.id;
        if (pf.id === lp.profileId) o.selected = true;
        sel.append(o);
      }
      sel.addEventListener('change', async () => {
        sel.disabled = true;
        try {
          if (AA.auto && AA.auto.state(doc)) await AA.auto.switchProfile(doc, sel.value);
          else {
            const a = await AA.store.setActive(sel.value);
            await AA.run('fill', { profile: a.data, options: lp.options, profileId: a.id, profileName: a.name, profiles: await AA.store.list() }, doc);
          }
        } catch (e) { notice(doc, `프로필을 바꾸지 못했어요: ${e.message}`, 'warn'); sel.disabled = false; }
      });
      row.append(sel);
      box.append(row);
    }
    box.append(h(doc, 'div', 'ntc'));

    // '채우고 다음 단계로' — 팝업을 다시 열지 않고 여기서 이어서 진행 (직접 확인할 칸을 처리한 뒤)
    if (!state.running && AA.lastPayload && AA.run) {
      const act = h(doc, 'div', 'act');
      const go = h(doc, 'button', 'go', '채우고 다음 단계로 ▶');
      // '이 페이지만 채우기' 다음에 처음 누를 때는 한 번 더 확인 ('다음'을 누르면 사이트에 저장될 수 있음)
      let armed = !!AA.lastPayload.auto;
      let timer = null;
      go.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          go.classList.add('armed');
          go.textContent = "'다음'을 누르면 저장될 수 있어요 — 한 번 더 누르면 진행";
          timer = setTimeout(() => { armed = false; go.classList.remove('armed'); go.textContent = '채우고 다음 단계로 ▶'; }, 5000);
          return;
        }
        if (timer) clearTimeout(timer);
        go.disabled = true;
        go.textContent = '진행 중…';
        AA.run('autopilotStart', AA.lastPayload, doc);
      });
      act.append(go);
      box.append(act);
    }

    // 자동으로 넣은 값을 직접 바꾸면: '저장된 프로필도 바꿀까요?' (페이지에서 값이 바뀔 때마다 다시 확인)
    const upd = h(doc, 'div', 'upd');
    box.append(upd);
    if (!state.running) { watchEdits(doc); setTimeout(() => refreshUpdates(doc), 0); }

    const autoSave = lp && lp.mode === 'autoRun' && !(lp.settings && lp.settings.autoSave === false);
    if (autoSave) box.append(h(doc, 'div', 'autoline', `직접 입력·선택한 값은 확인 후 사이트의 '다음'·'제출'·'저장'을 누를 때 '${lp.profileName || '프로필'}'에 저장돼요 (프로필에 있던 값을 바꾼 칸은 위에서 물어봐요)`));
    // 직접 입력한 값 → 프로필에 저장 ('프로필에 값 없음'이었던 칸에 사용자가 넣은 값)
    if (!autoSave && !state.running && ((AA.learnRefs && AA.learnRefs.length) || (AA.essayRefs && AA.essayRefs.length)) && AA.filler && AA.filler.collectLearn) {
      const sec = h(doc, 'div', 'learn');
      const open = h(doc, 'button', 'learnBtn', '직접 입력한 값을 프로필에 저장');
      sec.append(open);
      // 저장한 뒤에도 또 고칠 수 있으니 버튼을 다시 보여 줌 (새로고침 없이 몇 번이든)
      const reopen = (msgEl) => {
        sec.innerHTML = '';
        if (msgEl) sec.append(msgEl);
        open.textContent = msgEl ? '또 고친 값이 있으면 다시 저장' : '직접 입력한 값을 프로필에 저장';
        sec.append(open);
      };
      open.addEventListener('click', () => {
        const cands = AA.filler.collectLearn(doc, AA.lastPayload && AA.lastPayload.profile);
        sec.innerHTML = '';
        if (!cands.length) {
          sec.append(h(doc, 'div', 'lt', "저장할 값이 아직 없어요. ('프로필에 값 없음' 칸·사전에 없는 칸·자기소개서(30자 이상)에 직접 넣은 뒤 다시 누르세요)"));
          sec.append(open);
          return;
        }
        sec.append(h(doc, 'div', 'lt', `프로필에 저장할 값 (${cands.length}개) — 빈 칸은 채우고, 이미 있는 값은 '프로필 값 바꿈'을 체크한 것만 바꿔요`));
        const boxes = cands.map((c) => {
          const lb = h(doc, 'label');
          const cb = h(doc, 'input');
          cb.type = 'checkbox';
          cb.checked = !c.update; // 저장된 값을 바꾸는 건 직접 체크해야
          const txt = h(doc, 'span');
          txt.append(h(doc, 'b', null, c.target || c.label), doc.createTextNode(c.update ? ' (프로필 값 바꿈) ' : ' '), h(doc, 'span', 'lv', String(c.shown).slice(0, 80)));
          lb.append(cb, txt);
          sec.append(lb);
          return { c, cb };
        });
        const row = h(doc, 'div', 'row2');
        const save = h(doc, 'button', 'save', '프로필에 저장');
        const cancel = h(doc, 'button', null, '취소');
        row.append(save, cancel);
        sec.append(row);
        cancel.addEventListener('click', () => reopen(null));
        save.addEventListener('click', async () => {
          save.disabled = true;
          try {
            const done = await AA.filler.saveLearn(boxes.filter((x) => x.cb.checked).map((x) => x.c));
            reopen(h(doc, 'div', 'ok', done.length ? `프로필에 ${done.length}칸 저장했어요: ${done.slice(0, 6).join(', ')}${done.length > 6 ? ' …' : ''}` : '저장할 빈 프로필 칸이 없었어요 (이미 값이 있음)'));
            refreshUpdates(doc);
          } catch (e) {
            save.disabled = false;
            sec.append(h(doc, 'div', 'lt', `저장 실패: ${e.message}`));
          }
        });
      });
      box.append(sec);
    }

    const body = h(doc, 'div', 'body');
    const steps = state.steps || [];
    steps.forEach((st, i) => body.append(stepBlock(doc, st, i, i === steps.length - 1)));
    box.append(body);
    // 안 된 칸 신고 (값 없이 진단 보고서 → 신고 화면에서 확인 후 직접 보냄)
    if (AA.report && !state.running) {
      const foot = h(doc, 'div', 'foot');
      const rep = h(doc, 'button', 'rep', '안 된 칸 신고');
      rep.title = '못 채운 칸을 개발자에게 알려 주세요 — 입력값 없이 칸 이름·구조만, 보내기 전에 확인할 수 있어요';
      rep.addEventListener('click', async () => {
        rep.disabled = true;
        rep.textContent = '보고서 만드는 중…';
        try {
          await AA.report.open(doc);
          rep.textContent = '새 탭에 신고 화면을 열었어요';
        } catch (e) {
          rep.textContent = `못 만들었어요: ${e.message}`;
        }
        setTimeout(() => { rep.disabled = false; rep.textContent = '안 된 칸 신고'; }, 4000);
      });
      foot.append(h(doc, 'span', null, '안 들어간 칸이 있나요?'), rep);
      box.append(foot);
    }
    root.append(box);
  }

  // ───── 수정 감지: 자동으로 넣은 칸을 사용자가 바꾸면 프로필도 바꿀지 묻기 ─────
  const dismissed = new Set(); // '이번 지원서만'을 고른 변경 (같은 값이면 다시 안 물어봄)
  const updKey = (c) => `${c.target}|${c.label}|${c.after}`;
  function watchEdits(doc) {
    if (doc.__aaWatchEdits) return;
    doc.__aaWatchEdits = true;
    let t = null;
    const on = (e) => {
      if (e.target && e.target.id === HOST_ID) return; // 패널 안 (그림자 영역)
      clearTimeout(t);
      t = setTimeout(() => refreshUpdates(doc), 500);
    };
    doc.addEventListener('change', on, true);
    doc.addEventListener('input', on, true);
  }
  function refreshUpdates(doc) {
    const hostEl = doc.getElementById(HOST_ID);
    const slot = hostEl && hostEl.shadowRoot.querySelector('.upd');
    if (!slot || slot.dataset.busy) return;
    if (!AA.filler || !AA.filler.collectLearn || !AA.lastPayload) return;
    let ups = [];
    try { ups = AA.filler.collectLearn(doc, AA.lastPayload.profile).filter((c) => c.update && !dismissed.has(updKey(c))); } catch (e) { return; }
    slot.innerHTML = '';
    if (!ups.length) return;
    slot.append(h(doc, 'div', 'lt', `자동으로 넣은 값을 바꿨어요 (${ups.length}칸) — 저장된 프로필도 바꿀까요?`));
    const boxes = ups.map((c) => {
      const lb = h(doc, 'label');
      const cb = h(doc, 'input');
      cb.type = 'checkbox';
      cb.checked = true;
      const txt = h(doc, 'span');
      txt.append(h(doc, 'b', null, c.target || c.label), doc.createTextNode(' '), h(doc, 'span', 'old', String(c.before).slice(0, 40)), doc.createTextNode(' → '), h(doc, 'span', 'lv', String(c.after).slice(0, 60)));
      lb.append(cb, txt);
      slot.append(lb);
      return { c, cb };
    });
    const row = h(doc, 'div', 'row2');
    const yes = h(doc, 'button', 'save updYes', '프로필도 바꾸기');
    const no = h(doc, 'button', 'updNo', '이번 지원서만');
    row.append(yes, no);
    slot.append(row);
    no.addEventListener('click', () => { ups.forEach((c) => dismissed.add(updKey(c))); slot.innerHTML = ''; });
    yes.addEventListener('click', async () => {
      yes.disabled = true;
      slot.dataset.busy = '1';
      try {
        const picks = boxes.filter((x) => x.cb.checked).map((x) => x.c);
        boxes.filter((x) => !x.cb.checked).forEach((x) => dismissed.add(updKey(x.c)));
        const done = await AA.filler.saveLearn(picks);
        slot.innerHTML = '';
        slot.append(h(doc, 'div', 'ok', done.length ? `프로필을 바꿨어요: ${done.slice(0, 5).join(', ')}${done.length > 5 ? ' …' : ''}` : '바꿀 값이 없었어요'));
      } catch (e) {
        yes.disabled = false;
        slot.append(h(doc, 'div', 'lt', `저장 실패: ${e.message}`));
      } finally {
        delete slot.dataset.busy;
      }
    });
  }

  /** 패널을 다시 그리지 않고 한 줄 알림만 (자동 저장 결과 등) */
  function notice(doc, text, tone) {
    const hostEl = doc.getElementById(HOST_ID);
    const el = hostEl && hostEl.shadowRoot && hostEl.shadowRoot.querySelector('.ntc');
    if (!el) return;
    el.className = `ntc ${tone || 'done'}`;
    el.textContent = text || '';
  }

  function close(doc) {
    const el = doc.getElementById(HOST_ID);
    if (el) el.remove();
  }

  AA.panel = { render, close, refreshUpdates, notice };
})(typeof window !== 'undefined' ? window : globalThis);
