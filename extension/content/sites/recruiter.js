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
    ignoreControl: (el) => !!el.closest('label.selectedCheckbox') || (!el.name && el.hasAttribute('data-name')),
    // 날짜: data-dates="…:YMD" → 2024.05.12, ":YM" → 2024.05
    dateFormat: (el) => {
      const d = el.getAttribute('data-dates') || '';
      if (/:YMD(\s|$)/i.test(d)) return { sep: '.', day: true };
      if (/:YM(\s|$)/i.test(d)) return { sep: '.', day: false };
      return el.classList.contains('date') ? { sep: '.', day: true } : null;
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
