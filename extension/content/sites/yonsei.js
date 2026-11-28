/**
 * 연세대학교 정규직원 채용 (staff.yonsei.ac.kr/apply/form.asp). 구조 메모: sites/yonsei/README.md
 *
 * 특징
 * - 한 페이지 서버 양식(ASP). 칸 이름이 항목을 그대로 알려 줌 (edu_UNIV1_school, career_2_start_y, lang_1_t1_name …)
 *   → 표 분석(행·열) 대신 칸 이름으로 프로필 항목을 정한다 (mapControl + skipGrid).
 * - 학력: 고등학교 / 대학교 1·2 / 대학원(석사)·(박사) 고정 행. 한 칸이라도 넣은 학력은 모든 칸(입학구분·기간·학교·소재지·주야 …)이 있어야 제출됨
 * - 경력: 최근 경력부터 6줄, 담당업무 25자. 첫 줄 '재직 중' 체크 → 종료 2026-12 자동
 * - 외국어: 영어 첫 시험은 고르는 칸(토익·토플(iBT)·New TEPS·토익스피킹·오픽·IELTS), 영어는 2025년 3월 이후 성적만 인정.
 *   시험 한 줄(시험명·점수·취득년월)은 전부 있거나 전부 비어야 제출됨
 * - 자격증: 글 한 칸에 "명칭 / 발행기관 / 2026년5월20일"
 * - 지원구분(직군)·증명사진·주소 검색·종교관·자기소개서는 직접
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  const U = AA.util;

  const ENGLISH_FROM = '2025-03'; // 외국어 표 data-lang-from 기본값
  const OTHER_FROM = '2023-01';

  // 영어 시험 이름 → 사이트 선택지 글자
  const ENG_TEST = [
    [/토익\s*스피킹|toeic\s*speaking/i, '토익스피킹'],
    [/토익|toeic/i, '토익'],
    [/토플|toefl/i, '토플(iBT)'],
    [/텝스|teps/i, 'New TEPS'],
    [/오픽|opic/i, '오픽'],
    [/ielts/i, 'IELTS'],
  ];
  const engTestName = (t) => (ENG_TEST.find(([re]) => re.test(String(t || ''))) || [])[1] || '';
  const isEnglish = (l) => /영어|english/i.test(l.language || '') || (!l.language && !!engTestName(l.test));
  const ymOf = (d) => (String(d || '').match(/^(\d{4})\D*(\d{1,2})/) || []).slice(1, 3);
  const ymKey = (d) => { const [y, m] = ymOf(d); return y && m ? `${y}-${m.padStart(2, '0')}` : ''; };

  /** 외국어 표의 인정 기간 (영어 / 그 밖) */
  function langRange(doc) {
    const t = doc && doc.querySelector('[data-lang-from]');
    const f = (v, dflt) => (/^\d{6}$/.test(v || '') ? `${v.slice(0, 4)}-${v.slice(4)}` : dflt);
    return { en: f(t && t.getAttribute('data-lang-from'), ENGLISH_FROM), other: f(t && t.getAttribute('data-lang-other-from'), OTHER_FROM) };
  }

  /** 자격증 한 줄: "정보처리기사 / 한국산업인력공단 / 2026년5월20일" (최대 70자) */
  function licenseText(c) {
    const grade = c.grade && !String(c.name || '').includes(c.grade) ? ` ${c.grade}` : '';
    const m = String(c.date || '').match(/^(\d{4})\D*(\d{1,2})\D*(\d{1,2})/);
    const date = m ? `${m[1]}년${+m[2]}월${+m[3]}일` : '';
    return [`${c.name || ''}${grade}`.trim(), c.issuer || '', date].filter(Boolean).join(' / ').slice(0, 70);
  }

  /** 사이트 규정·칸 모양에 맞춘 프로필 (사이트 전용 값은 profile.yonsei와 항목별 보조 칸에) */
  function adjustProfile(profile, doc) {
    const notes = [];
    const p = Object.assign({}, profile);
    const y = {};

    // 경력: 최근 것부터, 담당업무 25자, 정규직/비정규직
    const careers = (profile.careers || []).slice().sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
    p.careers = careers.map((c, i) => {
      const duty = String(c.duty || '');
      if (duty.length > 25) notes.push({ label: `경력 ${i + 1} 담당 업무`, section: '경력사항', note: `25자까지만 들어가서 줄였어요 — 확인 필요 ('${duty.slice(0, 25)}…')` });
      return Object.assign({}, c, {
        dutyShort: duty.slice(0, 25),
        regular: !c.type ? '' : /비정규|계약|인턴|파견|프리|아르바이트|임시/.test(c.type) ? '비정규직' : /정규|무기/.test(c.type) ? '정규직' : '비정규직',
        current: i === 0 && !c.endDate && !!c.startDate,
      });
    });
    if (careers.length > 6) notes.push({ label: '경력사항', section: '경력사항', note: `칸이 6줄이라 최근 6개만 넣음 (${careers.length}개 중)` });

    // 학력: 입학 구분(입학)·주야(주간)는 프로필에 없으면 기본값
    p.education = (profile.education || []).map((e) => Object.assign({}, e, { entryType: e.entryType || '입학', dayNight: e.dayNight || '주간' }));

    // 외국어: 영어는 인정 기간 안 성적만. 첫 시험은 사이트 선택지에 있는 시험
    const range = langRange(doc);
    const langs = profile.languages || [];
    const eng = langs.filter(isEnglish);
    const engOk = eng.filter((l) => ymKey(l.date) >= range.en).sort((a, b) => ymKey(b.date).localeCompare(ymKey(a.date)));
    eng.filter((l) => !engOk.includes(l) && l.test).forEach((l) => notes.push({ label: '외국어 · 영어', section: '외국어', note: `${l.test} (${ymKey(l.date) || '날짜 없음'})는 넣지 않음 — 영어는 ${range.en.replace('-', '년 ')}월 이후 성적만 인정` }));
    const first = engOk.find((l) => engTestName(l.test)) || null;
    const second = engOk.find((l) => l !== first) || null;
    const put = (pre, l, selectName) => {
      if (!l) return;
      y[`${pre}name`] = selectName ? engTestName(l.test) : l.test;
      y[`${pre}score`] = l.score || l.grade || '';
      y[`${pre}date`] = ymKey(l.date);
    };
    put('e1', first, true);
    put('e2', second, false);
    // 중국어 → 둘째 칸, 그 밖의 외국어 → 셋째 칸 (2023년 1월 이후)
    const others = langs.filter((l) => !isEnglish(l) && l.test && ymKey(l.date) >= range.other);
    const zh = others.filter((l) => /중국|chinese|hsk/i.test(`${l.language} ${l.test}`));
    const etc = others.filter((l) => !zh.includes(l));
    zh.slice(0, 2).forEach((l, i) => put(`z${i + 1}`, l, false));
    if (etc.length) {
      y.o0name = etc[0].language || '';
      etc.filter((l) => l.language === etc[0].language).slice(0, 2).forEach((l, i) => put(`o${i + 1}`, l, false));
    }

    // 자격증 5칸: 글 한 줄씩
    const certs = profile.certificates || [];
    certs.slice(0, 5).forEach((c, i) => { y[`lic${i + 1}`] = licenseText(c); });
    if (certs.length > 5) notes.push({ label: '공인자격증', section: '공인자격증 · 기타', note: `칸이 5개라 앞의 5개만 넣음 (${certs.length}개 중)` });

    p.yonsei = y;
    return { profile: p, notes };
  }

  const EDU_SLOT = { HIGH: ['고등학교', 0], UNIV1: ['대학교', 0], UNIV2: ['대학교', 1], MASTER: ['대학원(석사)', 0], DOCTOR: ['대학원(박사)', 0] };
  const EDU_COL = {
    degree: ['level', 'choice'], start_type: ['entryType', 'choice'], start_y: ['startDate', 'date'], start_m: ['startDate', 'date'],
    end_type: ['status', 'choice'], end_y: ['endDate', 'date'], end_m: ['endDate', 'date'], school: ['school', 'text'], location: ['region', 'text'],
    major: ['major', 'text'], gpa: ['gpa', 'text'], gpa_scale: ['gpaMax', 'choice'], day_night: ['dayNight', 'choice'],
  };
  const CAREER_COL = {
    company: ['company', 'text'], dept: ['dept', 'text'], title: ['position', 'text'], start_y: ['startDate', 'date'], start_m: ['startDate', 'date'],
    end_y: ['endDate', 'date'], end_m: ['endDate', 'date'], type: ['regular', 'choice'], duty: ['dutyShort', 'text'], current: ['current', 'bool'],
  };
  const LANG_PRE = { '1': ['e', 'e'], '2': ['z', 'z'], '3': ['o', 'o'] };

  // 년·월 셀렉트 두 칸은 한 묶음 (edu_UNIV1_start_y + _m → 'edu_UNIV1_start')
  const ymGroup = (n) => (/_(y|m)$/.test(n) ? n.replace(/_(y|m)$/, '') : null);

  function mapControl(el) {
    const n = el.name || '';
    // 휴대전화: "010 - [가운데] - [끝]" 두 칸
    if (n === 'mobile_mid' || n === 'mobile_last') return { key: 'basic.phone', kind: 'phone', group: 'mobile' };
    let m = n.match(/^edu_(HIGH|UNIV1|UNIV2|MASTER|DOCTOR)_([a-z_]+)$/);
    if (m && EDU_COL[m[2]]) {
      const [region, index] = EDU_SLOT[m[1]];
      const [col, kind] = EDU_COL[m[2]];
      return { list: 'education', col, kind, index, region, fixedIndex: true, group: ymGroup(n) };
    }
    m = n.match(/^career_(\d)_([a-z_]+)$/);
    if (m && CAREER_COL[m[2]]) {
      const [col, kind] = CAREER_COL[m[2]];
      return { list: 'careers', col, kind, index: +m[1] - 1, fixedIndex: true, group: ymGroup(n) };
    }
    m = n.match(/^lang_([123])_t([12])_(name|score|y|m)$/);
    if (m) {
      const pre = `${LANG_PRE[m[1]][0]}${m[2]}`;
      const f = m[3] === 'y' || m[3] === 'm' ? 'date' : m[3];
      return { key: `yonsei.${pre}${f}`, kind: f === 'date' ? 'date' : el.tagName === 'SELECT' ? 'choice' : 'text', group: ymGroup(n), optional: true };
    }
    if (n === 'lang_3_name') return { key: 'yonsei.o0name', kind: 'text', optional: true };
    m = n.match(/^license_([1-5])$/);
    if (m) return { key: `yonsei.lic${m[1]}`, kind: 'text', optional: true };
    return null;
  }

  AA.extraColumnLabels = Object.assign(AA.extraColumnLabels || {}, {
    entryType: '입학 구분', dayNight: '주간/야간', regular: '정규직 여부', dutyShort: '담당 업무(25자)', current: '재직 중',
  });

  AA.registerAdapter({
    id: 'yonsei',
    name: '연세대학교 직원채용',
    host: /(^|\.)staff\.yonsei\.ac\.kr$/i,
    adjustProfile,
    mapControl,
    skipGrid: (table) => !!table.closest('#resumeForm'),
    // 지원구분(직군)은 본인이 고름 — 고른 직군에 따라 영어 성적 필수 여부가 달라짐
    consentControl: (el) => (el.name === 'posting_id' ? { label: '지원구분(직군) — 직접 선택' } : null),
    required: (el) => el.tagName === 'TEXTAREA' && el.getAttribute('data-required') === '1',
  });
})(typeof window !== 'undefined' ? window : globalThis);
