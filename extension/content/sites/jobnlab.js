/**
 * 잡앤피플랩 (JOB&PEOPLE LAB, *.jobnlab.co.kr) — 국립한국문학관(nmkl) 등.
 * ASP.NET + jQuery, 서버에서 그린 표 기반 지원서. 구조 메모: sites/jobnlab/README.md
 *
 * 특징
 * - 반복 항목은 <tbody item-code="2SC01"> 안의 <tr row-data-each="on" row-data-no="2SC011">.
 *   행의 '키' 칸(row-data-key=on: 학력구분·회사명·자격증명 등)을 채워야 나머지 칸이 열린다(readonly 해제).
 *   → 키 칸이 행의 첫 칸이라 왼쪽부터 채우면 됨. readonly여도 값은 폼으로 전송된다.
 * - 날짜칸은 readonly + jQuery UI datepicker(yy-mm-dd) → 값을 직접 넣는다.
 * - 학교명·전공명·자격증명은 별도 창(window.open) 검색 팝업 → 같은 검색을 직접 요청해 코드를 찾고,
 *   팝업의 '등록' 버튼과 같은 사이트 함수(setLicenseItemValue 등)로 넣는다.
 * - 셀렉트는 투명한 <select> 위에 글자 <span>을 덮은 형태(.selectbox). change 이벤트로 글자가 갱신된다.
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  const U = AA.util;

  // 별도 창 검색: 칸 이름 → 검색 주소 / 코드 칸 / 팝업이 호출하는 사이트 함수
  const SEARCH = {
    LicenseName: { path: '/Application/SearchLicense/', code: 'LicenseCode', setter: 'setLicenseItemValue', what: '자격증' },
    SchoolName: { path: '/Application/SearchSchool/', code: 'SchoolNameCode', setter: 'setSchoolItemValue', school: true, what: '학교' },
    SchoolMajor: { path: '/Application/SearchMajor/', code: 'SchoolMajorCode', setter: 'setMajorItemValue', school: true, cate: 'major', what: '전공' },
    SchoolMajorDouble: { path: '/Application/SearchMajor/', code: 'SchoolMajorDoubleCode', setter: 'setMajorItemValue', school: true, cate: 'majordouble', what: '복수전공' },
    SchoolMinor: { path: '/Application/SearchMajor/', code: 'SchoolMinorCode', setter: 'setMajorItemValue', school: true, cate: 'minor', what: '부전공' },
  };

  // 응시자격 체크박스: 본인이 자격을 확인하고 직접 체크 (자동 체크 금지). 사이트 검증: 공통·직무별은 모두, 직급별은 1개 이상
  const QUAL = {
    QualCommByRecruitId: { label: '응시자격 — 공통자격 (모두 체크)', all: true },
    QualNessByApplyField: { label: '응시자격 — 직무별 자격 (모두 체크)', all: true },
    QualEtcByApplyField: { label: '응시자격 — 직급별 자격 (1개 이상 체크)', all: false },
  };

  // 사용자가 직접 정하는 칸 (공고 선택은 바꾸면 페이지가 새로 로드됨)
  const USER_ONLY = /^(RecruitId|ApplyField\d*)$/;
  const isDateInput = (el) => /date/i.test(el.getAttribute('row-data-type') || '') || el.classList.contains('hasDatepicker');
  const isAddress = (el) => /^(ZipCode|Address)\d*$/i.test(el.name || '');

  /** 같은 사이트로만 요청 (검색어 = 프로필의 학교·전공·자격증 이름) */
  async function fetchText(doc, url, init) {
    if (AA.testHooks && AA.testHooks.fetchText) return AA.testHooks.fetchText(url, init);
    if (new URL(url).origin !== doc.location.origin) throw new Error('다른 사이트 주소');
    const res = await fetch(url, Object.assign({ credentials: 'same-origin' }, init || {}));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  }

  /** 검색 팝업 페이지를 열어 검색 → [{code, name, org}] */
  async function searchList(doc, url, q) {
    const page = new DOMParser().parseFromString(await fetchText(doc, url), 'text/html');
    const f = page.querySelector('form[name="seachFrm"]') || page.forms[0];
    if (!f || !f.querySelector('[name="searchtext"]')) throw new Error('검색창 구조가 다름');
    const body = new URLSearchParams();
    for (const e of f.elements) if (e.name) body.append(e.name, e.name === 'searchtext' ? q : e.value);
    const action = new URL(f.getAttribute('action') || url, url).href;
    const html = await fetchText(doc, action, {
      method: 'POST',
      body: body.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    const res = new DOMParser().parseFromString(html, 'text/html');
    const out = [];
    for (const a of res.querySelectorAll('[onclick*="setSelectedView"]')) {
      const m = (a.getAttribute('onclick') || '').match(/setSelectedView\('([^']*)'\)/);
      if (!m) continue;
      const [code, name, org] = m[1].split('|');
      if (code && name) out.push({ code, name: name.trim(), org: (org || '').trim() });
    }
    return out;
  }

  /** 팝업의 '등록'과 같은 사이트 함수를 페이지에서 실행 (행 활성화·달력까지 사이트가 처리) */
  function callPage(doc, fn, args) {
    try {
      const s = doc.createElement('script');
      const json = JSON.stringify(args).replace(/</g, '\\u003c');
      s.textContent = `(function(){try{var f=window[${JSON.stringify(fn)}];if(typeof f==='function')f.apply(null,${json});}catch(e){}})();`;
      (doc.head || doc.documentElement).appendChild(s);
      s.remove();
    } catch (e) { /* CSP 등으로 막히면 아래에서 직접 넣음 */ }
  }

  /** '컴퓨터활용능력 1급' → '컴퓨터활용능력', 'SQLD(SQL개발자)' → 'SQLD' */
  const baseName = (s) => String(s).replace(/\([^)]*\)\s*$/, '').replace(/\s*\d+\s*(급|단계|레벨|level)\s*$/i, '').trim();

  /**
   * 검색 결과에서 고르기: 이름이 같으면 그것.
   * 아니면 괄호 표기만 다른 것(SQLD ↔ 'SQLD(SQL개발자)', 학교 ↔ '…(서울캠퍼스)')이 딱 하나일 때만 고름. 여러 개면 직접 선택.
   */
  function choose(list, wants, H) {
    const exact = list.find((x) => wants.includes(H.looseNorm(x.name)));
    if (exact) return { hit: exact };
    const loose = list.filter((x) => {
      const m = x.name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
      if (!m) return false;
      return wants.includes(H.looseNorm(m[1])) || wants.includes(H.looseNorm(m[2]));
    });
    if (loose.length === 1) return { hit: loose[0], loose: true };
    if (loose.length > 1) return { ambiguous: loose };
    return {};
  }

  async function pick(el, value, ctx, H) {
    const spec = SEARCH[el.name];
    const doc = el.ownerDocument;
    const tr = el.closest('[row-data-no]');
    if (!spec || !tr) return H.fail('nomatch', '검색 칸 구조가 다름 — 직접 선택');
    const rDNo = tr.getAttribute('row-data-no');
    const params = new URLSearchParams();
    if (spec.cate) params.set('cate', spec.cate);
    params.set('rDNo', rDNo);
    if (spec.school) {
      const sc = (tr.querySelector('select[name="SchoolCode"]') || {}).value || '';
      if (!sc) return H.fail('nomatch', '학력 구분을 먼저 골라야 검색 가능');
      params.set('schoolCode', sc);
    }
    const q = String(value).trim();
    if (q.length < 2) return H.fail('nomatch', '검색어가 너무 짧음 — 직접 선택');

    // 사이트 검색은 글자 그대로 찾음: '컴퓨터활용능력 1급'(띄어쓰기) → 0건, '컴퓨터활용능력1급' → 1건.
    // 원래 이름 → 띄어쓰기 뺀 이름 → 등급·괄호 뺀 이름 순서로 찾는다.
    const queries = [...new Set([q, q.replace(/\s+/g, ''), baseName(q)])].filter((x) => x.length >= 2);
    const wants = [q, ...(ctx.alts || [])].map(H.looseNorm).filter(Boolean);
    const url = new URL(`${spec.path}?${params}`, doc.location.href).href;
    let hit = null;
    let note = `${spec.what} 검색에서 선택`;
    const seen = [];
    for (const qq of queries) {
      let list;
      try {
        list = await searchList(doc, url, qq);
      } catch (e) {
        return H.fail('nomatch', `${spec.what} 검색 실패(${e.message}) — 칸을 눌러 직접 검색`);
      }
      list.forEach((x) => { if (!seen.some((s) => s.code === x.code)) seen.push(x); });
      const r = choose(list, wants, H);
      if (r.ambiguous) return H.fail('nomatch', `검색 결과가 여러 개(${r.ambiguous.map((x) => x.name).join(', ')}) — 칸을 눌러 직접 선택`);
      if (r.hit) {
        hit = r.hit;
        if (r.loose) note = `검색 결과 '${hit.name}' 선택 (표기가 달라 확인 필요)`;
        break;
      }
    }
    if (!hit) {
      const near = seen.slice(0, 3).map((x) => x.name).join(', ');
      return H.fail('nomatch', `${spec.what} 검색 목록에 '${q}' 없음${near ? ` (비슷한 것: ${near})` : ''} — 칸을 눌러 직접 선택`);
    }

    // 1) 사이트 함수로 등록 (팝업에서 '등록'을 누른 것과 같음)
    const val = (n) => ((tr.querySelector(`[name="${n}"]`) || {}).value || '');
    let args;
    if (spec.setter === 'setLicenseItemValue') {
      // 발급기관: 이미 적힌 값 → 프로필 값(현재 기관명) → 사이트 목록 값(옛 이름일 수 있음) 순
      const org = val('LicenseOrg') || (ctx.rowItem && ctx.rowItem.issuer) || hit.org;
      args = [rDNo, { LicenseCode: hit.code, LicenseName: hit.name, LicenseOrg: org, LicenseNo: val('LicenseNo') }];
    } else if (spec.setter === 'setSchoolItemValue') {
      args = [rDNo, { SchoolNameCode: hit.code, SchoolName: hit.name }];
    } else {
      args = [spec.cate, rDNo, { SchoolMajorCode: hit.code, SchoolMajor: hit.name }];
    }
    callPage(doc, spec.setter, args);

    // 2) 안 들어갔으면 직접 넣기 (readonly여도 폼으로 전송됨)
    const codeEl = tr.querySelector(`input[name="${spec.code}"]`);
    if (H.looseNorm(el.value) !== H.looseNorm(hit.name) || (codeEl && codeEl.value !== hit.code)) {
      if (codeEl) codeEl.value = hit.code;
      U.setText(el, hit.name);
      if (spec.setter === 'setLicenseItemValue') {
        const orgEl = tr.querySelector('[name="LicenseOrg"]');
        const orgVal = (ctx.rowItem && ctx.rowItem.issuer) || hit.org;
        if (orgEl && !orgEl.value && orgVal) U.setText(orgEl, orgVal);
      }
      note += ' (직접 입력)';
    }
    ctx.mark(el);
    return H.ok(el.value, note);
  }

  /** 경력 기간(일, 시작·종료일 포함). 날짜가 없으면 null */
  function careerDays(c) {
    const s = Date.parse(c.startDate || '');
    const e = Date.parse(c.endDate || '');
    return isNaN(s) || isNaN(e) ? null : Math.round((e - s) / 864e5) + 1;
  }

  /** 사이트 규정: 한 기관 근속 180일(6개월) 미만 경력은 입력 불가 → '저장 후 다음 단계'에서 거부됨 */
  function adjustProfile(profile) {
    const careers = profile.careers || [];
    const short = careers.filter((c) => { const d = careerDays(c); return d !== null && d < 180; });
    if (!short.length) return { profile };
    const list = short.map((c) => `${c.company || '?'}(${careerDays(c)}일)`).join(', ');
    return {
      profile: Object.assign({}, profile, { careers: careers.filter((c) => !short.includes(c)) }),
      notes: [{ label: '경력 사항', section: '경력', note: `근속 180일 미만 경력 ${short.length}개는 넣지 않음 (사이트 규정: 6개월 미만 입력 불가) — ${list}` }],
    };
  }

  AA.registerAdapter({
    id: 'jobnlab',
    name: '잡앤피플랩(jobnlab)',
    host: /(^|\.)jobnlab\.co\.kr$/i,
    ignoreCaption: true, // 표 caption이 화면 제목과 다르게 복사돼 있음 (경험 사항 표 caption = '교육사항')
    adjustProfile,
    serverValues: true, // 임시저장한 선택값이 HTML 기본 선택으로 내려옴 → 덮어쓰기 끄면 유지
    ignoreControl: (el) => {
      if (USER_ONLY.test(el.name || '')) return true;
      // 반복 행 밖의 readonly 칸 = 본인인증으로 채워진 이름 등 → 건드리지 않음 (날짜·주소칸은 예외)
      if (el.tagName === 'INPUT' && el.readOnly && !el.closest('[row-data-each="on"]') && !isDateInput(el) && !isAddress(el)) return true;
      return false;
    },
    consentControl: (el) => QUAL[el.name] || null,
    // 자기소개서·직무수행계획서는 '필수항목' (표시 * 없음) → 비어 있으면 자동 진행 멈춤
    required: (el) => /^SelfIntro\d+$/.test(el.name || ''),
    picker: (el) => el.tagName === 'INPUT' && el.readOnly && !!SEARCH[el.name] && !!el.closest('[row-data-no]'),
    pick,
  });
})(typeof window !== 'undefined' ? window : globalThis);
