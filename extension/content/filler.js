/**
 * 채우기 엔진: scanner 결과 + 프로필 → 각 칸에 값 입력.
 *
 * 원칙
 *  - 제출/저장 버튼은 절대 누르지 않는다. (누르는 버튼은 표의 '추가' 버튼뿐)
 *  - 기본값은 "빈 칸만 채우기". overwrite 옵션일 때만 기존 값을 덮어쓴다.
 *  - 비밀번호 칸은 스캐너 단계에서 제외된다.
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  if (AA.filler) return;
  const U = AA.util;
  const D = AA.dict;

  // ───────────────────────── 값 도우미 ─────────────────────────
  const isBlank = (v) =>
    v == null ||
    (typeof v === 'string' && v.trim() === '') ||
    (typeof v === 'object' && Object.values(v).every(isBlank));

  const truthy = (v) => {
    if (v === true) return true;
    const n = U.norm(v);
    return D.POS.test(n) && !D.NEG.test(n);
  };

  const itemsOf = (profile, list) => (profile[list] || []).filter((it) => it && !isBlank(it));

  /** 영역 소제목이 "고등학교/대학교/대학원"이면 그 학력만 */
  const LEVEL_REGION = /^(고등학교|대학교|대학원|전문대학)(\(.*\))?$/;
  /** 학력 항목에 '지원서에 넣기: 안 넣음'을 고른 것 (예: 대학 학력이 있어 고등학교는 빼고 싶을 때) */
  const isOmitted = (it) => !!(it && it.omit && /안\s*넣/.test(it.omit));

  function itemsFor(profile, list, regionText) {
    const items = itemsOf(profile, list);
    if (list === 'education' && regionText && LEVEL_REGION.test(U.norm(regionText))) {
      return items.filter((it) => !isOmitted(it) && levelMatches(regionText, it.level));
    }
    return list === 'education' ? items.filter((it) => !isOmitted(it)) : items;
  }
  /** 프로필 항목 중 스키마에 있는 것만 배움·바꿈 대상 (사이트 전용 보조 값 profile.yonsei 등은 제외) */
  const inSchema = (m) => !!(m && (m.list ? true : AA.schema && AA.schema.some((s) => s.key === String(m.key || '').split('.')[0])));

  /** 블라인드 채용: "가나대학교" → "OO대학교" */
  function blindSchool(name) {
    const s = String(name || '').trim();
    const m = s.match(/(대학교|대학원|대학|고등학교|중학교|학교)(\s*\(.*\))?$/);
    return m ? `OO${m[1]}` : s;
  }

  function colValue(item, m, opts) {
    if (m.kind === 'period') return { start: item.startDate, end: item.endDate };
    if (m.kind === 'gpa') return { gpa: item.gpa, max: item.gpaMax };
    if (m.list === 'education' && m.col === 'school' && opts && opts.blindSchool) return blindSchool(item.school);
    // 프로필에 따로 없는 값은 다른 칸에서 정함
    if (m.list === 'education' && m.col === 'majorType') return item.majorType || (item.major ? '전공' : '해당없음');
    if (m.list === 'careers' && m.col === 'employed') return item.employed || (item.endDate ? '퇴사' : '재직');
    if (m.list === 'awards' && m.col === 'category') return item.category || '수상';
    if (m.list === 'courses' && m.col === 'level') return item.level || '대학교';
    if (m.list === 'certificates' && m.col === 'bonus') {
      if (item.bonus) return item.bonus;
      if (!opts || !opts.bonusList) return undefined; // 가산점 대상 표를 못 찾음 → 직접
      const n = looseNorm(item.name);
      const alt = looseNorm(`${item.name || ''}${item.grade || ''}`);
      return opts.bonusList.some((b) => b === n || b === alt) ? '해당' : '미해당';
    }
    return item[m.col];
  }

  function valueFor(profile, m, opts) {
    if (m.list) {
      const item = itemsFor(profile, m.list, m.region)[m.index || 0];
      return item ? colValue(item, m, opts) : undefined;
    }
    const [sec, field] = m.key.split('.');
    const obj = profile[sec] || {};
    if (m.kind === 'period') return { start: obj.startDate, end: obj.endDate };
    if (m.kind === 'address') return { zipcode: obj.zipcode, address1: obj.address1, address2: obj.address2 };
    if (m.key === 'basic.birth' && !obj.birth && obj.birthMD) return `--${obj.birthMD}`; // 연도 모름 → 월일만
    return obj[field];
  }

  let CUR_ADAPTER = null; // 지금 채우는 페이지의 어댑터 (날짜 형식 등)

  function parseDate(v) {
    const s = String(v || '').trim();
    // 연도 없이 월-일만 ('03-15', '--03-15'): 생월일 칸용
    const md = s.match(/^-{0,2}(\d{1,2})[-./](\d{1,2})$/);
    if (md) return { y: '', m: md[1].padStart(2, '0'), d: md[2].padStart(2, '0') };
    const m = s.match(/^(\d{4})\D*(\d{1,2})?\D*(\d{1,2})?/);
    if (!m) return null;
    return { y: m[1], m: m[2] ? m[2].padStart(2, '0') : '', d: m[3] ? m[3].padStart(2, '0') : '' };
  }

  // ───────────────────────── 옵션 선택 ─────────────────────────
  function isPlaceholderOpt(o) {
    const t = U.clean(o.text);
    if (D.PLACEHOLDER_OPT.test(t)) return true;
    // 값이 빈 첫 옵션은 안내 문구 ("등록 여부", "[고용형태 선택]" 등)
    return o.value === '' && (o.index === 0 || !t || /선택/.test(t));
  }

  const optionList = (sel) =>
    Array.from(sel.options)
      .map((o, i) => ({ o, i, text: U.clean(o.text), value: o.value }))
      .filter((x) => !x.o.disabled && !isPlaceholderOpt(x.o));

  function pickBool(cands, yes) {
    const isNeg = (c) => D.NEG.test(U.norm(c.text)) || D.NEG.test(U.norm(c.value));
    const isPos = (c) => D.POS.test(U.norm(c.text)) || D.POS.test(U.norm(c.value));
    if (!yes) return cands.find(isNeg) || null;
    return cands.find((c) => !isNeg(c) && isPos(c)) || null;
  }

  /** 후보(옵션/라디오) 중 값과 맞는 것: 정확 일치 → 숫자 일치 → 포함 관계 */
  function pickByText(cands, wanted, kind) {
    if (isBlank(wanted)) return null;
    if (kind === 'bool') return pickBool(cands, truthy(wanted));
    const vars = D.variantsOf(wanted);
    for (const v of vars) {
      const hit = cands.find((c) => U.norm(c.text) === v || U.norm(c.value) === v);
      if (hit) return hit;
    }
    const raw = String(wanted).trim();
    if (/^\d+(\.\d+)?$/.test(raw)) {
      const num = parseFloat(raw);
      const hit = cands.find((c) => parseFloat(c.text) === num || parseFloat(c.value) === num);
      if (hit) return hit;
    }
    for (const v of vars) {
      if (v.length < 2) continue;
      const hit = cands.find((c) => {
        const t = U.norm(c.text);
        return t.length >= 2 && (t.includes(v) || v.includes(t));
      });
      if (hit) return hit;
    }
    return null;
  }

  /** 라디오/셀렉트가 이미 원하는 값으로 골라져 있으면 true (다시 고르지 않음) */
  function alreadySame(controls, kind, value) {
    if (typeof value === 'object' || isBlank(value)) return false;
    const radios = controls.filter(U.isRadio);
    if (radios.length && radios.length === controls.length) {
      const hit = pickByText(radios.map((el) => ({ el, text: U.optionText(el), value: el.value })), value, kind);
      return !!(hit && hit.el.checked);
    }
    if (controls.length === 1 && U.isCombo(controls[0])) {
      const cur = U.norm(U.comboValue(controls[0]));
      if (!cur) return false;
      if (kind === 'bool') return truthy(value) ? D.POS.test(cur) && !D.NEG.test(cur) : D.NEG.test(cur);
      return D.variantsOf(value).includes(cur);
    }
    if (controls.length === 1 && controls[0].tagName === 'SELECT' && (kind === 'choice' || kind === 'bool')) {
      const sel = controls[0];
      const hit = pickByText(optionList(sel), value, kind);
      return !!(hit && hit.i === sel.selectedIndex);
    }
    return false;
  }

  function selectOption(sel, value, kind) {
    const hit = pickByText(optionList(sel), value, kind);
    if (!hit) return null;
    U.setSelectIndex(sel, hit.i);
    return hit.text;
  }

  function selectNumber(sel, v) {
    const num = parseInt(v, 10);
    const cands = optionList(sel);
    const hit =
      cands.find((c) => c.value === v || c.text === v) ||
      cands.find((c) => parseInt(U.digits(c.value), 10) === num) ||
      cands.find((c) => parseInt(U.digits(c.text), 10) === num);
    if (!hit) return null;
    U.setSelectIndex(sel, hit.i);
    return hit.text;
  }

  // ───────────────────────── 기본 입력 ─────────────────────────
  const ok = (shown, note) => ({ status: 'filled', value: shown == null ? '' : String(shown), note: note || '' });
  const fail = (status, note) => ({ status, note: note || '' });

  function putText(el, v, ctx) {
    let s = String(v);
    if (U.type(el) === 'number') {
      s = s.replace(/[^\d.\-]/g, '');
      if (/^0\d+$/.test(s)) s = String(parseInt(s, 10)); // 월/일 숫자칸: 09 → 9
    } else if (/^\d+(\.\d+)?$/.test(s)) {
      // placeholder가 "예) 20시간, 40시간"처럼 단위를 붙이라고 하면 단위 추가
      const u = (el.getAttribute('placeholder') || '').match(/\d\s*(시간|학점|개월|주|회)(?![가-힣])/);
      if (u) s += u[1];
    }
    let note = '';
    if (el.maxLength > 0 && s.length > el.maxLength) {
      s = s.slice(0, el.maxLength);
      note = `최대 ${el.maxLength}자라 잘림`;
    }
    U.setText(el, s);
    ctx.mark(el);
    return note;
  }

  async function putAny(el, v, kind, ctx) {
    if (el.tagName === 'SELECT') {
      const r = selectOption(el, v, kind);
      if (!r) return false;
      ctx.mark(el);
      await U.sleep(30);
      return true;
    }
    putText(el, v, ctx);
    return true;
  }

  // ───────────────────────── 종류별 채우기 ─────────────────────────
  async function fillChoice(controls, value, kind, ctx) {
    const combo = controls.find(U.isCombo);
    if (combo) return await fillCombo(combo, value, kind, ctx);
    const radios = controls.filter(U.isRadio);
    if (radios.length) {
      const hit = pickByText(radios.map((el) => ({ el, text: U.optionText(el), value: el.value })), value, kind);
      if (!hit) return fail('nomatch', `선택지에 '${value}'에 맞는 항목 없음`);
      U.setChecked(hit.el, true);
      ctx.mark(hit.el);
      await U.sleep(20);
      return ok(hit.text);
    }
    const boxes = controls.filter(U.isCheckbox);
    if (boxes.length && boxes.length === controls.length) {
      if (boxes.length === 1) {
        const yes = kind === 'bool' ? truthy(value) : true;
        U.setChecked(boxes[0], yes);
        ctx.mark(boxes[0]);
        return ok(yes ? '체크' : '체크 안 함');
      }
      const hit = pickByText(boxes.map((el) => ({ el, text: U.optionText(el), value: el.value })), value, kind);
      if (!hit) return fail('nomatch', `선택지에 '${value}' 없음`);
      U.setChecked(hit.el, true);
      ctx.mark(hit.el);
      return ok(hit.text);
    }
    const sel = controls.find((el) => el.tagName === 'SELECT');
    const txt = controls.find(U.isTextLike);
    if (sel) {
      const r = selectOption(sel, value, kind);
      if (r) {
        ctx.mark(sel);
        await U.sleep(30);
        return ok(r);
      }
      if (!txt) return fail('nomatch', `선택지에 '${value}' 없음`);
      const direct = optionList(sel).find((c) => /직접|기타/.test(c.text));
      if (direct) {
        U.setSelectIndex(sel, direct.i);
        ctx.mark(sel);
        await U.sleep(30);
      }
    }
    if (txt) {
      const shown = kind === 'bool' ? (truthy(value) ? '해당' : '해당없음') : value;
      const note = putText(txt, shown, ctx);
      return ok(shown, note);
    }
    return fail('unsupported', '지원하지 않는 입력 형태');
  }

  function dateText(el, p, label) {
    const t = U.type(el);
    // 사이트가 날짜 형식을 알려 주는 경우 (어댑터: { sep, day })
    const af = CUR_ADAPTER && CUR_ADAPTER.dateFormat ? CUR_ADAPTER.dateFormat(el) : null;
    if (af && p.y) return !af.day || !p.d ? [p.y, p.m].filter(Boolean).join(af.sep) : [p.y, p.m, p.d].join(af.sep);
    // '출생월일'·'생월일'처럼 월·일만 받는 칸 (예: AI-Recruit 출생월일 '03-15')
    const nl = U.norm(label);
    if (t !== 'date' && t !== 'month' && /월일$/.test(nl) && !/년/.test(nl)) return p.m && p.d ? `${p.m}-${p.d}` : '';
    if (!p.y) return ''; // 연도가 필요한 칸인데 프로필에 월일만 있음
    if (t === 'date') return p.m ? `${p.y}-${p.m}-${p.d || '01'}` : '';
    if (t === 'month') return p.m ? `${p.y}-${p.m}` : '';
    const hint = `${el.getAttribute('placeholder') || ''} ${el.getAttribute('title') || ''}`;
    const ml = el.maxLength > 0 && el.maxLength < 50 ? el.maxLength : 0;
    let sep = null, day = null;
    const pm = hint.match(/(y{2,4}|\d{4})\s*([.\-\/년]?)\s*(m{1,2}|\d{1,2})(?:\s*[.\-\/월]?\s*(d{1,2}|\d{1,2}))?/i);
    if (pm) {
      sep = pm[2] === '년' ? '.' : pm[2];
      day = !!pm[4];
    }
    if (ml === 4) return p.y;
    if (ml === 6) { sep = ''; day = false; }
    else if (ml === 8) { sep = ''; day = true; }
    else if (ml === 7) { sep = sep || '.'; day = false; }
    else if (ml === 10) { sep = sep || '-'; day = true; }
    if (sep === null) sep = '-';
    if (day === null) day = !/(년월|연월)$/.test(U.norm(label));
    if (!p.m) return p.y;
    if (!day || !p.d) return [p.y, p.m].join(sep);
    return [p.y, p.m, p.d].join(sep);
  }

  /** 분리된 날짜칸(년/월/일)의 역할 추정 */
  function dateRoles(cs) {
    const order = ['y', 'm', 'd'];
    const guess = cs.map((el) => {
      if (el.tagName === 'SELECT') {
        const nums = optionList(el)
          .map((c) => parseInt(U.digits(c.value) || U.digits(c.text), 10))
          .filter((n) => !isNaN(n));
        if (!nums.length) return null;
        const max = Math.max(...nums);
        if (max >= 1900) return 'y';
        if (max <= 12) return 'm';
        if (max <= 31) return 'd';
        return null;
      }
      const own = U.ownLabelEl(el);
      const hint = `${el.getAttribute('placeholder') || ''} ${el.getAttribute('title') || ''} ${U.inlineAfter(el)} ${own ? U.textOf(own) : ''} ${el.getAttribute('aria-label') || ''}`;
      if (el.maxLength === 4 || /yyyy|년|year/i.test(hint)) return 'y';
      if (/mm|월|month/i.test(hint)) return 'm';
      if (/dd|일|day/i.test(hint)) return 'd';
      return null;
    });
    let k = 0;
    return guess.map((r) => {
      if (r) { k = order.indexOf(r) + 1; return r; }
      return order[k++] || null;
    });
  }

  async function fillDate(controls, value, ctx) {
    const p = parseDate(value);
    if (!p) return fail('nomatch', `날짜 형식 인식 실패: ${value}`);
    const cs = controls.filter((el) => !U.isChoice(el));
    if (!cs.length) return fail('unsupported');
    if (cs.length === 1) {
      const el = cs[0];
      if (el.tagName === 'SELECT') {
        if (!p.y) return fail('novalue', '프로필에 연도가 없음 (월일만 있음)');
        if (!selectNumber(el, p.y)) return fail('nomatch', `연도 ${p.y} 선택지 없음`);
        ctx.mark(el);
        return ok(p.y);
      }
      const s = dateText(el, p, ctx.label);
      if (!s) return p.y ? fail('nomatch', '날짜 형식 불일치') : fail('novalue', '프로필에 연도가 없음 (월일만 있음) — 생년월일 입력 필요');
      return ok(s, putText(el, s, ctx));
    }
    const roles = dateRoles(cs);
    // 연·월·일을 다 받는 칸인데 프로필에 월일만 있으면 반쪽만 넣지 않음
    if (!p.y && roles.includes('y')) return fail('novalue', '프로필에 연도가 없음 (월일만 있음) — 생년월일 입력 필요');
    let any = false;
    for (let i = 0; i < cs.length; i++) {
      const el = cs[i];
      const v = roles[i] === 'y' ? p.y : roles[i] === 'm' ? p.m : roles[i] === 'd' ? p.d : '';
      if (!v) continue;
      if (el.tagName === 'SELECT') {
        if (selectNumber(el, v)) { ctx.mark(el); any = true; await U.sleep(20); }
      } else {
        putText(el, v, ctx);
        any = true;
      }
    }
    return any ? ok([p.y, p.m, p.d].filter(Boolean).join('-')) : fail('nomatch', '날짜 칸 선택지 불일치');
  }

  async function fillPeriod(controls, value, ctx) {
    const { start, end } = value || {};
    const cs = controls.filter((el) => !U.isChoice(el));
    if (cs.length === 1) {
      const a = parseDate(start), b = parseDate(end);
      if (!a) return fail('novalue');
      const f = (p) => (p.m ? `${p.y}.${p.m}` : p.y);
      const s = b ? `${f(a)} ~ ${f(b)}` : f(a);
      return ok(s, putText(cs[0], s, ctx));
    }
    const half = Math.floor(cs.length / 2);
    const r1 = start ? await fillDate(cs.slice(0, half), start, ctx) : fail('novalue');
    const r2 = end ? await fillDate(cs.slice(half), end, ctx) : fail('novalue');
    if (r1.status === 'filled' || r2.status === 'filled') return ok(`${start || '?'} ~ ${end || '?'}`, r1.note || r2.note);
    return r1;
  }

  function splitPhone(v) {
    const d = U.digits(v);
    if (d.startsWith('02')) return ['02', d.slice(2, -4), d.slice(-4)];
    if (d.length >= 10) return [d.slice(0, 3), d.slice(3, -4), d.slice(-4)];
    if (d.length >= 7) return [d.slice(0, -4), d.slice(-4)];
    return [d];
  }

  async function fillPhone(controls, value, ctx) {
    const parts = splitPhone(value);
    const cs = controls.filter((el) => !U.isChoice(el));
    if (!cs.length) return fail('unsupported');
    if (cs.length === 1) {
      const el = cs[0];
      const hint = `${el.getAttribute('placeholder') || ''} ${el.getAttribute('title') || ''}`;
      const digitsOnly =
        (ctx.adapter && ctx.adapter.phoneFormat === 'digits') ||
        (el.maxLength > 0 && el.maxLength <= 11) ||
        /숫자만|없이|제외/.test(hint) ||
        (/\d{9,}/.test(hint) && !/-/.test(hint));
      const s = digitsOnly ? parts.join('') : parts.join('-');
      return ok(s, putText(el, s, ctx));
    }
    let vals = cs.length === 2 ? [parts[0], parts.slice(1).join('')] : parts;
    // 앞자리가 글자로 고정된 칸 ("010 - [    ] - [    ]"): 가운데·끝 두 칸만
    if (cs.length === 2 && parts.length === 3 && cs.every((el) => el.tagName !== 'SELECT' && el.maxLength > 0 && el.maxLength <= 4)) {
      const box = cs[0].parentElement;
      const t = box ? String(box.textContent || '').replace(/[\s\-–~]/g, '') : '';
      const fixed = /^0\d{1,2}$/.test(t) ? t : null;
      if (fixed && fixed !== parts[0]) return fail('nomatch', `앞자리가 ${fixed}로 고정된 칸 (프로필 ${parts[0]}) — 직접 입력`);
      if (fixed) vals = [parts[1], parts[2]];
    }
    for (let i = 0; i < cs.length && i < vals.length; i++) {
      const el = cs[i];
      if (!vals[i]) continue;
      if (el.tagName === 'SELECT') {
        if (!selectNumber(el, vals[i])) return fail('nomatch', `국번 ${vals[i]} 선택지 없음`);
        ctx.mark(el);
        await U.sleep(20);
      } else putText(el, vals[i], ctx);
    }
    return ok(parts.join('-'));
  }

  async function fillEmail(controls, value, ctx) {
    const s = String(value).trim();
    const at = s.indexOf('@');
    const local = at >= 0 ? s.slice(0, at) : s;
    const domain = at >= 0 ? s.slice(at + 1) : '';
    const texts = controls.filter(U.isTextLike);
    const sel = controls.find((el) => el.tagName === 'SELECT');
    if (texts.length === 1 && !sel) return ok(s, putText(texts[0], s, ctx));

    let domainPicked = false;
    if (sel) {
      const cands = optionList(sel);
      const hit = cands.find((c) => U.norm(c.text) === U.norm(domain) || U.norm(c.value) === U.norm(domain));
      if (hit) {
        U.setSelectIndex(sel, hit.i);
        domainPicked = true;
      } else {
        const direct = cands.find((c) => /직접/.test(c.text));
        if (direct) U.setSelectIndex(sel, direct.i);
      }
      ctx.mark(sel);
      await U.sleep(30); // '직접입력' 선택 시 도메인 칸이 활성화될 시간
    }
    if (texts[0]) putText(texts[0], local, ctx);
    if (texts[1] && !texts[1].disabled) putText(texts[1], domain, ctx);
    else if (!domainPicked && texts.length < 2) return fail('nomatch', `도메인 ${domain} 선택지 없음`);
    return ok(s);
  }

  async function fillAddress(controls, value, ctx) {
    let v = value || {};
    const cs = controls.filter(U.isTextLike);
    if (!cs.length) return fail('unsupported');
    const role = (el) => {
      const h = `${el.name || ''} ${el.id || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('title') || ''} ${U.subLabel(el).text}`.toLowerCase();
      if (/zip|post|우편/.test(h)) return 'zip';
      if (/상세|detail|dtl|addr2|address2|나머지/.test(h)) return 'addr2';
      if (/기본|도로명|지번|addr1|address1/.test(h)) return 'addr1';
      return null;
    };
    let roles = cs.map(role);
    if (roles.every((r) => !r)) roles = cs.length >= 3 ? ['zip', 'addr1', 'addr2'] : cs.length === 2 ? ['addr1', 'addr2'] : ['addr1'];
    else roles = roles.map((r) => r || 'addr1');
    // 상세주소 칸이 따로 없으면 기본주소 뒤에 붙임 (예: 우편번호 + 주소 한 칸)
    if (!roles.includes('addr2') && v.address2) v = Object.assign({}, v, { address1: [v.address1, v.address2].filter(Boolean).join(' '), address2: '' });
    let readonly = false;
    let any = false;
    cs.forEach((el, i) => {
      const val = roles[i] === 'zip' ? v.zipcode : roles[i] === 'addr2' ? v.address2 : v.address1;
      if (!val) return;
      if (el.readOnly) readonly = true;
      putText(el, val, ctx);
      any = true;
    });
    if (!any) return fail('novalue');
    return ok([v.zipcode, v.address1, v.address2].filter(Boolean).join(' '), readonly ? '읽기전용 주소칸에 직접 입력함 — 저장이 안 되면 주소검색으로 다시 선택' : '');
  }

  async function fillSplitName(controls, value, ctx) {
    const cs = controls.filter(U.isTextLike);
    const s = String(value).trim();
    if (cs.length >= 2) {
      const [a, ...rest] = s.split(/\s+/);
      putText(cs[0], a, ctx);
      putText(cs[1], rest.join(' '), ctx);
      return ok(s, '영문 성/이름 칸 순서 확인 필요');
    }
    if (cs.length === 1) return ok(s, putText(cs[0], s, ctx));
    return fail('unsupported');
  }

  async function fillGpa(controls, value, ctx) {
    const cs = controls.filter((el) => !U.isChoice(el));
    if (!value || isBlank(value.gpa)) return fail('novalue');
    if (!(await putAny(cs[0], value.gpa, 'text', ctx))) return fail('nomatch');
    if (cs[1] && value.max) await putAny(cs[1], value.max, 'choice', ctx);
    return ok(value.max ? `${value.gpa} / ${value.max}` : value.gpa);
  }

  // ───────────────────────── 그룹 단위 실행 ─────────────────────────
  /** 사용자가 이미 넣은 값이 있는지 (사이트 기본값은 제외) */
  /**
   * 사용자가 넣은 값이 있는지. 페이지에 처음부터 선택돼 있던 값(defaultChecked/defaultSelected)은 보통 사이트 기본값이라 제외하지만,
   * 서버가 저장값을 HTML로 그려 주는 사이트(adapter.serverValues)는 그것도 사용자가 저장한 값으로 본다.
   */
  function hasUserValue(el, adapter) {
    const server = !!(adapter && adapter.serverValues);
    if (U.isCombo(el)) return U.comboValue(el) !== '';
    if (U.isChoice(el)) return el.checked && (server || !el.defaultChecked);
    if (el.tagName === 'SELECT') {
      const o = el.options[el.selectedIndex];
      return !!o && !isPlaceholderOpt(o) && (server ? o.value !== '' : el.selectedIndex > 0 && !o.defaultSelected);
    }
    return String(el.value || '').trim() !== '';
  }

  // ───────────────────────── 커스텀 드롭다운 / 자동완성 목록 ─────────────────────────
  // ARIA 표준: 칸(role=combobox) → 누르면 목록(role=listbox) 안에 선택지(role=option)가 페이지 위(오버레이)에 뜬다.
  // Angular Material(mat-select, mat-autocomplete), MUI Select 등 공통.
  function listboxFor(el) {
    const doc = el.ownerDocument;
    const id = el.getAttribute('aria-controls') || el.getAttribute('aria-owns');
    const byId = id && doc.getElementById(id);
    if (byId && byId.getAttribute('role') === 'listbox' && U.isVisible(byId)) return byId;
    return Array.from(doc.querySelectorAll('[role="listbox"]')).find((l) => U.isVisible(l) && !el.contains(l)) || null;
  }

  function optionsOf(lb) {
    return Array.from(lb.querySelectorAll('[role="option"]'))
      .filter((o) => o.getAttribute('aria-disabled') !== 'true' && U.isVisible(o))
      .map((o, i) => ({ el: o, i, text: U.textOf(o), value: o.getAttribute('data-value') || o.getAttribute('value') || U.textOf(o) }))
      .filter((c) => c.text && !D.PLACEHOLDER_OPT.test(c.text));
  }

  function pressKey(target, key, keyCode) {
    const W = target.ownerDocument.defaultView;
    for (const type of ['keydown', 'keyup']) target.dispatchEvent(new W.KeyboardEvent(type, { key, code: key, keyCode, which: keyCode, bubbles: true }));
  }

  async function closeListbox(el, lb) {
    const doc = el.ownerDocument;
    const backdrop = doc.querySelector('.cdk-overlay-backdrop-showing, .cdk-overlay-backdrop, .MuiBackdrop-root');
    if (backdrop && U.isVisible(backdrop)) backdrop.click();
    else { pressKey(el, 'Escape', 27); pressKey(doc.body, 'Escape', 27); }
    await waitFor(() => (!lb.isConnected || !U.isVisible(lb) ? true : null), 1500);
  }

  async function openCombo(el) {
    if (el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    const trigger = el.querySelector('.mat-mdc-select-trigger, .mat-select-trigger, [cdk-overlay-origin]') || el;
    trigger.click();
    let lb = await waitFor(() => listboxFor(el), 1500);
    if (!lb) { // MUI 등은 mousedown으로 열림
      const W = el.ownerDocument.defaultView;
      trigger.dispatchEvent(new W.MouseEvent('mousedown', { bubbles: true, button: 0 }));
      lb = await waitFor(() => listboxFor(el), 1500);
    }
    return lb;
  }

  async function fillCombo(el, value, kind, ctx) {
    const lb = await openCombo(el);
    if (!lb) return fail('unsupported', '드롭다운이 열리지 않음 — 직접 선택');
    await waitFor(() => (optionsOf(lb).length ? true : null), 1000);
    const cands = optionsOf(lb);
    const hit = kind === 'date' || kind === 'number' ? null : pickByText(cands, value, kind);
    if (!hit) {
      await closeListbox(el, lb);
      const shown = cands.slice(0, 6).map((c) => c.text).join(', ');
      return fail('nomatch', `선택지에 '${value}'에 맞는 항목 없음${shown ? ` (선택지: ${shown}${cands.length > 6 ? ' …' : ''})` : ''}`);
    }
    hit.el.click();
    const closed = await waitFor(() => (!lb.isConnected || !U.isVisible(lb) ? true : null), 1500);
    if (!closed) await closeListbox(el, lb);
    await U.sleep(30);
    ctx.mark(el);
    return ok(hit.text);
  }

  /**
   * 자동완성 입력칸(role=combobox + aria-autocomplete=list): 글자를 넣으면 (서버 검색 후) 목록이 뜸.
   * 목록에서 '고른' 값만 인정하는 사이트가 많음 — AI-Recruit은 칸을 벗어날 때 고른 값이 없으면 칸을 비운다.
   *  - 이미 같은 값이면 건드리지 않음 (다시 입력하면 '고르지 않은 값'이 되어 지워짐)
   *  - 값이 있는 칸은 덮어쓰지 않음 (목록에서 못 고르면 원래 값까지 사라지므로)
   *  - 검색어: 띄어쓰기 뺀 이름 → 원래 이름 → 등급·괄호 뺀 이름. 서버 검색을 최대 6초 기다림
   *  - 같은 이름(이름+등급 포함), 또는 괄호 표기만 다른 것(SQLD ↔ 'SQLD(SQL개발자)')이 하나뿐이면 고름
   *  - 끝내 못 고르면 입력한 글자를 지우고 '직접 선택'으로 표시
   */
  async function pickAutocomplete(el, value, ctx) {
    const want = looseNorm(value);
    if (!want) return fail('novalue');
    const wants = [want, ...((ctx.alts || []).map(looseNorm))].filter(Boolean);
    const cur = String(el.value || '').trim();
    if (cur && wants.includes(looseNorm(cur))) return { status: 'kept', note: '이미 같은 값' };
    if (cur) return { status: 'kept', note: `자동완성 칸은 덮어쓰지 않음 (지금 값 '${cur}' 유지 — 바꾸려면 직접 선택)` };

    const q = String(value).trim();
    const base = q.replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*\d+\s*(급|단계|레벨|level)\s*$/i, '').trim();
    const queries = [...new Set([q.replace(/\s+/g, ''), q, base])].filter((x) => x.length >= 1);
    const choose = (cands) => {
      const exact = cands.find((c) => wants.includes(looseNorm(c.text)));
      if (exact) return { hit: exact };
      const loose = cands.filter((c) => {
        const m = c.text.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
        return !!m && (wants.includes(looseNorm(m[1])) || wants.includes(looseNorm(m[2])));
      });
      return loose.length === 1 ? { hit: loose[0], loose: true } : {};
    };
    if (el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    const seen = [];
    for (const qq of queries) {
      U.typeText(el, '');
      await U.sleep(30);
      U.typeText(el, qq);
      // 서버 검색(지연 0.5초 + 응답)을 기다리며, 맞는 항목이 보이면 바로
      let found = null;
      await waitFor(() => {
        const lb = listboxFor(el);
        if (!lb) return null;
        const cands = optionsOf(lb);
        cands.forEach((c) => { if (!seen.includes(c.text)) seen.push(c.text); });
        const r = choose(cands);
        if (r.hit) { found = { lb, ...r }; return true; }
        return null;
      }, 6000, 150);
      if (found) {
        found.hit.el.click();
        await waitFor(() => (!found.lb.isConnected || !U.isVisible(found.lb) ? true : null), 1500);
        await U.sleep(50);
        ctx.mark(el);
        if (!wants.includes(looseNorm(el.value)) && !found.loose) return fail('nomatch', `목록에서 골랐지만 칸 값이 '${el.value}'로 보임 — 확인 필요`);
        return ok(el.value, found.loose ? `목록의 '${found.hit.text}' 선택 (표기가 달라 확인 필요)` : '자동완성 목록에서 선택');
      }
    }
    // 못 고름: 입력한 글자를 지우고 목록 닫기 (고르지 않은 글자는 어차피 사이트가 지움)
    const lb = listboxFor(el);
    if (lb) await closeListbox(el, lb);
    U.typeText(el, '');
    const near = seen.slice(0, 3).join(', ');
    return fail('nomatch', `자동완성 목록에서 '${q}'를 못 찾음${near ? ` (목록: ${near})` : ''} — 칸에 입력해 직접 선택`);
  }

  // ───────────────────────── 검색 팝업에서 고르기 ─────────────────────────
  // 전공명·자격증명·어학시험명처럼 직접 입력이 막혀 있고 칸을 누르면 검색창(MUI Dialog 등)이 뜨는 칸.
  // 칸 클릭 → 검색어 입력 + Enter → 결과에서 정확히 같은 이름 클릭. 목록에 없으면 "직접 입력" 행을 고른다.
  const looseNorm = (s) => String(s || '').toLowerCase().replace(/[\s[\]()（）\-_·.,/'"`]/g, '');

  function visibleDialog(doc) {
    return Array.from(doc.querySelectorAll('[role="dialog"]')).find((d) => U.isVisible(d)) || null;
  }

  function pressEnter(el) {
    const W = el.ownerDocument.defaultView;
    for (const type of ['keydown', 'keypress', 'keyup']) {
      el.dispatchEvent(new W.KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    }
  }

  /** 클릭할 대상: 글자가 든 요소에서 위로 올라가며 cursor:pointer인 가장 바깥 요소(행) */
  function clickableOf(el, dlg) {
    const W = el.ownerDocument.defaultView;
    let best = el;
    for (let n = el; n && n !== dlg; n = n.parentElement) {
      if (W.getComputedStyle(n).cursor === 'pointer') best = n;
      else if (best !== el) break;
    }
    return best;
  }

  function findResult(dlg, want) {
    let exact = null;
    let direct = null;
    for (const n of dlg.querySelectorAll('*')) {
      if (/^(INPUT|BUTTON|SVG|PATH|H1|H2|H3)$/i.test(n.tagName)) continue;
      const t = U.textOf(n);
      if (!t || t.length > 80) continue;
      if (/직접\s*입력/.test(t)) {
        if (looseNorm(t).includes(want)) direct = n; // 가장 안쪽 요소가 마지막에 남음
        continue;
      }
      if (looseNorm(t) === want) exact = n;
    }
    return exact ? { el: clickableOf(exact, dlg) } : direct ? { el: clickableOf(direct, dlg), direct: true } : null;
  }

  async function closeDialog(dlg) {
    const W = dlg.ownerDocument.defaultView;
    const btn = Array.from(dlg.querySelectorAll('button')).find((b) => /^(clear|close|닫기|취소|×|x)$/i.test(U.clean(b.textContent)) || /닫기|close/i.test(b.getAttribute('aria-label') || ''));
    if (btn) btn.click();
    else dlg.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await waitFor(() => (!dlg.isConnected || !U.isVisible(dlg) ? true : null), 1500);
  }

  async function pickFromDialog(el, value, ctx) {
    const doc = el.ownerDocument;
    const want = looseNorm(value);
    if (!want) return fail('novalue');
    // 같은 이름의 다른 표기도 정답으로 인정 (예: 한국사능력검정시험 + 등급 1급 → 한국사능력검정시험1급)
    const wants = [want, ...((ctx.alts || []).map(looseNorm))].filter(Boolean);
    if (el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    el.click();
    let dlg = await waitFor(() => visibleDialog(doc), 1500);
    if (!dlg) {
      const W = doc.defaultView;
      for (const t of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new W.MouseEvent(t, { bubbles: true }));
      dlg = await waitFor(() => visibleDialog(doc), 1500);
    }
    if (!dlg) return fail('nomatch', '검색 팝업이 열리지 않음 — 직접 선택');

    const search = dlg.querySelector('input[type=text], input[type=search], input:not([type])');
    if (search) {
      U.setText(search, String(value));
      pressEnter(search);
    }
    // 검색 결과가 갱신될 때까지 대기 (정확히 같은 이름이 보이면 바로)
    const exactHit = () => {
      for (const w of wants) {
        const r = findResult(dlg, w);
        if (r && !r.direct) return r;
      }
      return null;
    };
    let hit = await waitFor(exactHit, 2500);
    if (!hit) hit = findResult(dlg, want); // "직접 입력하기" 행
    if (!hit) {
      await closeDialog(dlg);
      return fail('nomatch', `검색 목록에 '${value}' 없음 — 직접 선택`);
    }
    hit.el.click();
    const closed = await waitFor(() => (!dlg.isConnected || !U.isVisible(dlg) ? true : null), 2000);
    if (!closed) await closeDialog(dlg);
    await U.sleep(50);
    ctx.mark(el);
    if (!wants.includes(looseNorm(el.value))) return fail('nomatch', `팝업에서 골랐지만 칸 값이 '${el.value}'로 보임 — 확인 필요`);
    return ok(el.value, hit.direct ? '검색 목록에 없어 "직접 입력"으로 선택' : '검색 팝업에서 선택');
  }

  /** 어댑터의 pick()에 넘기는 도우미 (결과 형식·비교 규칙을 엔진과 맞추기 위해) */
  const PICK_HELPERS = { ok: (v, note) => ok(v, note), fail: (st, note) => fail(st, note), looseNorm, waitFor: (...a) => waitFor(...a), pickAutocomplete: (...a) => pickAutocomplete(...a) };

  /** 검색 팝업용 다른 표기: 자격증명 + 등급 */
  function altsFor(profile, m) {
    if (!m || m.list !== 'certificates' || m.col !== 'name') return [];
    const item = itemsFor(profile, m.list, m.region)[m.index || 0];
    if (!item || !item.grade || String(item.name || '').endsWith(item.grade)) return [];
    return [`${item.name}${item.grade}`, `${item.name} ${item.grade}`];
  }

  async function runFill(controls, kind, value, ctx) {
    try {
      if (isBlank(value)) return fail('novalue', '프로필에 값 없음');
      if (ctx.blind && typeof value === 'string' && ctx.blind(value)) return fail('blind', '출신학교명이 들어 있어 입력 안 함 (블라인드 채용) — 직접 확인');
      const live = controls.filter((el) => el.isConnected);
      const enabled = live.filter((el) => !U.isDisabled(el));
      if (!enabled.length) return fail('disabled', '비활성화된 칸');
      // 글자칸이 있는 묶음(휴대폰 010 + 빈칸 2개)은 셀렉트만 골라져 있으면 빈 것으로 봄
      const userSet = live.filter((el) => hasUserValue(el, ctx.adapter));
      const onlySelects = live.some(U.isTextLike) && userSet.every((el) => !U.isTextLike(el));
      if (!ctx.overwrite && userSet.length && !onlySelects) return { status: 'kept', note: '이미 입력돼 있어 유지' };
      if (!ctx.overwrite && alreadySame(enabled, kind, value)) return { status: 'kept', note: '이미 같은 값' };
      const picker = ctx.adapter && ctx.adapter.picker ? enabled.find((c) => ctx.adapter.picker(c)) : null;
      if (picker && typeof value !== 'object') {
        // 사이트마다 검색 방식이 다름: 페이지 안 대화상자(기본) / 별도 창 검색(어댑터가 pick 제공)
        return ctx.adapter.pick ? await ctx.adapter.pick(picker, value, ctx, PICK_HELPERS) : await pickFromDialog(picker, value, ctx);
      }
      switch (kind) {
        case 'phone': return await fillPhone(enabled, value, ctx);
        case 'email': return await fillEmail(enabled, value, ctx);
        case 'date': return await fillDate(enabled, value, ctx);
        case 'period': return await fillPeriod(enabled, value, ctx);
        case 'address': return await fillAddress(enabled, value, ctx);
        case 'nameEn': return await fillSplitName(enabled, value, ctx);
        case 'gpa': return await fillGpa(enabled, value, ctx);
        default: return await fillChoice(enabled, value, kind, ctx);
      }
    } catch (e) {
      return fail('error', String((e && e.message) || e));
    }
  }

  // ───────────────────────── 표(grid) ─────────────────────────
  function levelMatches(label, level) {
    const a = U.norm(label), b = U.norm(level);
    if (!a || !b) return false;
    if (a === b) return true;
    if (/고등|고교/.test(a)) return /고등/.test(b);
    if (/박사/.test(a)) return /박사/.test(b);
    if (/석사/.test(a)) return /석사/.test(b);
    if (/대학원/.test(a)) return /대학원/.test(b);
    if (/4년/.test(a)) return /4년/.test(b);
    if (/전문|23년|2년|3년|초대졸/.test(a)) return /23년|전문/.test(b);
    if (/대학/.test(a)) return /대학교/.test(b);
    return false;
  }

  /** 행 → 항목 번호. 학력표처럼 행 라벨(고등학교/대학교/대학원)이 있으면 그걸로 맞춘다. */
  function assignRows(grid, items) {
    const assign = new Array(grid.rows.length).fill(-1);
    const used = new Set();
    if (grid.list === 'education' && grid.rows.some((r) => r.rowLabel)) {
      grid.rows.forEach((row, ri) => {
        if (!row.rowLabel) return;
        const idx = items.findIndex((it, ii) => !used.has(ii) && levelMatches(row.rowLabel, it.level));
        if (idx >= 0) { assign[ri] = idx; used.add(idx); }
        else assign[ri] = -2; // 고정 행인데 해당 학력 없음 → 비워 둠
      });
    }
    let next = 0;
    grid.rows.forEach((row, ri) => {
      if (assign[ri] !== -1) return;
      while (next < items.length && used.has(next)) next++;
      if (next < items.length) { assign[ri] = next; used.add(next); next++; }
    });
    return { assign, missing: items.length - used.size };
  }

  async function waitFor(fn, timeout, interval) {
    const t0 = Date.now();
    for (;;) {
      const r = fn();
      if (r) return r;
      if (Date.now() - t0 > timeout) return null;
      await U.sleep(interval || 60);
    }
  }

  // ───────────────────────── 반복 블록(표가 아닌 형태) ─────────────────────────
  /** 영역별로 프로필 항목 수만큼 블록이 있도록 '추가' 버튼을 누른다 */
  async function ensureBlocks(doc, profile, opts, record) {
    if (!opts.addRows) return;
    const s = AA.scanner.scan(doc);
    const own = new Set(s.adapter.customLists || []); // 어댑터가 customFill에서 블록까지 직접 채우는 목록 (여기서 '추가'를 누르면 블록이 쌓임)
    for (const r0 of AA.scanner.blockRegions(s)) {
      if (own.has(r0.list)) continue;
      const items = itemsFor(profile, r0.list, r0.text);
      if (items.length <= r0.count) continue;
      const title = AA.scanner.listTitle(r0.list);
      if (!r0.addButton) {
        if (r0.count > 0) {
          record(r0.el, { label: r0.text, section: title, status: 'rowsShort', repeat: true, note: `입력 블록이 ${r0.count}개뿐이라 ${items.length - r0.count}개 항목을 못 넣음` });
        }
        continue;
      }
      let btn = r0.addButton;
      let count = r0.count;
      let added = 0;
      const need = Math.min(items.length - r0.count, 10);
      for (let k = 0; k < need && btn; k++) {
        const before = count;
        btn.click();
        const now = await waitFor(() => {
          const r = AA.scanner.blockRegions(AA.scanner.scan(doc)).find((x) => x.el === r0.el);
          return r && r.count > before ? r : null;
        }, 2500, 150);
        if (!now) break;
        count = now.count;
        btn = now.addButton;
        added++;
      }
      if (added) record(r0.addButton, { label: `${r0.text} 블록 추가`, section: title, status: 'info', repeat: true, note: `'추가' 버튼으로 ${added}개 늘림` });
      if (count < items.length) {
        record(r0.el, { label: r0.text, section: title, status: 'rowsShort', repeat: true, note: `블록을 더 늘리지 못해 ${items.length - count}개 항목을 못 넣음` });
      }
    }
  }

  /** 프로필 항목이 배정되지 않은 빈 행 → 저장 후보 (처음 쓰는 사람이 첫 지원서에 직접 입력한 학력·자격증·경력을 프로필에 새 항목으로) */
  function newRowRefs(grid, ri, title) {
    const row = grid.rows[ri];
    for (const cell of row.cells) {
      if (!cell.match || !cell.match.list) continue;
      const m = Object.assign({}, cell.match, { index: NEW_ROW + ri, newRow: true });
      if (grid.list === 'education' && row.rowLabel) m.region = row.rowLabel;
      learnRefs.push({ match: m, controls: cell.controls, label: cell.label || grid.headers[cell.col] || '', section: title });
    }
  }
  const NEW_ROW = 1000; // 빈 행의 임시 번호 (프로필 항목 번호와 겹치지 않게). 저장할 때 실제 번호로 바뀜 (applyLearn)
  const rowSeen = (opts, row) => !!opts.seen && row.cells.every((c) => c.controls.every((el) => opts.seen.has(el)));

  async function fillGrid(grid, scan, profile, opts, record, makeCtx) {
    const items = itemsOf(profile, grid.list).filter((it) => grid.list !== 'education' || !isOmitted(it));
    const title = AA.scanner.listTitle(grid.list);
    if (!items.length) {
      record(grid.table, { label: `${title} 표`, section: grid.section.text || title, status: 'novalue', repeat: true, note: '프로필에 항목 없음 — 직접 입력하면 다음·저장 때 프로필에 추가' });
      grid.rows.forEach((row, ri) => newRowRefs(grid, ri, title));
      return;
    }
    let { assign, missing } = assignRows(grid, items);
    let added = 0;
    const btn = grid.addButton;
    if (missing > 0 && opts.addRows && btn) {
      for (let k = 0; k < missing; k++) {
        const before = grid.rows.length;
        btn.click();
        const next = await waitFor(() => {
          const g2 = AA.scanner.analyzeTable(grid.table, scan);
          return g2 && g2.rows.length > before ? g2 : null;
        }, 1500);
        if (!next) break;
        grid = next;
        added++;
      }
      ({ assign, missing } = assignRows(grid, items));
    }

    for (let ri = 0; ri < grid.rows.length; ri++) {
      const idx = assign[ri];
      if (idx < 0) { newRowRefs(grid, ri, title); continue; }
      const item = items[idx];
      // 자동 실행에서 다시 채울 때: 이미 본 행은 건드리지 않음 (사용자가 지우거나 다른 행에 넣은 값을 되살리지 않게). 저장 후보로만
      if (rowSeen(opts, grid.rows[ri])) {
        for (const cell of grid.rows[ri].cells) {
          if (cell.match) learnRefs.push({ match: Object.assign({}, cell.match, { index: idx }), controls: cell.controls, label: cell.label || grid.headers[cell.col] || '', section: title });
        }
        continue;
      }
      for (const cell of grid.rows[ri].cells) {
        const m = cell.match ? Object.assign({}, cell.match, { index: idx }) : null;
        const entry = {
          label: cell.label || grid.headers[cell.col] || '(머리글 없음)',
          section: title,
          target: AA.keyLabel(m),
          key: AA.scanner.keyStr(m),
          repeat: true,
          _controls: cell.controls,
        };
        entry.before = snap(cell.controls);
        if (!m) {
          if (cell.controls.every(U.isCheckbox)) continue; // 행 선택용 체크박스
          entry.status = 'unmatched';
        } else {
          const ctx = makeCtx(entry.label);
          ctx.alts = altsFor(profile, m);
          ctx.rowItem = item; // 어댑터 pick이 같은 행의 다른 값(발급기관 등)을 참고할 수 있게
          Object.assign(entry, await runFill(cell.controls, m.kind, colValue(item, m, opts), ctx));
        }
        entry.after = snap(cell.controls);
        if (entry.status === 'novalue' && m) learnRefs.push({ match: m, controls: cell.controls, label: entry.label, section: title });
        else if (m && (entry.status === 'filled' || entry.status === 'kept') && entry.after) learnRefs.push({ type: 'update', match: m, controls: cell.controls, label: entry.label, section: title, baseline: entry.after });
        record(cell.controls[0], entry);
      }
    }
    if (added) record(btn, { label: `${title} 행 추가`, section: title, status: 'info', repeat: true, note: `'추가' 버튼으로 ${added}행 늘림` });
    if (missing > 0) {
      record(grid.table, {
        label: `${title} 표`, section: title, status: 'rowsShort', repeat: true,
        note: `입력 행이 부족해 ${missing}개 항목을 못 넣음 — 직접 행 추가 후 다시 실행`,
      });
    }
  }

  // ───────────────────────── 가산점 대상 자격증 표 ─────────────────────────
  // 예) | 2점 | 간호사, 정보보안기사, 보건의료정보관리사 |  | 1점 | 정보처리기사 |  → 자격증 '구분(가산점 해당)' 고르기에 사용
  function bonusList(doc) {
    let text = '';
    try { text = doc.body ? doc.body.innerText || '' : ''; } catch (e) { /* noop */ }
    if (!/가산점|가점/.test(text)) return null;
    const names = [];
    const addAll = (t) => t.split(/[,，、·\/]|\s및\s/).map((x) => U.clean(x)).filter((x) => x && x.length <= 30).forEach((x) => names.push(looseNorm(x)));
    for (const tr of doc.querySelectorAll('tr')) {
      if (!U.isVisible(tr)) continue;
      const cells = Array.from(tr.cells).map((c) => U.textOf(c));
      const pi = cells.findIndex((t) => /^\d+(\.\d+)?\s*점$/.test(t));
      if (pi < 0) continue;
      cells.slice(pi + 1).forEach(addAll);
    }
    return names.length ? names : null;
  }

  // ───────────────────────── 블라인드 채용: 출신학교명이 다른 칸에 들어가지 않게 ─────────────────────────
  // '학교명 블라인드' 옵션을 켰거나, 페이지에 블라인드 + 출신학교 안내가 있으면 켜짐.
  // 예) 수상 기관 '한국대학교', 경험 단체 '한국대학교 OO동아리' → 입력하지 않고 주황 표시
  function blindGuard(doc, profile, opts) {
    let pageBlind = false;
    try {
      const t = doc.body ? doc.body.innerText || doc.body.textContent || '' : '';
      pageBlind = /블라인드/.test(t) && /출신\s*학교/.test(t);
    } catch (e) { /* noop */ }
    if (!opts.blindSchool && !pageBlind) return null;
    const names = itemsOf(profile, 'education')
      .map((e) => U.norm(String(e.school || '').replace(/\s*\(.*\)\s*$/, '')))
      .filter((n) => n.length >= 3 && !/^oo/.test(n));
    if (!names.length) return null;
    const test = (value) => {
      const n = U.norm(value);
      return names.some((s) => n.includes(s));
    };
    test.page = pageBlind;
    return test;
  }

  // ───────────────────────── 진입점 ─────────────────────────
  const ATTENTION = new Set(['unmatched', 'consent', 'nomatch', 'disabled', 'unsupported', 'error', 'rowsShort', 'blind', 'pending']);

  // ───────────────────────── 결과 확인용: 칸의 현재 값 / 막힌 칸 ─────────────────────────
  AA.refs = AA.refs || new Map(); // 결과 항목 id → 입력칸들 (패널에서 클릭하면 해당 칸으로 이동)
  let refSeq = 0;
  const addRef = (controls) => {
    const id = ++refSeq;
    if (controls && controls.length) AA.refs.set(id, controls);
    return id;
  };

  /** 칸들의 현재 값을 사람이 읽을 글자로 ("" = 비어 있음) */
  function snap(controls) {
    const parts = [];
    const radios = controls.filter(U.isRadio);
    if (radios.length) {
      const c = radios.find((r) => r.checked);
      if (c) parts.push(U.optionText(c));
    }
    for (const el of controls) {
      if (U.isRadio(el)) continue;
      const av = CUR_ADAPTER && CUR_ADAPTER.snapValue ? CUR_ADAPTER.snapValue(el) : null; // 검색으로 고른 값이 숨은 칸에 있는 경우 등
      if (av != null) { if (av) parts.push(av); continue; }
      if (U.isCheckbox(el)) { if (el.checked) parts.push(`☑ ${U.optionText(el)}`); continue; }
      if (el.tagName === 'SELECT') {
        const o = el.options[el.selectedIndex];
        if (o && !isPlaceholderOpt(o)) parts.push(U.clean(o.text));
        continue;
      }
      if (U.isCombo(el)) {
        const cv = U.comboValue(el);
        if (cv) parts.push(cv);
        continue;
      }
      const v = String(el.value || '').trim();
      if (v) parts.push(v);
    }
    return parts.join(' / ');
  }

  /**
   * '다음'으로 넘어가기 전에 사람이 봐야 하는 칸:
   * 필수(*) 표시가 있는데 비어 있는 칸 (동의 항목 포함), 자소서 미작성, 행 부족
   */
  function blockers(doc, report) {
    const s = AA.scanner.scan(doc);
    const out = [];
    // 이번 채우기에서 그 칸에 무슨 일이 있었는지 (예: 목록에서 못 고름) → 멈춘 이유로 보여 줌
    const itemFor = (controls) => ((report && report.items) || []).find((it) => {
      const cs = AA.refs.get(it.id);
      return cs && cs.includes(controls[0]);
    });
    for (const gp of s.groups) {
      if (!gp.required || gp.controls.every(U.isDisabled)) continue;
      const itp = itemFor(gp.controls);
      if (itp && itp.status === 'pending') continue; // 같은 블록의 구분 칸이 이미 멈춘 이유로 나옴
      const empty = gp.consentAll ? gp.controls.some((c) => !c.checked) : snap(gp.controls) === '';
      if (!empty) continue;
      const it = itemFor(gp.controls);
      const why = it && it.note && /^(nomatch|unsupported|error|blind)$/.test(it.status) ? it.note : '';
      const reason = gp.consentAll ? '모두 직접 체크해야 함' : gp.consent ? '동의·확인 항목 — 직접 선택' : why || (gp.match ? '필수 칸인데 프로필에 값이 없음' : '필수 칸 — 직접 입력');
      out.push({ id: addRef(gp.controls), label: gp.label, reason });
    }
    for (const g of s.grids) {
      for (const r of g.rows) for (const c of r.cells) {
        if (c.controls.some((el) => el.required || el.getAttribute('aria-required') === 'true') && snap(c.controls) === '') {
          out.push({ id: addRef(c.controls), label: g.headers[c.col] || '표 칸', reason: '필수 칸이 비어 있음' });
        }
      }
    }
    for (const e of s.essays) {
      if (e.required && !String(e.el.value || '').trim()) out.push({ id: addRef([e.el]), label: (e.question || '자기소개서').slice(0, 40), reason: '자기소개서 미작성' });
    }
    for (const it of (report && report.items) || []) {
      if (it.status === 'rowsShort' || it.status === 'error') out.push({ id: it.id, label: it.label, reason: it.note || it.status });
    }
    return out;
  }

  async function fill(doc, profile, options) {
    const opts = Object.assign({ overwrite: false, addRows: true, blindSchool: false }, options || {});
    opts.bonusList = bonusList(doc);
    const entries = new Map();
    learnRefs.length = 0; // 이번 페이지에서 '프로필에 값 없음'이었던 칸
    essayRefs.length = 0; // 이번 페이지의 자소서 칸 (추천·저장용)
    const record = (key, entry) => {
      entry.id = addRef(entry._controls);
      entries.set(key, entry);
    };
    const adapter = AA.detectAdapter(doc);
    CUR_ADAPTER = adapter;
    // 사이트 규정에 맞게 프로필 조정 (예: 잡앤랩 — 근속 180일 미만 경력 제외). 안내는 결과에 남김
    let notes = [];
    if (adapter.adjustProfile) {
      const r = adapter.adjustProfile(profile, doc) || {};
      if (r.profile) profile = r.profile;
      notes = r.notes || [];
    }
    const omitted = (profile.education || []).filter(isOmitted);
    if (omitted.length) notes.push({ label: '학력', section: '학력', note: `'지원서에 넣기: 안 넣음'으로 둔 학력 ${omitted.length}개(${omitted.map((e) => e.level || e.school).join(', ')})는 넣지 않음 — 필수인 사이트면 직접 입력` });
    const blind = blindGuard(doc, profile, opts);
    const makeCtx = (label) => ({ overwrite: opts.overwrite, label, adapter, blind, mark: (el) => U.mark(el, 'filled') });

    // 1) 표 먼저 (행 추가로 DOM이 바뀌므로)
    let s = AA.scanner.scan(doc);
    for (const grid of s.grids) await fillGrid(grid, s, profile, opts, record, makeCtx);

    // 2) 표가 아닌 반복 블록: 모자라면 '추가하기'로 늘림
    await ensureBlocks(doc, profile, opts, record);

    // 2.5) 입력칸 분석으로는 못 찾는 위젯을 어댑터가 직접 채움 (버튼형 선택·자체 드롭다운·주소 검색 창 등)
    //      어댑터가 맡은 칸은 data-aa-ignore 등으로 아래 단일 항목 분석에서 빠짐
    if (adapter.customFill) {
      const H = Object.assign({}, PICK_HELPERS, {
        overwrite: !!opts.overwrite, pickByText, parseDate, sleep: U.sleep,
        mark: (el) => U.mark(el, 'filled'), snap,
      });
      let extra = [];
      try {
        extra = (await adapter.customFill(doc, profile, H)) || [];
      } catch (e) {
        extra = [{ label: adapter.name, status: 'error', note: String((e && e.message) || e) }];
      }
      for (const x of extra) {
        const { controls, ...rest } = x;
        const cs = (controls || []).filter(Boolean);
        record(cs[0] || {}, Object.assign({ section: '', before: '', after: '' }, rest, { _controls: cs }));
      }
    }

    // 3) 단일 항목 — 2회차는 1회차 입력으로 새로 나타나거나 활성화된 칸 처리
    // 블록에서 먼저 골라야 하는 칸 (adapter.keyColumns, 예: { certificates: 'bonus' } — 구분을 바꾸면 아래 칸이 초기화됨)
    const keyCols = adapter.keyColumns || {};
    const pendingBlocks = new Set(); // 구분이 비어 있어 나머지를 미룬 블록
    const lockedBlocks = new Set(); // 구분이 이미 골라진 블록 — 구분은 그대로, 나머지는 빈칸만
    for (let pass = 0; pass < 2; pass++) {
      s = AA.scanner.scan(doc);
      for (const gp of s.groups) {
        const first = gp.controls[0];
        const prev = entries.get(first);
        if (prev && prev.status !== 'disabled' && prev.status !== 'inactive') continue;
        // 자동 실행에서 다시 채울 때: 이미 한 번 본 칸은 건드리지 않음 (사용자가 일부러 지운 칸을 다시 채우지 않게)
        if (opts.seen && gp.controls.every((c) => opts.seen.has(c))) {
          // 채우지는 않지만, 사용자가 넣은 값을 프로필에 저장할 수 있게 후보로는 남김
          if (pass === 0 && gp.match) learnRefs.push({ match: gp.match, controls: gp.controls, label: gp.label, section: gp.section.text });
          else if (pass === 0 && !gp.consent && extraEligible(gp)) learnRefs.push({ type: 'extra', label: gp.label, controls: gp.controls, section: gp.section.text });
          continue;
        }
        const keyCol = gp.match && gp.match.list ? keyCols[gp.match.list] : null;
        const blockKey = keyCol ? `${pass}:${gp.match.list}@${gp.region.id}#${gp.match.index}` : '';
        if (keyCol && gp.match.col !== keyCol && pendingBlocks.has(blockKey)) {
          record(first, {
            label: gp.label, section: gp.section.text, target: AA.keyLabel(gp.match), key: AA.scanner.keyStr(gp.match), repeat: true,
            _controls: gp.controls, before: snap(gp.controls), after: snap(gp.controls), status: 'pending',
            note: '같은 블록의 구분을 먼저 골라야 해요 (구분을 바꾸면 이 칸이 지워짐) — 구분 선택 후 다시 실행',
          });
          continue;
        }
        const entry = {
          label: gp.label,
          section: gp.section.text,
          target: AA.keyLabel(gp.match),
          key: AA.scanner.keyStr(gp.match),
          repeat: !!(gp.match && (gp.match.list || gp.match.optional)), // 반복 항목(어학 등급 등)·어댑터가 '없어도 됨'으로 둔 칸은 값이 없어도 정상
          _controls: gp.controls,
        };
        entry.before = snap(gp.controls);
        if (keyCol && gp.match.col === keyCol && entry.before) {
          // 덮어쓰기를 켜도 바꾸지 않음: 바꾸는 순간 같은 블록의 저장된 칸이 지워짐
          lockedBlocks.add(blockKey);
          Object.assign(entry, { status: 'kept', note: '구분은 바꾸면 같은 블록의 다른 칸이 지워져서 그대로 둠', after: entry.before });
          record(first, entry);
          continue;
        }
        if (!gp.match) {
          entry.status = gp.consent ? 'consent' : 'unmatched';
          if (gp.consent) entry.note = '동의·확인 항목은 직접 선택';
          else if (extraEligible(gp)) {
            const ex = findExtra(profile, gp.label);
            if (ex) {
              const ctx = makeCtx(gp.label);
              Object.assign(entry, await fillExtra(gp.controls, ex, ctx));
              if (entry.status === 'filled') entry.note = ex.label && extraKey(ex.label) !== extraKey(gp.label) ? `이전에 직접 입력한 답 ('${U.clean(ex.label).slice(0, 24)}')` : '이전에 직접 입력한 답';
            }
            // 이미 골라져 있던 값(예전에 저장해 둔 지원서)도 저장 후보 — 저장된 답과 같으면 목록에서 빠짐
            learnRefs.push({ type: 'extra', label: gp.label, controls: gp.controls, section: gp.section.text });
          }
        } else {
          const ctx = makeCtx(gp.label);
          if (keyCol && lockedBlocks.has(blockKey)) ctx.overwrite = false;
          ctx.alts = altsFor(profile, gp.match);
          Object.assign(entry, await runFill(gp.controls, gp.match.kind, valueFor(profile, gp.match, opts), ctx));
        }
        // 사이트가 잠가 둔 칸(예: 취업지원 '아니오' → 보훈번호)은 해당 없음 — '확인 필요'로 표시하지 않음
        if ((entry.status === 'novalue' || entry.status === 'disabled') && gp.controls.every(U.isDisabled)) {
          entry.status = 'inactive';
          entry.note = '사이트가 잠가 둔 칸 (해당 없음)';
        }
        entry.after = snap(gp.controls);
        if (entry.status === 'novalue' && gp.match) learnRefs.push({ match: gp.match, controls: gp.controls, label: gp.label, section: gp.section.text });
        // 프로필 값으로 채운(또는 이미 있던) 칸: 사용자가 나중에 바꾸면 '프로필도 바꿀까요?' 후보
        else if (gp.match && (entry.status === 'filled' || entry.status === 'kept') && entry.after) learnRefs.push({ type: 'update', match: gp.match, controls: gp.controls, label: gp.label, section: gp.section.text, baseline: entry.after });
        record(first, entry);
        if (keyCol && gp.match.col === keyCol) {
          if (!entry.after) pendingBlocks.add(blockKey);
          else if (entry.status === 'filled') await U.sleep(300); // 사이트가 블록의 다른 칸을 초기화하는 동안 대기
        }
      }
      if (pass === 0) await U.sleep(80);
    }

    for (const n of notes) record({}, { label: n.label, section: n.section || '', status: 'info', repeat: true, note: n.note });

    // 4) 표시: 확인 필요 = 주황, 자소서 = 파랑
    const list = Array.from(entries.values());
    for (const e of list) {
      const needs = ATTENTION.has(e.status) || (e.status === 'novalue' && !e.repeat);
      if (needs && e._controls) e._controls.forEach((c) => U.mark(c, 'attention'));
    }
    for (const e of s.essays) U.mark(e.el, 'essay');

    const count = (st) => list.filter((e) => e.status === st).length;
    // 저장 후보 칸의 '처음 본 값' 기억 (사이트 스크립트가 넣은 값 — 주소 검색 창 등 — 도 사용자 입력으로 알아보려고)
    learnRefs.forEach((r) => { if (r.type !== 'update') rememberStart(r.controls); });
    const result = {
      frame: AA.scanner.frameInfo(doc),
      platform: s.adapter.name,
      blind: !!(blind && blind.page), // 페이지에 블라인드 채용 안내가 있음
      counts: {
        filled: count('filled'),
        kept: count('kept'),
        attention: list.filter((e) => ATTENTION.has(e.status) || (e.status === 'novalue' && !e.repeat)).length,
        essays: s.essays.length,
      },
      items: list.map(({ _controls, ...rest }) => rest),
      essays: s.essays.map((e) => {
        const sg = U.clean(e.el.value) ? null : suggestEssay(profile, e.question);
        essayRefs.push({ el: e.el, question: e.question, limit: e.limit, unit: e.unit, suggest: sg });
        return { question: e.question, limit: e.limit, unit: e.unit, suggest: sg ? { org: sg.org, savedAt: sg.savedAt, score: sg.score, len: sg.answer.length, over: !!(e.limit && sg.answer.length > e.limit) } : null };
      }),
    };
    // '안 된 칸 신고'용: 이 화면의 마지막 채우기 결과 + 못 채운 칸 기록 (값 없이, content/report.js)
    try { doc.__aaLastFill = { at: Date.now(), items: result.items }; } catch (e) { /* noop */ }
    if (AA.report) AA.report.note(doc, result, profile);
    return result;
  }

  // ───────────────────────── 직접 입력한 값 → 프로필에 저장 ─────────────────────────
  // 채울 때 '프로필에 값 없음'이었던 칸을 기억해 두었다가(AA.learnRefs), 사용자가 직접 넣은 뒤 패널에서 저장.
  // 프로필의 빈 칸에만 저장 (이미 있는 값은 바꾸지 않음). 동의·확인·자소서·비밀번호는 처음부터 대상이 아님.
  const learnRefs = [];
  AA.learnRefs = learnRefs;
  // 칸마다 처음 본 값 (채우기가 끝났을 때). 이 값에서 바뀌었으면 사용자가 넣은 값으로 봄 —
  // 직접 타이핑하지 않고 사이트의 검색 창(우편번호·학교·자격증)이 넣어 준 값도 저장되게. 사이트가 처음부터 골라 둔 기본값은 그대로라 제외됨
  const firstSeen = new WeakMap();
  const ctlVal = (c) => (c.type === 'checkbox' || c.type === 'radio' ? (c.checked ? '1' : '0') : String(c.value == null ? '' : c.value));
  const rememberStart = (cs) => (cs || []).forEach((c) => { if (c && !firstSeen.has(c)) firstSeen.set(c, ctlVal(c)); });
  const changedSinceStart = (cs) => (cs || []).some((c) => c && c.isConnected && firstSeen.has(c) && firstSeen.get(c) !== ctlVal(c));

  /** 사이트 날짜 글자 → 프로필 형식 (2024.05.12 → 2024-05-12, 2024.05 → 2024-05, 03-15 → 월일) */
  function isoDate(s) {
    const t = String(s || '').trim();
    const md = t.match(/^(\d{1,2})[-./](\d{1,2})$/);
    if (md) return { md: `${md[1].padStart(2, '0')}-${md[2].padStart(2, '0')}` };
    const m = t.match(/^(\d{4})\D*(\d{1,2})?\D*(\d{1,2})?/);
    if (!m) return null;
    return { iso: [m[1], m[2] && m[2].padStart(2, '0'), m[3] && m[3].padStart(2, '0')].filter(Boolean).join('-') };
  }

  const schemaField = (sec, key) => {
    const s = (AA.schema || []).find((x) => x.key === sec);
    return s ? s.fields.find((f) => f.key === key) : null;
  };

  /** 사이트 선택지 글자를 프로필 선택지 표기로 (예: '만기제대' → '만기전역', '학사' → '대학교(4년)') */
  function toSchemaOption(sec, key, v) {
    const f = schemaField(sec, key);
    if (!f || !f.options) return v;
    const vars = D.variantsOf(v);
    const hit = f.options.find((o) => o && D.variantsOf(o).some((x) => vars.includes(x)));
    return hit || v;
  }

  /** 칸들의 지금 값을 프로필에 넣을 모양으로. 없으면 null */
  function readForProfile(ref) {
    const live = ref.controls.filter((c) => c.isConnected);
    if (!live.length) return null;
    const m = ref.match;
    const texts = live.filter(U.isTextLike).map((c) => String(c.value || '').trim());
    const shown = snap(live);
    if (!shown) return null;
    switch (m.kind) {
      case 'period': {
        const ds = texts.map(isoDate);
        const s = ds[0] && ds[0].iso, e = ds[1] && ds[1].iso;
        return s || e ? { startDate: s || '', endDate: e || '' } : null;
      }
      case 'date': {
        const one = texts.length === 1 && live.length === 1 ? isoDate(texts[0]) : null;
        if (one) return one.iso ? one.iso : { md: one.md };
        const parts = live.map((c) => (c.tagName === 'SELECT' ? (c.options[c.selectedIndex] || {}).text || '' : String(c.value || ''))).map((x) => U.digits(x)).filter(Boolean);
        if (parts.length === 3 && parts[0].length === 4) return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        if (parts.length === 2) return { md: `${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}` };
        return null;
      }
      case 'phone': {
        const all = live.map((c) => (c.tagName === 'SELECT' ? (c.options[c.selectedIndex] || {}).text || '' : String(c.value || ''))).join('');
        const d = U.digits(all);
        if (d.length < 9) return null;
        return d.replace(/^(02)(\d{3,4})(\d{4})$/, '$1-$2-$3').replace(/^(0\d{2})(\d{3,4})(\d{4})$/, '$1-$2-$3');
      }
      case 'email': {
        if (texts.length >= 2 && !texts[0].includes('@')) return texts[1] ? `${texts[0]}@${texts[1]}` : null;
        return texts.find((t) => t.includes('@')) || null;
      }
      case 'address': {
        const zip = live.find((c) => /zip|post|우편/i.test(`${c.name} ${c.id} ${c.placeholder || ''}`));
        const rest = live.filter((c) => c !== zip && U.isTextLike(c)).map((c) => String(c.value || '').trim()).filter(Boolean);
        return { zipcode: zip ? String(zip.value || '').trim() : '', address1: rest[0] || '', address2: rest.slice(1).join(' ') };
      }
      case 'bool': {
        const t = U.norm(shown);
        if (D.NEG.test(t)) return '해당없음';
        if (D.POS.test(t)) return '해당';
        return null;
      }
      case 'nameEn':
        return texts.filter(Boolean).join(' ') || null;
      case 'gpa':
        return texts[0] ? { gpa: texts[0], gpaMax: texts[1] || '' } : null;
      default:
        return shown;
    }
  }

  // 사전에 없는 칸에 직접 넣은 답 (profile.extra: { 정규화 라벨: { label, value, savedAt } })
  // 공고마다 답이 다른 칸은 저장·재사용하지 않음
  const POSTING_SPECIFIC = /지원분야|지원직무|지원부문|채용분야|모집분야|직렬|직급|공고|희망근무|근무지역|근무희망|지원자격|비밀번호|인증|서약|동의/;
  const extraKey = (label) => U.norm(label).slice(0, 80);
  // 사이트마다 다른 꾸밈을 뺀 핵심 이름: '청년(1992.1.19. 이후 출생자)' → 청년, '한부모가족 해당 여부' → 한부모가족
  function coreKey(label) {
    const t = U.norm(String(label || '').replace(/\([^)]*\)|\[[^\]]*\]|<[^>]*>/g, ' ').replace(/\(.*$/, ''));
    const c = t.replace(/(해당\s*여부|대상\s*여부|여부|해당자|대상자|해당|대상|선택)$/, '');
    return (c.length >= 2 ? c : t).slice(0, 60);
  }
  const extraKind = (controls) => (controls.some((c) => c.tagName === 'SELECT' || U.isRadio(c) || U.isCombo(c) || U.isCheckbox(c)) ? 'choice' : 'text');
  const extraValues = (v) => String(v || '').split(' / ').map((x) => x.replace(/^☑\s*/, '').trim()).filter(Boolean);
  /** 이 칸에 쓸 이전 답: 같은 이름 → 같은 핵심 이름 → 핵심 이름이 거의 같은 것(4글자 이상이 겹침) */
  function findExtra(profile, label) {
    const ex = (profile && profile.extra) || {};
    const k = extraKey(label);
    if (ex[k] && ex[k].value) return ex[k];
    const c = coreKey(label);
    if (!c) return null;
    let near = null;
    for (const x of Object.values(ex)) {
      if (!x || !x.value) continue;
      const xc = x.core || coreKey(x.label);
      if (xc === c) return x;
      const [s, l] = xc.length < c.length ? [xc, c] : [c, xc];
      if (!near && s.length >= 4 && l.includes(s) && s.length / l.length >= 0.6) near = x;
    }
    return near;
  }
  const polarity = (v) => { const t = U.norm(v); return D.NEG.test(t) ? false : D.POS.test(t) ? true : null; };
  /** 선택지 글자들 (셀렉트·라디오·체크박스) */
  function choiceTexts(controls) {
    const sel = controls.find((c) => c.tagName === 'SELECT');
    if (sel) return optionList(sel).map((o) => o.text);
    return controls.filter((c) => U.isRadio(c) || U.isCheckbox(c)).map((c) => U.optionText(c));
  }
  /** 이전 답으로 채우기: 글자가 같은 선택지 → 없으면 '대상/비대상·해당/미해당·예/아니오'끼리 맞춰서 */
  async function fillExtra(controls, x, ctx) {
    const vals = extraValues(x.value);
    if (!vals.length) return fail('novalue', '프로필에 값 없음');
    const boxes = controls.filter(U.isCheckbox);
    if (boxes.length > 1 && boxes.length === controls.length) {
      if (!ctx.overwrite && boxes.some((b) => b.checked)) return { status: 'kept', note: '이미 입력돼 있어 유지' };
      const cands = boxes.map((el) => ({ el, text: U.optionText(el), value: el.value }));
      const picked = [];
      for (const v of vals) {
        const pol = polarity(v);
        const hit = cands.find((c) => U.norm(c.text) === U.norm(v)) || (pol === null ? pickByText(cands, v, 'choice') : pol === false ? pickByText(cands, '해당없음', 'bool') : null);
        if (hit && !hit.el.checked) { U.setChecked(hit.el, true); ctx.mark(hit.el); picked.push(hit.text); await U.sleep(30); }
      }
      return picked.length ? ok(picked.join(', ')) : fail('nomatch', `선택지에 '${vals.join(', ')}' 없음`);
    }
    const kind = extraKind(controls);
    const pol = polarity(vals[0]);
    if (kind === 'choice' && pol !== null) {
      // 해당/비해당 같은 답: 글자가 똑같은 선택지가 있으면 그것, 없으면 뜻으로 ('대상(1점)' → 예·해당, '비대상(0점)' → 아니오·미해당)
      // (글자 일부로 고르면 '비대상'이 '대상'에 걸림). 해당 쪽 선택지가 여러 개(보훈 10%/5%)면 고르지 않음
      const texts = choiceTexts(controls);
      const exact = texts.find((t) => U.norm(t) === U.norm(vals[0]));
      if (exact) return await runFill(controls, 'choice', exact, ctx);
      const posCount = texts.filter((t) => polarity(t) === true).length;
      if (pol === false || posCount <= 1) return await runFill(controls, 'bool', pol ? '해당' : '해당없음', ctx);
      return fail('nomatch', `선택지에 '${vals[0]}'에 맞는 항목 없음`);
    }
    return await runFill(controls, kind, kind === 'text' ? vals.join(' / ') : vals[0], ctx);
  }
  function extraEligible(gp) {
    const l = U.clean(gp.label);
    if (!l || l.length < 2 || POSTING_SPECIFIC.test(U.norm(l))) return false;
    if (gp.controls.every(U.isDisabled)) return false;
    const boxes = gp.controls.filter((c) => U.isCheckbox(c));
    if (boxes.length === 1) return false; // 체크박스 하나짜리는 동의·확인일 때가 많음
    return gp.controls.some((c) => !(c.readOnly && c.tagName === 'INPUT'));
  }

  // 자소서 답변 보관함(profile.essays)에서 비슷한 문항 찾기: 글자 두 개씩 묶어 겹치는 비율
  const essayRefs = [];
  AA.essayRefs = essayRefs;
  const qnorm = (q) => U.norm(q).replace(/^\d+[.)]/, '').replace(/(기술|작성|서술|하여|주시기|바랍니다|주십시오|주세요|하십시오|하시오|본인|귀하의?|대하여|대해|자유롭게)/g, '');
  const bigrams = (s) => { const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };
  // 자소서 문항 주제 (사이트마다 말은 달라도 묻는 게 같으면 같은 주제)
  const TOPICS = {
    motive: /지원\s*동기|지원한?\s*이유|선택한?\s*이유|지원하게\s*된/,
    plan: /포부|입사\s*후|입사한다면|목표|비전|계획/,
    job: /직무|지원\s*분야|담당\s*업무/,
    exp: /경험|경력|활동|성과|실적|프로젝트/,
    skill: /역량|강점|전문성|지식/,
    personality: /성격|장단점|장점|단점/,
    conflict: /갈등|어려움|극복|문제\s*해결|위기|실패/,
    team: /협업|협력|팀워크|팀\s*활동|공동/,
    ethics: /윤리|원칙|정직|청렴|규칙|규정/,
    growth: /성장\s*과정|가치관|생활\s*신조|좌우명/,
    effort: /노력|도전|열정|끈기/,
    customer: /고객|서비스|소통|의사\s*소통/,
  };
  const topicsOf = (q) => new Set(Object.keys(TOPICS).filter((k) => TOPICS[k].test(String(q || ''))));
  /** 문항 비슷한 정도 0~1: 주제가 겹치는 비율(60%) + 글자 두 개씩 겹치는 비율(40%) */
  function similarity(a, b) {
    const ta = topicsOf(a), tb = topicsOf(b);
    let t = 0;
    if (ta.size && tb.size) { let n = 0; ta.forEach((x) => { if (tb.has(x)) n++; }); t = n / (ta.size + tb.size - n); }
    const A = bigrams(qnorm(a)), B = bigrams(qnorm(b));
    let o = 0;
    if (A.size && B.size) { let n = 0; A.forEach((x) => { if (B.has(x)) n++; }); o = n / Math.min(A.size, B.size); }
    return 0.6 * t + 0.4 * o;
  }
  function suggestEssay(profile, question) {
    let best = null;
    for (const e of (profile && profile.essays) || []) {
      if (!e || !e.answer) continue;
      const sc = similarity(question, e.question);
      if (!best || sc > best.score) best = Object.assign({}, e, { score: Math.round(sc * 100) / 100 });
    }
    return best && best.score >= 0.3 ? best : null;
  }
  /** 패널 [넣기]: 추천 답변을 자소서 칸에 (기관명·지원분야는 사용자가 고쳐야 함) */
  function insertEssay(i) {
    const e = essayRefs[i];
    if (!e || !e.suggest || !e.el.isConnected) return null;
    U.setText(e.el, e.suggest.answer);
    U.mark(e.el, 'filled');
    return e.suggest;
  }

  const LEVEL_OF_REGION = (r) => (/고등/.test(r) ? '고등학교' : /대학원/.test(r) ? '대학원(석사)' : /전문/.test(r) ? '대학교(2·3년)' : '대학교(4년)');
  const SKIP_COLS = new Set(['majorType', 'employed', 'category', 'bonus']); // 다른 값에서 정하는 칸 (프로필에 없는 칸)

  /** 지금 페이지에서 저장할 수 있는 값들: [{ id, label, section, target, value, shown }] */
  function collectLearn(doc, profile, opts) {
    const out = [];
    const seen = new Set();
    // opts.touched: 사용자가 직접 입력한 칸(WeakSet) — 자동 저장은 이 칸들만 (사이트가 미리 골라 둔 기본값은 저장 안 함)
    const touched = opts && opts.touched;
    const byUser = (els) => !touched || els.some((c) => touched.has(c)) || changedSinceStart(els);
    learnRefs.forEach((ref, i) => {
      if (!byUser(ref.controls)) return;
      if (ref.type === 'update') {
        // 자동으로 넣은 값을 사용자가 바꾼 칸 → 저장된 프로필 값과 다르면 '프로필도 바꿀까요?'
        const live = ref.controls.filter((c) => c.isConnected);
        if (!live.length) return;
        const now = snap(live);
        if (!now || now === ref.baseline) return; // 안 바꿨거나 지움 (지운 건 프로필에 반영 안 함)
        const m = ref.match;
        if (!inSchema(m)) return;
        if (m.list && (SKIP_COLS.has(m.col) || (!schemaField(m.list, m.col) && m.col !== 'period'))) return;
        const v = readForProfile(ref);
        if (v == null || v === '') return;
        const key = `u:${AA.scanner.keyStr(m)}`;
        if (seen.has(key)) return;
        seen.add(key);
        const cur = valueFor(profile || {}, m, {});
        const [sec, field] = m.list ? [m.list, m.col] : m.key.split('.');
        const conv = typeof v === 'object' ? null : (m.kind === 'date' ? ((isoDate(v) || {}).iso || v) : toSchemaOption(sec, field, v));
        if (conv != null && cur != null && typeof cur !== 'object' && U.norm(String(conv)) === U.norm(String(cur))) return; // 프로필과 같음
        const fmt = (x) => (x == null || x === '' ? '(없음)' : typeof x === 'object' ? (x.md || Object.values(x).filter(Boolean).join(' ~ ') || '(없음)') : String(x));
        out.push({ id: i, kind: 'update', update: true, label: ref.label, section: ref.section || '', target: AA.keyLabel(m), value: v, before: fmt(cur), after: fmt(conv != null ? conv : v), shown: `${fmt(cur)} → ${fmt(conv != null ? conv : v)}` });
        return;
      }
      if (ref.type === 'extra') {
        if (!ref.controls.some((c) => c.isConnected)) return;
        const v = extraValues(snap(ref.controls.filter((c) => c.isConnected))).join(' / ');
        if (!v || v.length > 300) return;
        const key = extraKey(ref.label);
        if (seen.has(`x:${key}`)) return;
        seen.add(`x:${key}`);
        const had = findExtra(profile, ref.label);
        if (had && extraValues(had.value).join(' / ') === v) return; // 이미 같은 답이 보관돼 있음
        if (had && polarity(v) !== null && polarity(v) === polarity(extraValues(had.value)[0])) return; // '미해당' ≈ '비대상(0점)'
        out.push({ id: i, kind: 'extra', update: !!had, label: ref.label, target: `[기타 답] ${U.clean(ref.label).slice(0, 30)}`, value: v, before: had ? had.value : '', after: v, shown: had ? `${had.value} → ${v}` : v, key });
        return;
      }
      const m = ref.match;
      if (!m || !inSchema(m) || (m.list && (SKIP_COLS.has(m.col) || (!schemaField(m.list, m.col) && m.col !== 'period')))) return;
      const v = readForProfile(ref);
      if (v == null || v === '') return;
      const key = `${AA.scanner.keyStr(m)}`;
      if (seen.has(key)) return;
      seen.add(key);
      const shown = typeof v === 'object' ? (v.md ? v.md : Object.values(v).filter(Boolean).join(' ~ ')) : v;
      // 이미 한 번 저장했으면 프로필에 값이 있음 → 같으면 빼고, 그 뒤 또 고쳤으면 '프로필 값 바꿈' 후보로
      const cur = valueFor(profile || {}, m, {});
      const [sec, field] = m.list ? [m.list, m.col] : m.key.split('.');
      if (typeof v === 'object') {
        if (v.md && profile && profile.basic && (profile.basic.birthMD === v.md || String(profile.basic.birth || '').slice(5) === v.md)) return;
        if (!v.md && cur && typeof cur === 'object' && JSON.stringify(Object.values(cur).filter(Boolean)) === JSON.stringify(Object.values(v).filter(Boolean))) return;
      } else if (cur != null && cur !== '' && typeof cur !== 'object') {
        const conv = m.kind === 'date' ? ((isoDate(v) || {}).iso || v) : toSchemaOption(sec, field, v);
        if (U.norm(String(conv)) === U.norm(String(cur))) return;
        out.push({ id: i, kind: 'update', update: true, label: ref.label, section: ref.section || '', target: AA.keyLabel(m), value: v, before: String(cur), after: String(conv), shown: `${cur} → ${conv}` });
        return;
      }
      out.push({ id: i, label: ref.label, section: ref.section || '', target: AA.keyLabel(m), value: v, shown });
    });
    // 자기소개서·경력기술서 등 직접 쓴 답변 (30자 이상, 이미 같은 답이 보관돼 있으면 제외)
    const saved = new Set(((profile && profile.essays) || []).map((e) => U.clean(e.answer)));
    essayRefs.forEach((e, i) => {
      const ans = String(e.el.value || '').trim();
      if (!e.el.isConnected || ans.length < 30 || saved.has(U.clean(ans)) || !byUser([e.el])) return;
      out.push({
        id: i, kind: 'essay', label: e.question, target: `[자소서] ${U.clean(e.question).slice(0, 28)}…`, shown: `${ans.length}자 — ${ans.slice(0, 40)}…`,
        value: { question: U.clean(e.question), answer: ans, limit: e.limit || null, org: U.clean(doc.title || '').slice(0, 80), site: doc.defaultView.location.hostname, savedAt: new Date().toISOString().slice(0, 10) },
      });
    });
    return out;
  }

  /** 고른 값들을 프로필의 빈 칸에 넣은 새 프로필 + 실제로 넣은 것 목록 */
  function applyLearn(profile, picks) {
    const p = JSON.parse(JSON.stringify(profile || {}));
    const done = [];
    let force = false; // '프로필도 바꾸기'를 고른 칸은 이미 있는 값도 바꿈
    const created = new Map(); // 이번에 새로 만든 반복 항목 (같은 행의 여러 칸이 한 항목으로 모이게)
    const setIf = (obj, key, val, label) => {
      if (val == null || String(val).trim() === '') return;
      if (!force && obj[key] != null && String(obj[key]).trim() !== '') return; // 이미 있으면 그대로
      if (force && String(obj[key] == null ? '' : obj[key]) === String(val)) return;
      obj[key] = val;
      done.push(label);
    };
    for (const pk of picks) {
      if (pk.kind === 'extra') {
        p.extra = p.extra || {};
        const core = coreKey(pk.label);
        for (const k of Object.keys(p.extra)) if (k !== pk.key && (p.extra[k].core || coreKey(p.extra[k].label)) === core) delete p.extra[k]; // 같은 항목의 예전 답은 지움
        p.extra[pk.key] = { label: U.clean(pk.label), core, value: pk.value, savedAt: new Date().toISOString().slice(0, 10) }; // 최신 답으로
        done.push(`기타 답 · ${pk.label.slice(0, 20)}`);
        continue;
      }
      if (pk.kind === 'essay') {
        p.essays = p.essays || [];
        if (!p.essays.some((e) => U.clean(e.answer) === U.clean(pk.value.answer))) {
          // 같은 지원서의 같은 문항이면 새 답으로 바꿈 (자동 저장이 쓰는 도중 여러 번 저장해도 하나만 남게)
          const same = p.essays.findIndex((e) => U.clean(e.question) === U.clean(pk.value.question) && (e.site || '') === (pk.value.site || '') && (e.org || '') === (pk.value.org || ''));
          if (same >= 0) p.essays[same] = pk.value;
          else p.essays.push(pk.value);
          done.push(`자소서 · ${pk.value.question.slice(0, 20)}`);
        }
        continue;
      }
      const ref = learnRefs[pk.id];
      if (!ref) continue;
      force = pk.kind === 'update';
      const m = ref.match;
      const v = pk.value;
      if (!m.list) {
        const [sec, field] = m.key.split('.');
        p[sec] = p[sec] || {};
        if (m.kind === 'period') { setIf(p[sec], 'startDate', v.startDate, `${ref.label} 시작`); setIf(p[sec], 'endDate', v.endDate, `${ref.label} 종료`); continue; }
        if (m.kind === 'address') { setIf(p[sec], 'zipcode', v.zipcode, '우편번호'); setIf(p[sec], 'address1', v.address1, '주소'); setIf(p[sec], 'address2', v.address2, '상세주소'); continue; }
        if (m.key === 'basic.birth' && v && v.md) { if (!p.basic.birth || force) setIf(p.basic, 'birthMD', v.md, '생일(월-일)'); continue; }
        setIf(p[sec], field, typeof v === 'object' ? null : toSchemaOption(sec, field, v), ref.label);
        continue;
      }
      // 반복 항목: 몇 번째 항목인지 맞춰서 (학력 영역이 고등학교/대학교/대학원이면 그 학력 중에서)
      const list = (p[m.list] = p[m.list] || []);
      const byLevel = m.list === 'education' && m.region && LEVEL_REGION.test(U.norm(m.region));
      const pool = byLevel ? list.filter((it) => levelMatches(m.region, it.level)) : list;
      const idx = m.index || 0;
      const ckey = `${m.list}|${byLevel ? U.norm(m.region) : ''}|${idx}`;
      let made = created.get(ckey);
      let item = made ? made.item : m.newRow ? null : pool[idx];
      if (!item && (m.newRow || idx >= pool.length)) {
        // 프로필에 아직 없는 항목 (처음 쓰는 사람의 첫 지원서, 빈 행·블록에 직접 입력) → 새 항목으로 추가
        made = { item: byLevel ? { level: LEVEL_OF_REGION(m.region) } : {}, at: pool.length, list: m.list };
        item = made.item;
        list.push(item);
        created.set(ckey, made);
      }
      if (!item) continue;
      // 같은 칸을 다시 저장할 때(다음 단계에서 또 '다음') 같은 항목을 가리키게 실제 번호로 바꿔 둠
      if (made) ref.match = Object.assign({}, m, { index: made.at, newRow: false });
      const where = `${AA.scanner.listTitle(m.list)} ${(made ? made.at : idx) + 1} · ${ref.label}`;
      if (m.kind === 'period') { setIf(item, 'startDate', v.startDate, `${where} 시작`); setIf(item, 'endDate', v.endDate, `${where} 종료`); continue; }
      if (m.kind === 'gpa') { setIf(item, 'gpa', v.gpa, where); setIf(item, 'gpaMax', v.gpaMax, `${where} 만점`); continue; }
      const val = typeof v === 'object' ? (v.iso || null) : (m.kind === 'date' ? ((isoDate(v) || {}).iso || v) : toSchemaOption(m.list, m.col, v));
      setIf(item, m.col, val, where);
    }
    // 새로 만든 항목이 이미 있는 항목과 같으면 빼기 (저장한 행이 다시 빈 행으로 잡히는 경우 등 — 중복 방지)
    for (const mk of created.values()) {
      const list = p[mk.list] || [];
      const keys = Object.keys(mk.item).filter((k) => String(mk.item[k] == null ? '' : mk.item[k]).trim() !== '');
      const same = (it) => keys.every((k) => U.norm(String(it[k] == null ? '' : it[k])) === U.norm(String(mk.item[k])));
      if (keys.some((k) => k !== 'level') && !list.some((it) => it !== mk.item && same(it))) continue;
      list.splice(list.indexOf(mk.item), 1);
      const prefix = `${AA.scanner.listTitle(mk.list)} ${mk.at + 1} · `;
      for (let i = done.length - 1; i >= 0; i--) if (done[i].startsWith(prefix)) done.splice(i, 1);
    }
    return { profile: p, done };
  }

  /** 프로필 저장소 (확장: 지금 쓰는 프로필 — shared/store.js, 테스트: AA.testHooks.profileStore) */
  const profileStore = {
    async get() {
      if (AA.testHooks && AA.testHooks.profileStore) return AA.testHooks.profileStore.get();
      return (await AA.store.active()).data || {};
    },
    async set(p) {
      if (AA.testHooks && AA.testHooks.profileStore) return AA.testHooks.profileStore.set(p);
      await AA.store.saveData(p);
    },
  };

  /** 패널에서 호출: 고른 항목 저장 → 저장한 항목 이름들 */
  async function saveLearn(picks) {
    const cur = await profileStore.get();
    const { profile, done } = applyLearn(cur, picks);
    if (done.length) {
      await profileStore.set(profile);
      if (AA.lastPayload) AA.lastPayload.profile = profile; // '채우고 다음 단계로'도 새 프로필로
    }
    return done;
  }

  AA.filler = { fill, blockers, snap, valueFor, parseDate, dateText, pickByText, splitPhone, blindSchool, itemsFor, collectLearn, applyLearn, saveLearn, insertEssay, similarity, coreKey, findExtra };
})(typeof window !== 'undefined' ? window : globalThis);
