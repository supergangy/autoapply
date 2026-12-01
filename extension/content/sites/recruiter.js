/**
 * 리크루터 (마이다스아이티 MRS2, *.recruiter.co.kr) — 한국고용정보원 등.
 * jQuery + 공통 템플릿(writeResumeTemplate.js)으로 공고마다 쓰는 항목만 그림. 구조 메모: sites/recruiter/README.md
 *
 * - 단계: 기본정보 → 경험/경력/교육사항 → 자격/시험 → 자기소개서 → 최종제출. 단계 이동(탭·'다음')은 폼 제출 = 저장
 * - 반복 항목: <div class="row loop" data-loop="license"> 안에 칸들 + 아이콘 버튼(추가 data-button=add / 삭제 / 초기화)
 * - 자격증·학교·학과·외국어시험: <div class="search"> 안 input[type=search][data-type] 에 키워드 + Enter →
 *   바로 아래 ul.searchResultList > button[data-code][title=이름] 목록. 없으면 "키워드(으)로 등록하기" 버튼 (외국어시험은 없음)
 *   고르면 숨은 칸(…licenseName / …licenseCode)에 들어가고 발급기관 등 잠겨 있던 칸이 열림
 * - 날짜: input.date[data-dates="…:YMD"] 형식 2024.05.12 (YM이면 2024.05)
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  const U = AA.util;

  const isSearchBox = (el) => el.tagName === 'INPUT' && el.type === 'search' && !!el.getAttribute('data-type') && !!el.closest('div.search');
  // 검색으로 고른 값이 들어가는 숨은 칸 (같은 div.span 안)
  const hiddenNameOf = (el) => {
    const wrap = el.closest('div.span') || el.closest('[data-loop]');
    return wrap && wrap.querySelector('input[type=hidden][name$="Name"]');
  };

  function pressEnter(el) {
    const W = el.ownerDocument.defaultView;
    for (const type of ['keydown', 'keypress', 'keyup']) {
      el.dispatchEvent(new W.KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    }
  }

  // 추가질문 중 '확인했습니다/동의/서약/자격요건 해당' 같은 질문 (직접 고름)
  const CONSENT_Q = /확인|동의|서약|자격\s*요건|결격|기재하지|않겠|하였|합니다|임용\s*제한/;

  const baseName = (s) => String(s).replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*\d+\s*(급|단계|레벨|level)\s*$/i, '').trim();

  async function pick(el, value, ctx, H) {
    const q = String(value).trim();
    if (!q) return H.fail('novalue');
    const hidden = hiddenNameOf(el);
    const wants = [q, ...(ctx.alts || [])].map(H.looseNorm).filter(Boolean);
    if (hidden && hidden.value) {
      return wants.includes(H.looseNorm(hidden.value))
        ? { status: 'kept', note: '이미 같은 값' }
        : { status: 'kept', note: `이미 '${hidden.value}' 선택됨 — 바꾸려면 직접` };
    }
    const wrap = el.closest('div.search');
    const choose = (btns) => {
      const cands = btns.map((b) => ({ b, name: b.getAttribute('title') || U.textOf(b) }));
      const exact = cands.find((c) => wants.includes(H.looseNorm(c.name)));
      if (exact) return { hit: exact };
      const loose = cands.filter((c) => {
        const m = c.name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
        return !!m && (wants.includes(H.looseNorm(m[1])) || wants.includes(H.looseNorm(m[2])));
      });
      return loose.length === 1 ? { hit: loose[0], loose: true } : {};
    };
    const seen = [];
    const queries = [...new Set([q.replace(/\s+/g, ''), q, baseName(q)])].filter((x) => x.length >= 1);
    if (el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    for (const qq of queries) {
      el.focus();
      U.typeText(el, qq);
      pressEnter(el);
      const found = await H.waitFor(() => {
        const btns = Array.from(wrap.querySelectorAll('ul.searchResultList button[data-code]'));
        if (!btns.length) return wrap.querySelector('div.noResult') ? { none: true } : null;
        btns.forEach((b) => { const n = b.getAttribute('title'); if (n && !seen.includes(n)) seen.push(n); });
        const r = choose(btns);
        return r.hit ? r : { none: true };
      }, 3000, 100);
      if (found && found.hit) {
        found.hit.b.click();
        await H.waitFor(() => (hidden && hidden.value ? true : null), 2000, 50);
        ctx.mark(el.closest('div.span') || el);
        const got = hidden ? hidden.value : found.hit.name;
        return H.ok(got, found.loose ? `검색 결과 '${found.hit.name}' 선택 (표기가 달라 확인 필요)` : '검색 목록에서 선택');
      }
    }
    // 목록에 없음: "직접 등록하기"가 있으면 원래 이름으로 등록 (외국어시험은 없음)
    el.focus();
    U.typeText(el, q);
    pressEnter(el);
    const reg = await H.waitFor(() => wrap.querySelector('button.registKeyword'), 1500, 100);
    if (reg) {
      reg.click();
      await H.waitFor(() => (hidden && hidden.value ? true : null), 2000, 50);
      ctx.mark(el.closest('div.span') || el);
      return H.ok(hidden ? hidden.value : q, `검색 목록에 없어 '${q}'(으)로 직접 등록${seen.length ? ` (목록: ${seen.slice(0, 3).join(', ')})` : ''} — 확인 필요`);
    }
    U.typeText(el, '');
    return H.fail('nomatch', `검색 목록에 '${q}' 없음${seen.length ? ` (목록: ${seen.slice(0, 3).join(', ')})` : ''} — 직접 검색해 선택`);
  }

  // 공통 템플릿(writeResumeTemplate.js)의 반복 칸 이름 → 프로필 항목. 이름이 정해져 있어 라벨 추측보다 정확함
  const D_ = 'date';
  const FIELD_MAP = {
    career: { careerCriteriaCodeSn: ['careers', 'type', 'choice'], company: ['careers', 'company'], workingStatusCode: ['careers', 'employed', 'choice'],
      entranceDate: ['careers', 'startDate', D_], leavingDate: ['careers', 'endDate', D_], department: ['careers', 'dept'], position: ['careers', 'position'],
      assignedTask: ['careers', 'duty'], retirementReason: ['careers', 'reason'] },
    ncsCareer: { employmentTypeCode: ['careers', 'type', 'choice'], company: ['careers', 'company'], startDate: ['careers', 'startDate', D_], endDate: ['careers', 'endDate', D_],
      department: ['careers', 'dept'], position: ['careers', 'position'], assignedTask: ['careers', 'duty'], retirementReason: ['careers', 'reason'] },
    education: { educationName: ['training', 'name'], organization: ['training', 'institution'], startDate: ['training', 'startDate', D_], endDate: ['training', 'endDate', D_],
      time: ['training', 'hours'], comment: ['training', 'content'] },
    ncsJobEdu: { organization: ['training', 'institution'], startDate: ['training', 'startDate', D_], endDate: ['training', 'endDate', D_], time: ['training', 'hours'], contents: ['training', 'content'] },
    ncsAcademyEdu: { credit: ['courses', 'credits'], contents: ['courses', 'content'] },
    license: { organization: ['certificates', 'issuer'], registNumber: ['certificates', 'number'], acquireDate: ['certificates', 'date', D_] },
    ncsLicense: { organization: ['certificates', 'issuer'], registNumber: ['certificates', 'number'], acquireDate: ['certificates', 'date', D_] },
    foreignExam: { registNumber: ['languages', 'number'], examDate: ['languages', 'date', D_], score: ['languages', 'score'] },
    activity: { organization: ['experiences', 'org'], role: ['experiences', 'role'], startDate: ['experiences', 'startDate', D_], endDate: ['experiences', 'endDate', D_], contents: ['experiences', 'content'] },
    award: { awardName: ['awards', 'name'], organization: ['awards', 'issuer'], awardDate: ['awards', 'date', D_], comment: ['awards', 'content'] },
  };
  function mapControl(el) {
    const m = String(el.name || '').match(/^([A-Za-z]+)\[(\d+)\]\.([A-Za-z]+)$/);
    if (!m || !FIELD_MAP[m[1]] || !FIELD_MAP[m[1]][m[3]]) return null;
    const [list, col, kind] = FIELD_MAP[m[1]][m[3]];
    return { list, col, kind: kind || (el.tagName === 'SELECT' || U.isRadio(el) ? 'choice' : 'text'), index: +m[2], fixedIndex: true };
  }

  // ───────────────────────── 새 화면 (/v1/applicant/resume-form, React) ─────────────────────────
  // 2026-11-30 kumc.recruiter.co.kr 공고 270212에서 확인. 칸 name = react-hook-form 경로 (basicInfoGroupAnswers.chineseName 등)
  // - 병역구분: 버튼 묶음(비대상/군필/미필/면제/복무중, 첫 버튼이 기본값). 고르기 전엔 아래 칸이 잠김
  // - 계급·제대구분·군별: 자체 드롭다운 (button → #dropdown-body li button[value])
  // - 복무기간: name 없는 날짜칸 두 개 (입대일/제대일, YYYY.MM) — 글자 입력 후 focusout으로 반영됨
  // - 주소: 우편번호·주소 칸이 잠겨 있고 '주소입력' 창(도로명주소 검색)으로만 넣음. 두 번째부터 '상동' 버튼
  const isV1 = (doc) => !!doc.querySelector('[data-review-key]') && !!doc.querySelector('input[name*="GroupAnswers."],input[name*="GroupResumeItemAnswers."]');
  const btnText = (b) => U.clean(U.textOf(b));
  const findBtn = (root, text) => Array.from(root.querySelectorAll('button')).find((b) => btnText(b) === text);
  const V1_ADDR = /^addressGroupResumeItemAnswers\./;

  // 항목 묶음(제목 p + 본문)까지 올라감
  function fieldBox(el) {
    for (let n = el; n && n !== el.ownerDocument.body; n = n.parentElement) {
      const t = n.querySelector(':scope > div > p');
      if (t && n.contains(el) && !t.contains(el)) return { box: n, title: btnText(t) };
    }
    return { box: el.parentElement, title: '' };
  }

  // 칸에서 라벨을 못 찾을 때: 항목 묶음의 제목 (생년월일 날짜칸·성별 라디오는 제목이 6단계 이상 위에 있음)
  function labelFallback(el) {
    if (!el.closest('[data-review-key]')) return null;
    for (let n = el; n && n !== el.ownerDocument.body; n = n.parentElement) {
      const t = n.querySelector(':scope > div > p');
      if (t && !t.contains(el)) return [{ el: t, text: btnText(t) }];
    }
    return null;
  }
  // '현주소와' / '주민등록지와' — 받침 따라 와/과
  const wa = (w) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? `${w}과` : `${w}와`; };

  function v1Date(v, H) {
    const p = H.parseDate(v);
    if (!p || !p.y || !p.m) return '';
    return [p.y, p.m, p.d || '01'].join('.');
  }

  // 자체 드롭다운 하나 열어서 선택지 읽기 (닫힌 상태로 돌려놓음)
  async function ddOptions(trigger, H) {
    trigger.click();
    const body = await H.waitFor(() => trigger.parentElement.querySelector('#dropdown-body'), 1500, 50);
    if (!body) return { body: null, opts: [] };
    const opts = Array.from(body.querySelectorAll('li button[value]'))
      .filter((b) => !/선택안함/.test(b.value))
      .map((b) => ({ el: b, text: btnText(b), value: b.value }));
    return { body, opts };
  }
  const closeDd = async (trigger, H) => { if (trigger.parentElement.querySelector('#dropdown-body')) { trigger.click(); await H.sleep(120); } };

  const DD_KIND = [
    { key: 'rank', name: '계급', ph: /계급/, opt: /병장|상병|하사|중위/ },
    { key: 'dischargeType', name: '제대구분', ph: /제대|전역/, opt: /만기제대|의가사|소집해제/ },
    { key: 'branch', name: '군별', ph: /군별|군종/, opt: /육군|공군|해병/ },
  ];

  async function v1Military(doc, profile, H) {
    const out = [];
    const mil = profile.military || {};
    const tabsBtn = Array.from(doc.querySelectorAll('li > button')).find((b) => btnText(b) === '군필');
    if (!tabsBtn) return out;
    const tabs = Array.from(tabsBtn.closest('li').parentElement.querySelectorAll(':scope > li > button'));
    const { box, title } = fieldBox(tabsBtn);
    box.setAttribute('data-aa-ignore', 'recruiter-v1'); // 날짜·면제사유 칸은 여기서 채움
    const section = '병역';
    const label = title || '병역';
    const isOn = (b) => !!(b.style.color || /white/.test(b.style.backgroundColor));
    const cur = () => tabs.find(isOn);
    const before = cur() ? btnText(cur()) : '';

    // 1) 병역구분
    const st = { label: `${label} (구분)`, section, target: '병역구분', controls: tabs, before, note: '' };
    if (!U.clean(mil.status)) Object.assign(st, { status: 'novalue', note: '프로필에 값 없음' });
    else {
      const hit = H.pickByText(tabs.map((el) => ({ el, text: btnText(el), value: btnText(el) })), mil.status, 'choice');
      if (!hit) Object.assign(st, { status: 'nomatch', note: `'${mil.status}' 버튼 없음 (${tabs.map(btnText).join('/')})` });
      else if (cur() === hit.el) Object.assign(st, { status: 'kept', note: '이미 같은 값' });
      else if (cur() && cur() !== tabs[0] && !H.overwrite) Object.assign(st, { status: 'kept', note: `이미 '${before}' 선택됨 — 바꾸려면 직접` });
      else {
        hit.el.click();
        await H.sleep(250);
        if (cur() === hit.el) { H.mark(hit.el); Object.assign(st, { status: 'filled', value: hit.text }); }
        else Object.assign(st, { status: 'error', note: '버튼을 눌렀지만 선택되지 않음' });
      }
    }
    st.after = cur() ? btnText(cur()) : '';
    out.push(st);
    const status = st.after;

    // 2) 면제사유 (면제일 때만 보이는 글자칸)
    if (status === '면제') {
      const t = Array.from(box.querySelectorAll('input[type=text],textarea')).find((el) => el.name && !U.isDisabled(el));
      if (t) {
        const e = { label: '면제사유', section, target: '면제사유', controls: [t], before: t.value };
        if (t.value && !H.overwrite) Object.assign(e, { status: 'kept', note: '이미 입력돼 있어 유지' });
        else if (!U.clean(mil.exemptionReason)) Object.assign(e, { status: 'novalue', note: '프로필에 값 없음' });
        else { U.setText(t, mil.exemptionReason); H.mark(t); Object.assign(e, { status: 'filled', value: mil.exemptionReason }); }
        e.after = t.value;
        out.push(e);
      }
      return out;
    }
    if (!/군필|복무중/.test(status)) return out; // 비대상·미필: 아래 칸은 사이트가 잠가 둠

    // 3) 복무기간 (입대일 / 제대일)
    const dates = Array.from(box.querySelectorAll('input[type=text]')).filter((el) => !el.name);
    [[0, 'startDate', '입대일'], [1, 'endDate', '제대일']].forEach(([i, key, nm]) => {
      const el = dates[i];
      if (!el) return;
      const e = { label: el.getAttribute('placeholder') || nm, section, target: nm, controls: [el], before: el.value, note: '' };
      const v = v1Date(mil[key], H);
      if (U.isDisabled(el)) Object.assign(e, { status: 'inactive', note: '사이트가 잠가 둔 칸 (해당 없음)' });
      else if (el.value && !H.overwrite) Object.assign(e, { status: 'kept', note: '이미 입력돼 있어 유지' });
      else if (!v) Object.assign(e, { status: 'novalue', note: '프로필에 값 없음' });
      else { el.focus(); U.setText(el, v); H.mark(el); Object.assign(e, { status: 'filled', value: v }); }
      e.after = el.value;
      out.push(e);
    });
    await H.sleep(150);

    // 4) 계급·제대구분·군별 드롭다운
    const triggers = Array.from(box.querySelectorAll('.ats-group > button')).filter((b) => !b.closest('#dropdown-body'));
    for (const trg of triggers) {
      const shown = btnText(trg);
      const empty = /선택해\s*주세요/.test(shown);
      // 이미 골라진 드롭다운은 열지 않음 (다시 채울 때 사용자가 쓰는 화면을 건드리지 않게)
      if (!empty && !H.overwrite) continue;
      let kind = empty ? DD_KIND.find((k) => k.ph.test(shown)) : null;
      let opened = null;
      if (!kind && !trg.disabled) {
        opened = await ddOptions(trg, H);
        kind = DD_KIND.find((k) => opened.opts.some((o) => k.opt.test(o.text)));
      }
      if (!kind) { if (opened) await closeDd(trg, H); continue; }
      const e = { label: kind.name, section, target: kind.name, controls: [trg], before: empty ? '' : shown };
      const want = mil[kind.key];
      if (trg.disabled) Object.assign(e, { status: 'inactive', note: '사이트가 잠가 둔 칸 (해당 없음)' });
      else if (!empty && !H.overwrite) Object.assign(e, { status: 'kept', note: '이미 선택돼 있어 유지' });
      else if (!U.clean(want)) Object.assign(e, { status: 'novalue', note: '프로필에 값 없음' });
      else {
        if (!opened) opened = await ddOptions(trg, H);
        const hit = H.pickByText(opened.opts, want, 'choice');
        if (!hit) Object.assign(e, { status: 'nomatch', note: `'${want}' 선택지 없음 (${opened.opts.slice(0, 6).map((o) => o.text).join(', ')}…)` });
        else {
          hit.el.click();
          await H.sleep(150);
          opened = null;
          if (btnText(trg) === hit.text) { H.mark(trg); Object.assign(e, { status: 'filled', value: hit.text, note: U.norm(hit.text) !== U.norm(want) ? `'${want}' → '${hit.text}'` : '' }); }
          else Object.assign(e, { status: 'error', note: '선택했지만 반영되지 않음' });
        }
      }
      if (opened) await closeDd(trg, H);
      e.after = /선택해\s*주세요/.test(btnText(trg)) ? '' : btnText(trg);
      out.push(e);
    }
    return out;
  }

  // 도로명주소 비교용: 괄호(동·건물명)·공백 빼고 시도 이름 줄임
  const SIDO = [[/서울특별시/, '서울'], [/부산광역시/, '부산'], [/대구광역시/, '대구'], [/인천광역시/, '인천'], [/광주광역시/, '광주'], [/대전광역시/, '대전'],
    [/울산광역시/, '울산'], [/세종특별자치시/, '세종'], [/경기도/, '경기'], [/강원(특별자치)?도/, '강원'], [/충청북도/, '충북'], [/충청남도/, '충남'],
    [/전(라|북특별자치)북도|전북특별자치도/, '전북'], [/전라남도/, '전남'], [/경상북도/, '경북'], [/경상남도/, '경남'], [/제주(특별자치)?도/, '제주']];
  const addrKey = (s) => {
    let t = String(s || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '');
    for (const [re, short] of SIDO) t = t.replace(re, short);
    return t;
  };

  async function searchAddress(doc, block, b, H) {
    const open = findBtn(block, '주소입력');
    if (!open) return H.fail('unsupported', "'주소입력' 버튼 없음");
    open.click();
    const dlg = await H.waitFor(() => Array.from(doc.querySelectorAll('[role=document]')).find((d) => findBtn(d, '취소') && d.querySelector('input')), 2000, 50);
    if (!dlg) return H.fail('error', '주소 검색 창이 안 열림');
    const cancel = async (st, note) => { const c = findBtn(dlg, '취소'); if (c) c.click(); await H.sleep(150); return H.fail(st, note); };
    const q = String(b.address1).replace(/\([^)]*\)/g, '').trim();
    const inp = dlg.querySelector('input');
    U.typeText(inp, q);
    inp.dispatchEvent(new (doc.defaultView.KeyboardEvent)('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    const lis = await H.waitFor(() => {
      const l = Array.from(dlg.querySelectorAll('li')).filter((li) => li.querySelector('p'));
      if (l.length) return l;
      return /검색결과가\s*없/.test(dlg.textContent) ? [] : null;
    }, 5000, 100);
    if (!lis || !lis.length) return cancel('nomatch', `주소 검색 결과 없음: '${q}' — 직접 검색해 선택`);
    const want = addrKey(b.address1);
    const rows = lis.map((li) => ({ li, texts: Array.from(li.querySelectorAll('p')).map(btnText) }));
    let row = rows.find((r) => r.texts.some((t) => addrKey(t) === want));
    let note = '';
    if (!row && rows.length === 1) { row = rows[0]; note = `검색 결과 '${row.texts[0]}' 선택 — 확인 필요`; }
    if (!row) return cancel('nomatch', `검색 결과 ${rows.length}개 중 같은 주소 없음 (예: ${rows[0].texts[0]}) — 직접 검색해 선택`);
    row.li.click();
    const det = await H.waitFor(() => Array.from(dlg.querySelectorAll('input')).find((i) => /상세/.test(i.placeholder || '')), 1500, 50);
    if (det && b.address2) U.typeText(det, b.address2);
    const okBtn = findBtn(dlg, '확인');
    if (!okBtn) return cancel('error', "'확인' 버튼 없음");
    okBtn.click();
    await H.waitFor(() => (dlg.isConnected ? null : true), 1500, 50);
    return { status: 'filled', value: '', note };
  }

  async function v1Address(doc, profile, H) {
    const out = [];
    const b = profile.basic || {};
    const zips = Array.from(doc.querySelectorAll('input[name$=".zipCode"]')).filter((el) => V1_ADDR.test(el.name));
    let first = null;
    for (const zip of zips) {
      const base = zip.name.replace(/\.zipCode$/, '');
      const kind = base.split('.').pop();
      const get = (n) => doc.querySelector(`input[name="${base}.${n}"]`);
      const cs = [zip, get('address'), get('detailAddress')].filter(Boolean);
      const now = () => U.clean(cs.map((c) => c.value).filter(Boolean).join(' '));
      let block = zip;
      while (block && !findBtn(block, '주소입력')) block = block.parentElement;
      const { title } = fieldBox(zip);
      const e = { label: title || '주소', section: '주소', target: '주소', controls: cs, before: now() };
      if (!block) Object.assign(e, { status: 'unsupported', note: "'주소입력' 버튼을 못 찾음" });
      else if (!/^(currentAddress|residentAddress)$/.test(kind)) Object.assign(e, { status: 'novalue', note: `${title || kind}은(는) 프로필에 따로 없음 — 직접 입력` });
      else if (zip.value && !H.overwrite) Object.assign(e, { status: 'kept', note: '이미 입력돼 있어 유지' });
      else if (!U.clean(b.address1)) Object.assign(e, { status: 'novalue', note: '프로필에 값 없음' });
      else if (first && first.zip.value && findBtn(block, '상동')) {
        // 두 번째 주소(주민등록지 등): '상동'으로 첫 주소 복사
        findBtn(block, '상동').click();
        await H.waitFor(() => (zip.value ? true : null), 1500, 50);
        Object.assign(e, zip.value ? { status: 'filled', value: now(), note: `${wa(first.title)} 같게 (상동) — 다르면 직접 고치기` } : { status: 'error', note: "'상동'을 눌렀지만 복사되지 않음" });
      } else {
        Object.assign(e, await searchAddress(doc, block, b, H));
        await H.sleep(150);
        if (e.status === 'filled') {
          e.value = now();
          if (!zip.value) Object.assign(e, { status: 'error', note: '주소를 골랐지만 칸에 들어가지 않음' });
          else if (b.zipcode && U.digits(b.zipcode) !== U.digits(zip.value)) e.note = [e.note, `우편번호가 프로필(${b.zipcode})과 다름 (${zip.value}) — 확인 필요`].filter(Boolean).join(' / ');
        }
      }
      if (e.status === 'filled') cs.forEach((c) => H.mark(c));
      e.after = now();
      out.push(e);
      if (!first) first = { status: e.status, zip, title: title || '현주소' };
    }
    return out;
  }

  async function customFill(doc, profile, H) {
    if (!isV1(doc)) return [];
    return [...(await v1Military(doc, profile, H)), ...(await v1Address(doc, profile, H))];
  }

  AA.registerAdapter({
    id: 'recruiter',
    name: '리크루터(마이다스)',
    host: /(^|\.)recruiter\.co\.kr$/i,
    // 검색칸(type=search)은 원래 분석에서 빼지만, 여기선 값을 고르는 칸
    allowControl: isSearchBox,
    picker: isSearchBox,
    pick,
    mapControl,
    // 검색칸 자체는 고른 뒤 비워짐 → 결과 확인용 값은 숨은 이름 칸에서
    snapValue: (el) => (isSearchBox(el) ? ((hiddenNameOf(el) || {}).value || '') : null),
    // 지원분야(분야·직무)와 '추가질문' 중 확인·서약(자격요건 해당·임용조건 확인·블라인드 서약)은 직접.
    // 같은 추가질문이라도 '한국사능력검정시험 (최대 1개 선택)'처럼 답을 고르는 질문은 일반 칸 (이전 답 기억·재사용)
    consentControl: (el) => {
      const n = el.name || '';
      if (/^applySector\[/.test(n)) return { label: '지원분야 (분야·직무) — 직접 선택' };
      if (/^additionalInfo\[\d+\]\.(selectedItem|textInput)$/.test(n)) {
        const q = el.closest('.row');
        const full = q ? U.textOf(q.querySelector('.title') || q) : '';
        if (!CONSENT_Q.test(full)) return null;
        return { label: `추가질문 — ${full.slice(0, 40) || '직접 확인'}` };
      }
      return null;
    },
    // 추가질문 '여러 개 중 고르기'(드롭다운 안 체크박스): 메뉴가 접혀 있어 안 보여도 채울 수 있는 칸
    forceVisible: (el) => {
      if (!U.isCheckbox(el) || !el.closest('.dropdown-menu')) return false;
      const dd = el.closest('[data-dropdown]');
      const btn = dd && dd.querySelector(':scope > button');
      return !!(btn && U.isVisible(btn));
    },
    // 추가질문 체크박스들은 질문 하나로 묶음 (라벨 = 질문 글자)
    groupControl: (el) => {
      if (!U.isCheckbox(el) || !/^additionalInfo\[\d+\]\.selectedItem$/.test(el.name || '')) return null;
      const row = el.closest('.row');
      const title = row && row.querySelector('.title');
      return title ? { key: el.name, label: U.clean(U.textOf(title)), required: title.classList.contains('required') } : null;
    },
    // 고른 답 표시(칩)의 체크박스는 화면용 복사본 (name 없음)
    // 새 화면(v1) 주소 칸은 customFill이 '주소입력' 창으로 채움
    ignoreControl: (el) => !!el.closest('label.selectedCheckbox') || (!el.name && el.hasAttribute('data-name')) || V1_ADDR.test(el.name || ''),
    customFill,
    labelFallback,
    // 날짜: data-dates="…:YMD" → 2024.05.12, ":YM" → 2024.05
    dateFormat: (el) => {
      const d = el.getAttribute('data-dates') || '';
      if (/:YMD(\s|$)/i.test(d)) return { sep: '.', day: true };
      if (/:YM(\s|$)/i.test(d)) return { sep: '.', day: false };
      return el.classList.contains('date') ? { sep: '.', day: true } : null;
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
