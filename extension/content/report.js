/**
 * '안 된 칸 신고' — 지원서에서 못 채운 칸을 개발자에게 알려 주는 진단 보고서 (사용자가 보고 직접 보냄).
 *
 *  build(doc)      보고서 { site, platform, step, problems, empty, blocks, unknown, structure } — 입력값·프로필 값 없음
 *  toMarkdown(r)   GitHub 이슈에 붙일 글
 *  snapshot(doc)   화면 구조 파일 (값 지운 HTML) — 개발자가 모의 화면으로 만들어 재현
 *  note(doc, r, p) 채우기가 끝날 때 못 채운 칸이 있으면 '문제 기록'(이 PC, 최근 20개)에 남김
 *
 * 개인정보: 입력칸 값·선택 상태는 넣지 않고, 화면 글자 중 프로필 값(이름·연락처·이메일·주소·학교·회사 등)과
 * 이메일·전화번호·주민번호 모양은 ▒▒로 가림. 보내기 전에 신고 화면에서 사용자가 직접 확인하고 고칠 수 있음.
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  if (AA.report) return;
  const U = AA.util;
  const MASK = '▒▒';
  const inExtension = () => typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.runtime.sendMessage;
  const version = () => { try { return chrome.runtime.getManifest().version; } catch (e) { return 'dev'; } };

  // ───────────────────────── 개인정보 가리기 ─────────────────────────
  const PERSONAL = {
    basic: ['nameKo', 'nameEn', 'nameHanja', 'phone', 'tel', 'emergencyPhone', 'email', 'address1', 'address2', 'zipcode', 'birth', 'birthMD'],
    preference: ['veteranNo'],
    military: ['exemptionReason'],
  };
  const PERSONAL_LIST = {
    education: ['school', 'major', 'minor'],
    careers: ['company', 'dept', 'duty'],
    experiences: ['org', 'content'],
    certificates: ['number'],
    languages: ['number'],
    training: ['content'],
    awards: ['content'],
  };
  const GENERIC = [
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, // 이메일
    /\b\d{6}\s*-\s*[1-4]\d{6}\b/g, // 주민등록번호
    /\b01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}\b/g, // 휴대전화
    /\b0\d{1,2}-\d{3,4}-\d{4}\b/g, // 일반전화
  ];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /** 프로필 → 가릴 글자 목록 (길이 순, 변형 포함: 숫자만·띄어쓰기 없앰·날짜 모양) */
  function secretsOf(profile) {
    const out = new Set();
    const add = (v) => {
      const s = String(v == null ? '' : v).trim();
      if (s.length < 2) return;
      out.add(s);
      const nos = s.replace(/\s+/g, '');
      if (nos.length >= 2) out.add(nos);
      const digits = s.replace(/\D/g, '');
      if (digits.length >= 7 && digits.length >= s.replace(/[\s\-.()]/g, '').length) { // 전화번호·생년월일 같은 숫자 값
        out.add(digits);
        if (digits.length >= 8) { out.add(digits.slice(-8)); out.add(`${digits.slice(-8, -4)}-${digits.slice(-4)}`); }
      }
      const d = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); // 날짜
      if (d) [`${d[1]}${d[2]}${d[3]}`, `${d[1]}.${d[2]}.${d[3]}`, `${d[1]}. ${+d[2]}. ${+d[3]}`, `${d[1].slice(2)}${d[2]}${d[3]}`, `${d[1]}년 ${+d[2]}월 ${+d[3]}일`].forEach((x) => out.add(x));
      const em = s.match(/^([^@\s]{4,})@/); // 이메일 아이디
      if (em) out.add(em[1]);
    };
    const p = profile || {};
    for (const [sec, keys] of Object.entries(PERSONAL)) for (const k of keys) add((p[sec] || {})[k]);
    for (const [list, keys] of Object.entries(PERSONAL_LIST)) for (const it of p[list] || []) for (const k of keys) add(it && it[k]);
    for (const e of p.essays || []) add(e && e.answer);
    for (const x of Object.values(p.extra || {})) add(x && x.value);
    return Array.from(out).sort((a, b) => b.length - a.length);
  }

  /** 프로필로 가리는 함수 (글자 → 가린 글자) */
  function maskerFor(profile) {
    const secrets = secretsOf(profile);
    const big = secrets.length ? new RegExp(secrets.map(esc).join('|'), 'gi') : null;
    return (text) => {
      if (text == null) return text;
      let s = String(text);
      if (big) s = s.replace(big, MASK);
      for (const re of GENERIC) s = s.replace(re, MASK);
      return s;
    };
  }

  /** 객체 안의 모든 글자 가리기 */
  function maskDeep(v, mask) {
    if (typeof v === 'string') return mask(v);
    if (Array.isArray(v)) return v.map((x) => maskDeep(x, mask));
    if (v && typeof v === 'object') {
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = maskDeep(x, mask);
      return o;
    }
    return v;
  }

  async function profileFor(doc) {
    const st = AA.auto && AA.auto.state && AA.auto.state(doc);
    if (st && st.payload && st.payload.profile) return st.payload.profile;
    if (AA.lastPayload && AA.lastPayload.profile) return AA.lastPayload.profile;
    if (AA.store && inExtension()) { try { return (await AA.store.active()).data || {}; } catch (e) { /* noop */ } }
    return {};
  }

  // ───────────────────────── 보고서 ─────────────────────────
  // 확장이 못 넣은 칸 (확장 쪽 문제일 수 있음) / 프로필에 값이 없어 비운 칸 (프로필 문제)
  const PROBLEM = new Set(['unmatched', 'nomatch', 'unsupported', 'error', 'rowsShort', 'pending', 'disabled', 'blind']);
  const REASON = {
    unmatched: '무슨 항목인지 모름', nomatch: '맞는 선택지를 못 찾음', unsupported: '아직 못 다루는 입력 방식', error: '오류',
    rowsShort: '행·블록을 못 늘림', pending: '같은 블록의 다른 칸을 먼저 골라야 함', disabled: '잠긴 칸', blind: '블라인드 처리 확인',
  };
  const urlOf = (doc) => { try { const l = doc.defaultView.location; return `${l.origin}${l.pathname}`; } catch (e) { return ''; } };
  const kindOf = (c) => (c.combo ? '드롭다운(직접 만든 것)' : c.tag === 'select' ? '선택 상자' : c.type === 'radio' ? '라디오' : c.type === 'checkbox' ? '체크박스' : c.tag === 'textarea' ? '긴 글' : c.readonly ? '읽기 전용(검색 창으로 입력)' : `입력칸(${c.type || 'text'})`);

  /** 지금 화면의 진단 보고서 (값 없음, 가림 처리됨) */
  async function build(doc, opts) {
    const o = opts || {};
    const profile = o.profile || (await profileFor(doc));
    const mask = maskerFor(profile);
    const s = AA.scanner.scan(doc);
    const sum = AA.scanner.summarize(s);
    // 마지막 채우기 결과 (자동 실행이면 이 화면에서 채운 것 전부)
    const st = AA.auto && AA.auto.state && AA.auto.state(doc);
    const lastStep = st && st.steps && st.steps.length ? st.steps[st.steps.length - 1] : null;
    const items = (lastStep && lastStep.items) || (doc.__aaLastFill && doc.__aaLastFill.items) || [];
    const pick = (it) => ({ label: it.label || '', section: it.section || '', status: it.status, reason: it.note || REASON[it.status] || it.status, target: it.target || '' });
    const problems = items.filter((it) => PROBLEM.has(it.status)).map(pick);
    const empty = items.filter((it) => it.status === 'novalue').map(pick);
    const filled = items.filter((it) => it.status === 'filled').length;
    const blocks = (sum.blocks || []).map((b) => Object.assign({}, b, { profileItems: AA.filler.itemsFor ? AA.filler.itemsFor(profile, b.list, b.heading).length : null }));
    const grids = (sum.grids || []).map((gr) => ({ list: gr.list, section: gr.section, headers: gr.headers, rows: gr.rows, addButton: gr.addButton, profileItems: AA.filler.itemsFor ? AA.filler.itemsFor(profile, gr.list, '').length : null }));
    const unknown = (sum.groups || []).filter((gp) => !gp.key && !gp.consent).slice(0, 40).map((gp) => ({
      label: gp.label, section: gp.section, kinds: Array.from(new Set(gp.controls.map(kindOf))),
      options: gp.controls.flatMap((c) => c.options || (c.optionLabel ? [c.optionLabel] : [])).slice(0, 15),
    }));
    const r = {
      tool: 'AutoApply', version: version(), at: new Date().toISOString(),
      browser: (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1] ? `Chrome ${navigator.userAgent.match(/Chrome\/(\d+)/)[1]}` : '',
      url: urlOf(doc), title: doc.title || '', top: sum.frame ? sum.frame.top : true,
      platform: sum.platform, step: AA.autopilotNav ? AA.autopilotNav.currentStepName(doc) : '',
      counts: { fields: s.total, filled, problems: problems.length, empty: empty.length, unknown: unknown.length },
      problems, empty, blocks, grids, unknown,
      buttons: (sum.buttons || []).slice(0, 40),
      structure: { headings: sum.headings, widgets: sum.widgets, groups: (sum.groups || []).slice(0, 150) },
    };
    return maskDeep(r, mask);
  }

  /** GitHub 이슈용 글 (structure는 접어 둠, 길면 자름) */
  function toMarkdown(r, opts) {
    const o = opts || {};
    const L = [];
    const cell = (x) => String(x == null ? '' : x).replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, 80);
    L.push(`**사이트** ${r.url}${r.top === false ? ' (iframe 안)' : ''}`);
    L.push(`**제목** ${cell(r.title)} · **단계** ${cell(r.step) || '-'} · **보정** ${r.platform || '범용'}`);
    L.push(`**확장** ${r.version} · ${r.browser} · ${r.at.slice(0, 10)}`);
    L.push(`**칸** 전체 ${r.counts.fields} · 채움 ${r.counts.filled} · 못 넣음 ${r.counts.problems} · 프로필에 값 없음 ${r.counts.empty} · 모르는 칸 ${r.counts.unknown}`);
    if (r.problems.length) {
      L.push('', `### 확장이 못 넣은 칸 (${r.problems.length})`, '| 칸 | 영역 | 이유 | 프로필 항목 |', '|---|---|---|---|');
      for (const p of r.problems.slice(0, 40)) L.push(`| ${cell(p.label)} | ${cell(p.section)} | ${cell(p.reason)} | ${cell(p.target)} |`);
    }
    // 표로 처리한 목록과 겹치는 빈 영역(소제목만 있는 것)은 빼고, 같은 목록·영역은 하나만
    const gridLists = new Set(r.grids.map((gr) => gr.list));
    const seen = new Set();
    const lists = [...r.grids.map((gr) => ({ list: gr.list, where: gr.section, have: gr.rows, unit: '표 행', add: gr.addButton, need: gr.profileItems })),
      ...r.blocks.filter((b) => !(b.count === 0 && gridLists.has(b.list))).map((b) => ({ list: b.list, where: b.heading, have: b.count, unit: '블록', add: b.addButton, need: b.profileItems }))]
      .filter((x) => { const k = `${x.list}|${x.where}`; if (seen.has(k)) return false; seen.add(k); return true; });
    if (lists.length) {
      L.push('', '### 반복 항목 (학력·자격·경력 등)', '| 항목 | 영역 | 화면 | 프로필 항목 수 | 추가 버튼 |', '|---|---|---|---|---|');
      for (const x of lists) {
        const short = x.need != null && x.need > x.have;
        L.push(`| ${x.list} | ${cell(x.where)} | ${x.unit} ${x.have} | ${x.need == null ? '' : x.need} | ${x.add ? '찾음' : short ? '**못 찾음 (모자람)**' : '못 찾음'} |`);
      }
    }
    if (r.unknown.length) {
      L.push('', `### 무슨 항목인지 모르는 칸 (${r.unknown.length})`);
      for (const u of r.unknown.slice(0, 25)) L.push(`- ${cell(u.label) || '(이름 없음)'} — ${cell(u.section)} · ${u.kinds.join(', ')}${u.options.length ? ` · 선택지: ${u.options.slice(0, 8).map(cell).join(' / ')}` : ''}`);
    }
    if (r.empty.length) {
      L.push('', `<details><summary>프로필에 값이 없어 비운 칸 (${r.empty.length})</summary>`, '');
      L.push(r.empty.slice(0, 60).map((e) => `${cell(e.label)}${e.target ? ` → ${cell(e.target)}` : ''}`).join(' · '));
      L.push('', '</details>');
    }
    if (o.structure !== false) {
      let json = JSON.stringify({ buttons: r.buttons, structure: r.structure });
      const max = o.maxStructure || 12000;
      if (json.length > max) json = `${json.slice(0, max)} …(잘림 — 화면 구조 파일을 첨부해 주세요)`;
      L.push('', '<details><summary>화면 구조 (값 없음)</summary>', '', '```json', json, '```', '', '</details>');
    }
    return L.join('\n');
  }

  // ───────────────────────── 화면 구조 파일 (값 지운 HTML) ─────────────────────────
  const TEXTY = /^(text|search|email|tel|url|number|date|month|week|time|datetime-local|password|hidden)?$/i;
  async function snapshot(doc, opts) {
    const o = opts || {};
    const mask = maskerFor(o.profile || (await profileFor(doc)));
    const root = doc.documentElement.cloneNode(true);
    root.querySelectorAll('script,noscript,object,embed,template,#autoapply-panel-host,link[rel=preload],link[rel=modulepreload],link[rel=prefetch]').forEach((n) => n.remove());
    for (const f of root.querySelectorAll('iframe,frame')) f.setAttribute('src', 'about:blank');
    for (const el of root.querySelectorAll('input')) {
      const t = (el.getAttribute('type') || '').toLowerCase();
      if (t === 'checkbox' || t === 'radio') el.removeAttribute('checked');
      else if (TEXTY.test(t)) el.removeAttribute('value');
      el.removeAttribute('autocomplete');
    }
    for (const el of root.querySelectorAll('textarea')) el.textContent = '';
    for (const el of root.querySelectorAll('option[selected]')) el.removeAttribute('selected');
    for (const el of root.querySelectorAll('[contenteditable]')) el.textContent = '';
    for (const el of root.querySelectorAll('*')) {
      for (const a of Array.from(el.attributes)) {
        if (/^data-aa-/.test(a.name) || /^on/i.test(a.name) && a.value.length > 300) el.removeAttribute(a.name);
      }
    }
    for (const p of root.querySelectorAll('path[d]')) p.setAttribute('d', ''); // 아이콘 모양 데이터 (용량만 큼)
    const head = `<!-- AutoApply 화면 구조 파일 (입력값 지움, 개인정보 가림) · ${version()} · ${urlOf(doc)} · ${new Date().toISOString().slice(0, 16)} -->\n`;
    let base = '';
    try { base = `<base href="${doc.defaultView.location.origin}/">`; } catch (e) { /* noop */ }
    let html = root.outerHTML.replace(/<head([^>]*)>/i, `<head$1>${base}`);
    html = mask(html);
    return `<!doctype html>\n${head}${html}`;
  }

  // ───────────────────────── 문제 기록 (이 PC, 최근 20개) ─────────────────────────
  const RECORD_STATUSES = new Set(['unmatched', 'nomatch', 'unsupported', 'error', 'rowsShort']);
  function note(doc, result, profile) {
    try {
      if (!inExtension() || !result || !result.items) return;
      const bad = result.items.filter((it) => RECORD_STATUSES.has(it.status) && !(it.status === 'unmatched' && /동의|확인|서약/.test(it.label || '')));
      if (!bad.length) return;
      const mask = maskerFor(profile);
      const rec = maskDeep({
        at: Date.now(), url: urlOf(doc), title: (doc.title || '').slice(0, 80), version: version(),
        platform: result.platform || '', step: AA.autopilotNav ? AA.autopilotNav.currentStepName(doc) : '',
        problems: bad.slice(0, 30).map((it) => ({ label: it.label || '', section: it.section || '', status: it.status, reason: it.note || REASON[it.status] || it.status, target: it.target || '' })),
      }, mask);
      chrome.runtime.sendMessage({ type: 'aaIssueLog', rec });
    } catch (e) { /* 확장이 새로고침됨 등 */ }
  }

  /** 신고 화면 열기 (결과 패널 버튼) — 백그라운드가 브라우저 메모리에 잠시 두고 새 탭으로 */
  async function open(doc) {
    const profile = await profileFor(doc);
    const report = await build(doc, { profile });
    const html = await snapshot(doc, { profile });
    if (!inExtension()) return { report, html };
    chrome.runtime.sendMessage({ type: 'aaOpenReport', report, snapshot: html });
    return { opened: true };
  }

  AA.report = { build, toMarkdown, snapshot, note, open, maskerFor, secretsOf, MASK };
})(typeof window !== 'undefined' ? window : globalThis);
