/**
 * 페이지 분석기: 입력칸을 찾아 "무슨 항목인지" 판별한다.
 *
 *  - grids:  머리글 행이 있는 표 (학력/교육/자격/어학/경력 등 반복 항목). 행 i ↔ 프로필 항목 i
 *  - groups: 단일 항목 (같은 라벨을 공유하는 칸들은 하나로 묶음: 휴대폰 3칸, 생년월일 3칸 등)
 *  - essays: 자기소개서 문항 (textarea + 질문 + 글자수 제한)
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  if (AA.scanner) return;
  const U = AA.util;
  const D = AA.dict;

  // 사이트 검색창 (schKeyword 등). School* 같은 학력 칸은 제외
  const IGNORE_NAME = /^(q|query|keyword|kwd|search\w*|sch(?!ool)\w*)$/i;
  const IGNORE_ANY = /captcha|자동입력방지|보안문자/i;

  function isIgnored(el, adapter) {
    if (adapter.allowControl && adapter.allowControl(el)) return false; // 사이트가 검색칸으로 값을 고르는 칸 (리크루터 자격증 검색 등)
    if (U.type(el) === 'search') return true;
    if (el.getAttribute('aria-hidden') === 'true') return true; // MUI 자동높이 textarea의 숨은 복제본 등
    if (el.closest('header,nav,[role="search"],[role="dialog"],[data-aa-ignore]')) return true;
    if (adapter.ignore && el.closest(adapter.ignore)) return true;
    if (adapter.ignoreControl && adapter.ignoreControl(el)) return true;
    if (IGNORE_NAME.test(el.name || '') || IGNORE_NAME.test(el.id || '')) return true;
    const s = `${el.name || ''} ${el.id || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('title') || ''}`;
    return IGNORE_ANY.test(s);
  }

  function makeOk(adapter) {
    // forceVisible: 접힌 드롭다운 안의 체크박스처럼 숨어 있어도 채울 수 있는 칸 (어댑터가 지정)
    return (el) => U.isControl(el) && (U.isVisible(el) || !!(adapter.forceVisible && adapter.forceVisible(el))) && !isIgnored(el, adapter);
  }

  // ───────────────────────── 표(grid) ─────────────────────────
  function isHeaderRow(tr) {
    if (U.containsControl(tr)) return false;
    const cells = Array.from(tr.cells);
    if (!cells.length) return false;
    const inThead = tr.parentElement && tr.parentElement.tagName === 'THEAD';
    if (!inThead && !cells.every((c) => c.tagName === 'TH')) return false;
    return cells.reduce((s, c) => s + (c.colSpan || 1), 0) >= 2;
  }

  /** rowspan/colspan을 반영한 셀 점유 행렬 */
  function occupancy(rows) {
    const occ = rows.map(() => []);
    rows.forEach((tr, r) => {
      let c = 0;
      for (const cell of tr.cells) {
        while (occ[r][c]) c++;
        const cs = Math.max(1, cell.colSpan || 1);
        const rs = Math.max(1, cell.rowSpan || 1);
        for (let i = 0; i < rs && r + i < rows.length; i++) {
          for (let j = 0; j < cs; j++) occ[r + i][c + j] = cell;
        }
        c += cs;
      }
    });
    return occ;
  }

  const LEVEL_WORD = /고등|대학|대학원|석사|박사|전문/;
  function rowLabelOf(tr) {
    for (const cell of tr.cells) {
      if (U.containsControl(cell)) continue;
      const t = U.textOf(cell);
      if (t && LEVEL_WORD.test(t)) return t;
    }
    return '';
  }

  const ADD_RE = /^[+＋]?\s*[가-힣a-z\s]{0,10}(추가|추가하기|추가\s*입력|add)\s*[+＋]?$|^[+＋]$/i;
  const ADD_BAD = /저장|제출|삭제|지원|완료|임시|취소/;

  function buttonText(b) {
    if (b.tagName === 'INPUT') return U.clean(b.value);
    const img = b.querySelector('img');
    const t = U.clean(U.textOf(b) || b.getAttribute('title') || b.getAttribute('aria-label') || (img && img.alt) || '');
    // 글자 없는 아이콘 '추가' 버튼 (리크루터: <button class="btn btn-icon btn-add" data-button="add">)
    if (!t && (/^add$/i.test(b.getAttribute('data-button') || '') || /(^|\s)btn-?add(\s|$)/i.test(b.className || ''))) return '추가';
    return t;
  }

  /** 표 주변의 '추가' 버튼. 다른 입력칸까지 포함하는 범위로는 넓히지 않는다. */
  function findAddButton(table) {
    let scope = table;
    for (let i = 0; i < 4 && scope; i++, scope = scope.parentElement) {
      if (scope !== table) {
        const foreign = Array.from(scope.querySelectorAll(U.FIELD_SEL)).some((c) => !table.contains(c));
        if (foreign) break;
      }
      for (const b of scope.querySelectorAll('button,a,input[type=button],[role=button]')) {
        if (!U.isVisible(b)) continue;
        const t = buttonText(b);
        if (t && ADD_RE.test(t) && !ADD_BAD.test(t)) return b;
      }
    }
    return null;
  }

  /**
   * 한 칸에 서로 다른 항목이 같이 있는 경우 나눈다. 예) "회사명 / 고용형태" 칸 = [회사명(placeholder)] + [고용형태 select],
   * "근무부서 / 직급" 칸 = [근무부서(placeholder)] + [직급(placeholder)]. placeholder로 구분되는 칸만 나누고,
   * 남은 칸은 머리글을 '/'로 나눈 조각 중 아직 안 쓴 항목으로 본다. (기간 시작~종료 2칸은 그대로)
   */
  function splitCell(cell, listKey, headerParts) {
    if (cell.controls.length < 2) return [cell];
    const subs = [];
    const rest = [];
    for (const el of cell.controls) {
      const ph = U.clean(el.getAttribute('placeholder') || '');
      const m = ph && !/^예\)|^ex\)|\d/.test(ph) ? D.matchColumn(listKey, [ph]) : null;
      if (m) subs.push(Object.assign({}, cell, { match: m, controls: [el], label: ph }));
      else rest.push(el);
    }
    if (!subs.length) return [cell];
    if (rest.length) {
      const used = new Set(subs.map((s) => s.match.col));
      let m = null;
      let label = '';
      for (const part of headerParts.flatMap((p) => p.split(/[\/,]|\s·\s/))) {
        const c = D.matchColumn(listKey, [part]);
        if (c && !used.has(c.col)) { m = c; label = U.clean(part); break; }
      }
      subs.push(Object.assign({}, cell, { match: m, controls: rest, label }));
    }
    return subs;
  }

  function analyzeTable(table, sectionOf, ok) {
    if (!U.isVisible(table)) return null;
    const rows = Array.from(table.rows);
    if (rows.length < 2) return null;
    let h = 0;
    while (h < rows.length && isHeaderRow(rows[h])) h++;
    if (h === 0 || h >= rows.length) return null;

    const occ = occupancy(rows);
    const width = Math.max(...occ.slice(0, h).map((r) => r.length));
    const headers = [];
    for (let c = 0; c < width; c++) {
      const parts = [];
      for (let r = 0; r < h; r++) {
        const cell = occ[r][c];
        const t = cell ? U.textOf(cell) : '';
        if (t && parts[parts.length - 1] !== t) parts.push(t);
      }
      headers.push(parts);
    }

    const section = sectionOf(table);
    if (section.key === 'essays') return null;
    // 다단 머리글은 가장 아래(구체적인) 글자부터 시도: ["학점","만점"] → "만점" → "학점" → "학점 만점"
    const mapWith = (lk) => headers.map((parts) => D.matchColumn(lk, parts.slice().reverse().concat(parts.length > 1 ? [parts.join(' ')] : [])));

    let list = null, mapping = null;
    if (D.lists[section.key]) {
      const m = mapWith(section.key);
      if (m.some(Boolean)) { list = section.key; mapping = m; }
    }
    if (!list) {
      let bestN = 1;
      for (const lk of D.LIST_KEYS) {
        const m = mapWith(lk);
        const n = m.filter(Boolean).length;
        if (n > bestN) { bestN = n; list = lk; mapping = m; }
      }
      if (!list) return null;
    }

    const dataRows = [];
    for (let r = h; r < rows.length; r++) {
      const tr = rows[r];
      if (!U.isVisible(tr)) continue;
      const cells = [];
      for (const td of tr.cells) {
        const controls = Array.from(td.querySelectorAll(U.CONTROL_SEL)).filter((el) => el.closest('table') === table && ok(el));
        if (!controls.length) continue;
        const col = occ[r].indexOf(td);
        cells.push(...splitCell({ td, col, match: mapping[col] || null, controls }, list, headers[col] || []));
      }
      if (cells.length) dataRows.push({ tr, cells, rowLabel: rowLabelOf(tr) });
    }
    if (!dataRows.length) return null;

    return {
      table, list, section, mapping,
      headers: headers.map((p) => p.join(' ')),
      rows: dataRows,
      addButton: findAddButton(table),
    };
  }

  // ───────────────────────── 단일 항목 ─────────────────────────
  function parseLimit(text, counterOnly) {
    const t = String(text || '');
    const c = t.match(/\d[\d,]*\s*\/\s*(\d[\d,]*)\s*(자|byte|bytes|바이트|글자)?/i) ||
      t.match(/(?:^|\s)\/\s*(\d[\d,]*)\s*(자|byte|bytes|바이트|글자)?\s*$/i); // 카운터 숫자 없이 "/700"만 보이는 경우
    if (c) return { n: +c[1].replace(/,/g, ''), unit: /byte|바이트/i.test(c[2] || '') ? 'byte' : 'char' };
    if (counterOnly) return null;
    const all = Array.from(t.matchAll(/(\d[\d,]*)\s*(자|byte|bytes|바이트|글자)/gi));
    if (!all.length) return null;
    return all
      .map((x) => ({ n: +x[1].replace(/,/g, ''), unit: /byte|바이트/i.test(x[2]) ? 'byte' : 'char' }))
      .sort((a, b) => b.n - a.n)[0];
  }

  function essayInfo(ta, section, adapter) {
    const question = U.questionText(ta);
    let limit = ta.maxLength > 0 && ta.maxLength < 100000 ? ta.maxLength : null;
    let unit = 'char';
    const above = U.questionBlocks(ta).join(' ');
    let near = `${U.textOf(ta.parentElement)} ${ta.nextElementSibling ? U.textOf(ta.nextElementSibling) : ''}`;
    // 입력칸을 감싼 상자(mat-form-field 등) 바로 다음의 짧은 글 — 예) "/700"
    for (let n = ta, i = 0; n && i < 5; n = n.parentElement, i++) {
      const sib = n.nextElementSibling;
      if (!sib) continue;
      const t = U.textOf(sib);
      if (t && t.length <= 20 && !U.containsControl(sib)) near += ` ${t}`;
      break;
    }
    // 마지막: 칸 바로 옆 글 (예: "300자 이상 1000자 이내 / [0] / 1000자" — 카운터 숫자가 입력칸이라 글자에 없음)
    const lim = parseLimit(above, true) || parseLimit(question) || parseLimit(above) || parseLimit(near, true) || parseLimit(near);
    if (lim) {
      if (!limit) limit = lim.n;
      unit = lim.unit;
    }
    const required = ta.required || ta.getAttribute('aria-required') === 'true' || /\*/.test(above) ||
      !!(adapter && adapter.required && adapter.required(ta));
    return { el: ta, question, limit, unit, section, required };
  }

  function buildGroups(controls, sectionOf, adapter) {
    const groups = [];
    const byKey = new Map();
    const ids = new Map();
    let seq = 0;
    const idOf = (n) => {
      if (!ids.has(n)) ids.set(n, ++seq);
      return ids.get(n);
    };

    for (const el of controls) {
      // 어댑터가 지정한 동의·확인 칸 (예: 잡앤랩 응시자격 체크박스) — 이름별로 묶고 절대 채우지 않음
      const fc = adapter.consentControl ? adapter.consentControl(el) : null;
      if (fc) {
        const k = `cn:${el.name || ++seq}`;
        let gp = byKey.get(k);
        if (!gp) {
          const info = typeof fc === 'object' ? fc : { label: typeof fc === 'string' ? fc : '' };
          gp = { label: info.label || el.name || '동의·확인', texts: [info.label || ''], section: sectionOf(el), match: null, controls: [], requiredHint: true, forcedConsent: true, consentAll: !!info.all };
          byKey.set(k, gp);
          groups.push(gp);
        }
        gp.controls.push(el);
        continue;
      }
      // 어댑터가 묶어 준 칸 (예: 리크루터 추가질문 '여러 개 중 고르기' 체크박스들 → 질문 하나)
      const gc = adapter.groupControl ? adapter.groupControl(el) : null;
      if (gc) {
        const k = `gc:${gc.key}`;
        let gp = byKey.get(k);
        if (!gp) {
          gp = { label: gc.label, texts: [gc.label], section: sectionOf(el), match: null, controls: [], requiredHint: !!gc.required };
          byKey.set(k, gp);
          groups.push(gp);
        }
        gp.controls.push(el);
        continue;
      }
      const radioKey = U.isRadio(el) && el.name ? `r:${el.form ? idOf(el.form) : 0}:${el.name}` : null;
      if (radioKey && byKey.has(radioKey)) {
        byKey.get(radioKey).controls.push(el);
        continue;
      }
      let cands = U.labelList(el);
      // 라벨이 멀리 떨어진 화면(리크루터 v1: 항목 제목 p가 칸보다 6단계 위)은 어댑터가 알려 줌
      if (!cands.length && adapter.labelFallback) cands = adapter.labelFallback(el) || [];
      const prim = cands[0] || { el: null, text: '' };
      const sub = U.subLabel(el);
      const section = sectionOf(el);
      const pText = prim.text;
      const sText = (sub.el && cands.some((c) => c.el === sub.el)) || U.norm(sub.text) === U.norm(pText) ? '' : sub.text;

      // 구체적인 것부터: "성명 영문" → "성명" → (설명 문구 너머의 라벨) → "영문"
      const texts = [];
      for (const c of cands) {
        if (sText) texts.push(`${c.text} ${sText}`);
        texts.push(c.text);
      }
      if (sText) texts.push(sText);
      if (!texts.length) {
        const ph = el.getAttribute('placeholder') || el.getAttribute('title') || '';
        if (ph) texts.push(ph);
      }
      let phLabel = '';
      // 사이트가 칸 이름으로 항목을 알려 주는 경우 (리크루터: career[1].entranceDate → 경력 2번째 시작일)
      const mapped = adapter.mapControl ? adapter.mapControl(el) : null;
      let match = mapped || D.match(texts, section.key, adapter.rules);
      // 같은 라벨 아래 칸이 여럿일 때 placeholder가 더 구체적이면 그걸로 (예: '긴급연락처' [번호] [지원자와의 관계])
      const ph = U.clean(el.getAttribute('placeholder') || '');
      if (match && !mapped && match.kind !== 'address' && ph && !/^예\)|입력|선택|검색|키워드|\d/.test(ph)) { // 주소는 우편번호·주소·상세를 한 묶음으로 채움
        const pm = D.match([ph], section.key, adapter.rules);
        if (pm && (pm.key || `${pm.list}.${pm.col}`) !== (match.key || `${match.list}.${match.col}`)) { match = pm; phLabel = ph; }
      }
      if (!match && !pText && !sText) match = D.matchAttr(el);
      if (mapped) { match = mapped; phLabel = String(AA.keyLabel(mapped) || '').split(' · ').pop(); } // 표시 라벨도 항목 이름으로
      // 해당/비해당 라디오: 질문 글이 길고 주제는 바로 위 짧은 소제목에 있는 경우 (예: 소제목 '장애인' + 긴 법령 질문)
      let headingLabel = '';
      if (!match && U.isRadio(el) && section.nearText && section.nearText.length <= 20) {
        const m2 = D.match([section.nearText], section.key, adapter.rules);
        if (m2 && m2.kind === 'bool') { match = m2; headingLabel = section.nearText; }
      }
      // 해당/비해당 선택칸의 질문이 길어 라벨로 안 잡힌 경우 (예: '장애인(장애인 고용촉진 … 시행령에 따른 …) 및 상이등급 해당자')
      if (!match && (U.isRadio(el) || el.tagName === 'SELECT' || U.isCombo(el))) {
        const q = U.questionBlocks(el.closest('[role="radiogroup"]') || el).slice(-1)[0] || '';
        if (q && q.length <= 120) {
          // 해당/비대상 항목만 (예: '장애인 … 상이등급'에서 '장애 등급' 대신 '장애인 해당 여부')
          const nq = U.norm(q);
          const r3 = (adapter.rules || []).concat(D.single).find((r) => r.kind === 'bool' && (!r.in || r.in.includes(section.key)) && r.label.test(nq));
          if (r3) match = { key: r3.key, kind: r3.kind };
        }
      }

      const anchor = prim.el || sub.el || el.parentElement;
      // 칸 이름에 번호가 있으면(리크루터 career[1]…) 번호도 묶음 기준에 — 같은 먼 라벨을 공유해도 블록별로 따로
      const mk = match ? (match.list ? `${match.list}.${match.col}${match.fixedIndex ? `#${match.index}` : ''}` : match.key) : 'none';
      // 체크박스·textarea는 같은 라벨 아래 있어도 각각 따로 (자소서 문항 여러 개가 한 묶음이 되지 않게)
      // 어댑터가 묶음 이름을 준 칸(연세대 년·월 셀렉트, 휴대전화 가운데·끝)은 라벨이 달라도 한 묶음
      const gk = mapped && mapped.group ? `mg:${mapped.group}` : radioKey || (U.isCheckbox(el) ? `c:${++seq}` : el.tagName === 'TEXTAREA' ? `t:${++seq}` : `a:${idOf(anchor)}:${mk}`);
      let gp = byKey.get(gk);
      if (!gp) {
        // 표시용 라벨: 사전과 맞은 글자 우선, 없으면 가장 가까운 글자
        const best = texts.find((t) => D.match([t], section.key, adapter.rules)) || texts[0] || '';
        let shown = U.clean(String(best).replace(/[*※]|[\[(]\s*(필수|선택)\s*[\])]/g, ''));
        // 칸 바로 위 글(긴 질문형 라벨 포함) — 필수(*) 표시 확인 + 라벨이 없을 때 표시용
        const qb = U.questionBlocks(el.closest('[role="radiogroup"]') || el);
        const raw = `${texts.join(' ')} ${qb.join(' ')}`;
        if (!shown) {
          const q = qb.slice(-1)[0] || '';
          shown = U.clean(q.replace(/[*※]/g, '')).slice(0, 60);
        }
        gp = { label: headingLabel || phLabel || shown || el.name || el.id || '(라벨 없음)', texts, section, match, controls: [], requiredHint: /\*|\(필수\)|필수\s*입력/.test(raw) };
        byKey.set(gk, gp);
        groups.push(gp);
      }
      gp.controls.push(el);
    }

    // 반복 블록(표가 아닌 형태): 바로 위 소제목 영역별로 등장 순서대로 항목 번호 부여
    // 예) 학력사항>대학교 영역과 NCS>대학교 영역은 각각 0번부터
    const occ = {};
    const out = [];
    const essays = [];
    for (const gp of groups) {
      const only = gp.controls.length === 1 ? gp.controls[0] : null;
      if (only && only.tagName === 'TEXTAREA' && (!gp.match || gp.section.key === 'essays')) {
        essays.push(essayInfo(only, gp.section, adapter));
        continue;
      }
      gp.region = { id: gp.section.near ? idOf(gp.section.near) : 0, el: gp.section.near, text: gp.section.nearText || '' };
      gp.required = gp.requiredHint || gp.controls.some((c) => c.required || c.getAttribute('aria-required') === 'true');
      if (gp.match && gp.match.list && gp.match.fixedIndex) {
        gp.match = Object.assign({}, gp.match, { region: gp.match.region || gp.region.text }); // 번호(와 학력 영역)를 칸 이름에서 받음
      } else if (gp.match && gp.match.list) {
        const k = `${gp.match.list}.${gp.match.col}@${gp.region.id}`;
        occ[k] = occ[k] === undefined ? 0 : occ[k] + 1;
        gp.match = Object.assign({}, gp.match, { index: occ[k], region: gp.region.text });
      }
      // 동의·확인 항목 (지원자격 충족, 가이드 확인, 경력사항 확인 등)
      if (!gp.match) {
        const optText = gp.controls.map((c) => (U.isChoice(c) ? U.optionText(c) : c.tagName === 'SELECT' ? Array.from(c.options).map((o) => o.text).join(' ') : '')).join(' ');
        gp.consent = !!gp.forcedConsent || /^확인/.test(U.norm(gp.label)) || D.CONSENT.test(`${gp.texts.join(' ')} ${optText}`);
      }
      out.push(gp);
    }
    return { groups: out, essays };
  }

  /** 영역(소제목)별 반복 블록 현황: 몇 개 있는지 + '추가' 버튼 */
  function blockRegions(s) {
    const regions = new Map();
    const touch = (el, list, text) => {
      if (!regions.has(el)) regions.set(el, { el, list, text, count: 0, addButton: null });
      return regions.get(el);
    };
    // 이미 있는 블록 수 = 영역 안에서 같은 컬럼이 나온 최대 횟수
    for (const gp of s.groups) {
      if (!gp.match || !gp.match.list || !gp.region.el) continue;
      const r = touch(gp.region.el, gp.match.list, gp.region.text);
      if (r.list === gp.match.list) r.count = Math.max(r.count, gp.match.index + 1);
    }
    // 블록이 0개인 영역도 소제목 자체가 목록 섹션이면 포함
    for (const h of s.heads) {
      if (D.LIST_KEYS.includes(h.key) && !regions.has(h.el)) touch(h.el, h.key, h.text);
    }
    // 각 영역의 마지막 '추가' 버튼
    for (const b of s.doc.querySelectorAll('button,a,input[type=button],[role=button]')) {
      if (!U.isVisible(b) || b.disabled || b.closest('[role="dialog"],header,nav,footer')) continue;
      const t = buttonText(b);
      if (!t || !ADD_RE.test(t) || ADD_BAD.test(t)) continue;
      const sec = s.sectionOf(b);
      if (sec.near && regions.has(sec.near) && sec.nearKey === regions.get(sec.near).list) regions.get(sec.near).addButton = b;
    }
    // 표(grid)로 처리되는 영역은 제외 (표의 행 추가는 filler의 표 처리에서)
    const gridNear = new Set(s.grids.map((g) => g.section.near).filter(Boolean));
    return Array.from(regions.values()).filter((r) => !gridNear.has(r.el));
  }

  // ───────────────────────── 진입점 ─────────────────────────
  function scan(doc) {
    const adapter = AA.detectAdapter(doc);
    const ok = makeOk(adapter);
    // 칸 옆 작은 라벨(인크루트 span.inline-text-tit '발급기관')까지 소제목으로 보면 섹션이 잘게 쪼개짐 → 어댑터가 뺄 수 있음
    const heads = U.collectHeadings(doc, D.sectionKey).filter((h) => !(adapter.ignoreHeading && adapter.ignoreHeading(h.el)));
    const sectionOf = (el) => U.sectionOf(el, heads, D.sectionKey, { ignoreCaption: !!adapter.ignoreCaption });

    const all = Array.from(doc.querySelectorAll(U.CONTROL_SEL)).filter(ok);
    const used = new Set();
    const grids = [];
    for (const table of doc.querySelectorAll('table')) {
      // 칸 이름으로 항목을 다 알 수 있는 표(연세대 edu_UNIV1_school …)는 표 분석 대신 mapControl로
      if (adapter.skipGrid && adapter.skipGrid(table)) continue;
      const gr = analyzeTable(table, sectionOf, ok);
      if (!gr) continue;
      grids.push(gr);
      for (const r of gr.rows) for (const c of r.cells) for (const el of c.controls) used.add(el);
    }
    const { groups, essays } = buildGroups(all.filter((el) => !used.has(el)), sectionOf, adapter);
    const widgets = collectWidgets(doc, sectionOf);
    return { doc, adapter, ok, sectionOf, heads, grids, groups, essays, widgets, total: all.length };
  }

  // ───────────────────── 구조 내보내기용 부가 정보 ─────────────────────
  // SPA 사이트의 커스텀 드롭다운·라디오(div로 만든 것)는 일반 입력칸 목록에 안 잡히므로 따로 기록
  const WIDGET_SEL = [
    '[role="combobox"]', '[role="listbox"]', '[role="radiogroup"]', '[role="radio"]', '[role="checkbox"]',
    '[role="switch"]', '[role="textbox"]', '[role="spinbutton"]', '[aria-haspopup]', '[contenteditable="true"]',
  ].join(',');

  const classOf = (el) => String(el.getAttribute('class') || '').trim().slice(0, 100);

  function collectWidgets(doc, sectionOf) {
    const out = [];
    for (const el of doc.querySelectorAll(WIDGET_SEL)) {
      if (U.isControl(el) || U.isButtonish(el) || el.closest('header,nav,footer')) continue;
      if (!U.isVisible(el)) continue;
      out.push({
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role') || '',
        id: el.id || '',
        class: classOf(el),
        ariaLabel: el.getAttribute('aria-label') || '',
        label: U.primaryLabel(el).text,
        section: sectionOf(el).text,
        nativeInside: U.containsControl(el),
      });
      if (out.length >= 80) break;
    }
    return out;
  }

  /** 섹션 안의 버튼(추가/검색/다음 단계 등) — 사이트 고유 위젯 파악용. 버튼 글자만 기록 */
  function collectButtons(doc, sectionOf) {
    const out = [];
    const sel = 'button,input[type=button],input[type=submit],a[role=button],a[onclick],a[href^="javascript"],[role=button]';
    for (const b of doc.querySelectorAll(sel)) {
      if (!U.isVisible(b) || b.closest('header,nav,footer')) continue;
      const text = buttonText(b);
      if (!text || text.length > 30) continue;
      out.push({ text, tag: b.tagName.toLowerCase(), type: b.getAttribute('type') || '', class: classOf(b), section: sectionOf(b).text });
      if (out.length >= 150) break;
    }
    return out;
  }

  function frameInfo(doc) {
    const W = doc.defaultView;
    let top = true;
    try { top = W === W.top; } catch (e) { top = false; }
    return { url: `${W.location.origin}${W.location.pathname}`, top };
  }

  /** 개인 값은 빼고 구조만 기술 (내보내기·디버깅용) */
  function describe(el) {
    const d = { tag: el.tagName.toLowerCase(), type: U.type(el), name: el.name || '', id: el.id || '' };
    if (el.maxLength > 0 && el.maxLength < 100000) d.maxlength = el.maxLength;
    if (el.getAttribute('placeholder')) d.placeholder = el.getAttribute('placeholder');
    if (el.tagName === 'SELECT') d.options = Array.from(el.options).slice(0, 40).map((o) => U.clean(o.text));
    if (U.isCombo(el)) { d.combo = true; d.value = U.comboValue(el) ? '(선택됨)' : ''; if (el.getAttribute('formcontrolname')) d.formcontrolname = el.getAttribute('formcontrolname'); }
    if (U.isChoice(el)) d.optionLabel = U.optionText(el);
    if (el.readOnly) d.readonly = true;
    if (el.disabled) d.disabled = true;
    return d;
  }

  const keyStr = (m) => (!m ? null : m.list ? `${m.list}[${m.index || 0}].${m.col}` : m.key);
  const listTitle = (lk) => {
    const sec = AA.schema.find((s) => s.key === lk);
    return sec ? sec.title.replace(/\s*\(.*\)$/, '') : lk;
  };

  function summarize(s) {
    return {
      frame: frameInfo(s.doc),
      platform: s.adapter.name,
      total: s.total,
      headings: s.heads
        .filter((hd, i, arr) => i === 0 || arr[i - 1].text !== hd.text) // 감싸는 div와 h3가 같은 글자면 하나만
        .map((hd) => ({ text: hd.text, key: hd.key, tag: hd.el.tagName.toLowerCase(), class: classOf(hd.el) })),
      buttons: collectButtons(s.doc, s.sectionOf),
      widgets: s.widgets,
      groups: s.groups.map((gp) => ({
        label: gp.label,
        section: gp.section.text,
        sectionKey: gp.section.key,
        key: keyStr(gp.match),
        region: gp.region ? gp.region.text : '',
        target: AA.keyLabel(gp.match),
        kind: gp.match ? gp.match.kind : null,
        consent: !!gp.consent,
        picker: !!(s.adapter.picker && gp.controls.some((c) => s.adapter.picker(c))),
        controls: gp.controls.map(describe),
      })),
      blocks: blockRegions(s).map((r) => ({ list: r.list, heading: r.text, count: r.count, addButton: !!r.addButton })),
      grids: s.grids.map((gr) => ({
        list: gr.list,
        target: listTitle(gr.list),
        section: gr.section.text,
        headers: gr.headers,
        columns: gr.mapping.map((m) => (m ? m.col : null)),
        rows: gr.rows.length,
        addButton: !!gr.addButton,
        cells: gr.rows[0].cells.map((c) => ({ header: gr.headers[c.col] || '', col: c.match ? c.match.col : null, controls: c.controls.map(describe) })),
      })),
      essays: s.essays.map((e) => ({ question: e.question, limit: e.limit, unit: e.unit, section: e.section.text, controls: [describe(e.el)] })),
    };
  }

  /** 분석 결과를 페이지에 표시: 초록 점선=인식, 주황 점선=모름, 파랑 점선=자소서 */
  function mark(s) {
    for (const gp of s.groups) gp.controls.forEach((c) => U.mark(c, gp.match ? 'matched' : 'attention'));
    for (const gr of s.grids) {
      for (const r of gr.rows) for (const c of r.cells) c.controls.forEach((el) => U.mark(el, c.match ? 'matched' : 'attention'));
    }
    for (const e of s.essays) U.mark(e.el, 'essay');
  }

  AA.scanner = {
    scan, summarize, mark, describe, frameInfo, keyStr, listTitle, blockRegions, ADD_RE, ADD_BAD,
    analyzeTable: (table, s) => analyzeTable(table, s.sectionOf, s.ok),
  };
})(typeof window !== 'undefined' ? window : globalThis);
