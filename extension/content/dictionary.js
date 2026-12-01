/**
 * 필드 사전: 사이트의 라벨 글자 → 프로필 항목 매핑 규칙.
 *
 * 모든 정규식은 U.norm()으로 정규화된 글자(공백·기호 제거, 소문자)에 적용된다.
 * 새 사이트에서 놓치는 라벨이 있으면 여기에 동의어를 추가하면 된다.
 */
(function (g) {
  'use strict';
  const AA = (g.AutoApply = g.AutoApply || {});
  if (AA.dict) return;
  const U = AA.util;

  // ── 섹션(소제목) → 섹션 키. 위에서부터 먼저 맞는 것 우선. ──
  const sections = [
    ['essays', /자기소개|자소서|직무능력소개|경력기술|경험기술|에세이|문항/],
    ['military', /병역|군복무|군경력/],
    ['preference', /우대|가점|가산|보훈|취업지원|장애|지역인재/],
    ['education', /학력|최종학교|출신학교|^(고등학교|대학교|대학원)(\(.*\))?$/],
    ['courses', /학교교육|교과목|이수과목|수강과목/],
    ['training', /교육|훈련|연수/],
    ['certificates', /(?<!지원)자격|면허/],
    ['languages', /어학|외국어|공인영어|영어성적/],
    ['careers', /경력|재직|근무이력|직장/],
    ['experiences', /경험|활동|대외|봉사|동아리|프로젝트/],
    ['awards', /수상|포상|상훈/],
    ['basic', /인적|기본정보|개인정보|지원자정보|신상|연락처|기본사항/],
  ];

  // ── 반복 항목(표 컬럼 / 반복 블록) 사전: [컬럼키, 라벨정규식, 종류] ──
  //  종류(kind): text | choice | bool | date | period({start,end}) | number | gpa
  const lists = {
    education: [
      ['level', /^(학력|학교)?(구분|과정|학위|단계)$|학력구분|학교구분|학위(구분|과정)|최종학력/, 'choice'],
      ['school', /학교명?$|^학교|대학명|출신학교/, 'text'],
      ['majorType', /부\/?복수전공|^전공(구분|유형|종류|여부)$/, 'choice'], // 전공/부전공/복수전공 (값: 주전공이면 '전공')
      ['major', /전공|학과|계열/, 'text'],
      ['startDate', /입학/, 'date'],
      ['status', /졸업(구분|여부|상태)|학적|이수(구분|여부)|^상태$|^(학위)?취득(여부|구분)$/, 'choice'],
      ['endDate', /졸업/, 'date'],
      ['period', /기간$/, 'period'],
      ['gpaMax', /만점|기준점/, 'choice'],
      ['gpa', /학점|평점|성적/, 'gpa'],
      ['location', /본교|분교|본분교|캠퍼스/, 'choice'],
      ['region', /소재지|지역/, 'text'],
    ],
    courses: [
      ['level', /^구분$|학교구분/, 'choice'], // 고등학교/대학교/대학원 — 값: 프로필 없으면 '대학교'
      ['credits', /학점/, 'text'],
      ['name', /과목명|교과목|과목$|과정명/, 'text'],
      ['content', /내용/, 'text'],
    ],
    training: [
      ['name', /(교육|과정|훈련|연수)(과정)?명|과목명|^교육과정$|^과정$/, 'text'],
      ['institution', /기관|주관|시행처/, 'text'],
      ['period', /기간/, 'period'],
      ['startDate', /시작|부터/, 'date'],
      ['endDate', /종료|수료일|까지/, 'date'],
      ['hours', /시간/, 'number'],
      ['content', /내용|직무관련/, 'text'],
    ],
    certificates: [
      ['bonus', /가산점|가점/, 'choice'], // 구분(가산점 해당 자격증) — 값: 페이지의 가산점 대상 표에 있으면 '해당'
      ['number', /번호/, 'text'],
      ['name', /자격(증)?(명|종목|종류|명칭)?$|종목|면허(명|종류)?$/, 'text'],
      ['grade', /등급|급수/, 'text'],
      ['issuer', /발(급|행)(기관|처)|시행(기관|처)|인증기관|기관/, 'text'],
      ['date', /취득|합격일|발급일|등록일|일자$/, 'date'],
    ],
    languages: [
      ['preRegistered', /사전\s*등록/, 'choice'], // 사이버국가고시센터·국가공무원 채용시스템 사전등록 여부
      ['examNumber', /응시번호|수험번호|접수번호/, 'text'],
      ['number', /번호/, 'text'],
      ['language', /^언어$|외국어(명|구분|종류)?$|^어종$/, 'choice'],
      ['test', /시험(명|종류|구분)?$|어학(시험)?(명|종류)?$|^종류$|^구분$/, 'choice'],
      ['score', /점수|성적/, 'text'],
      ['grade', /등급|급수|레벨|level/, 'text'],
      ['expiry', /만료|유효/, 'date'],
      ['date', /취득|응시|시험일|발표|일자$/, 'date'],
      ['issuer', /기관|주관/, 'text'],
    ],
    careers: [
      ['company', /회사|기관명|근무처|직장|업체|근무기관/, 'text'],
      ['dept', /부서/, 'text'],
      ['position', /직위|직급|직책|직함/, 'text'],
      ['type', /고용형태|근무형태|계약형태|고용구분/, 'choice'],
      ['employed', /재직(여부|구분|상태)|퇴사여부/, 'choice'], // 값: 종료일 있으면 '퇴사', 없으면 '재직'
      ['period', /기간/, 'period'],
      ['startDate', /입사|시작/, 'date'],
      ['endDate', /퇴사|종료/, 'date'],
      ['duty', /업무|직무|담당/, 'text'],
      ['reason', /사유/, 'text'],
    ],
    experiences: [
      ['type', /^구분$|활동구분|유형/, 'choice'],
      ['org', /소속|조직|단체|기관/, 'text'],
      ['role', /역할|직책|담당/, 'text'],
      ['period', /기간/, 'period'],
      ['startDate', /시작/, 'date'],
      ['endDate', /종료/, 'date'],
      ['content', /내용/, 'text'],
    ],
    awards: [
      ['category', /^구분$|^종류$/, 'choice'], // 논문/수상/문학활동 같은 구분 → '수상'
      ['name', /수상명|상훈명|대회명|수상내역|^상명$|명칭|^제목$/, 'text'],
      ['issuer', /기관|수여|주관|주최/, 'text'],
      ['date', /일자|수상일|수여일/, 'date'],
      ['content', /내용/, 'text'],
    ],
  };

  // ── 단일 항목 규칙. 위에서부터 먼저 맞는 것 우선. ──
  //  in: 이 섹션에서만 적용 / strict: 반복항목 섹션(경력·자격 등) 안에서는 적용하지 않음
  const single = [
    // 인적사항
    { key: 'basic.emergencyRelation', kind: 'text', label: /지원자와의관계|(비상|긴급)연락.*관계|^관계$/, strict: true },
    { key: 'basic.emergencyPhone', kind: 'phone', label: /(비상|긴급)(연락|전화)/, strict: true },
    { key: 'basic.nameEn', kind: 'nameEn', label: /영문(성명|이름|명)?$|(성명|이름)\(?영문|englishname/, strict: true },
    { key: 'basic.nameHanja', kind: 'text', label: /한자|한문/, strict: true },
    { key: 'basic.nameKo', kind: 'text', label: /^(지원자)?(성명|이름|성함)(\(?(한글|국문)\)?)?$|^(한글|국문)(성명|이름)$/, strict: true },
    { key: 'basic.birth', kind: 'date', label: /생년월일|생월일|출생일|생일|birth/ },
    { key: 'basic.gender', kind: 'choice', label: /^성별$|gender/ },
    { key: 'basic.nationality', kind: 'choice', label: /^국적$/, strict: true },
    { key: 'basic.email', kind: 'email', label: /e-?mail|이메일|전자우편/ },
    { key: 'basic.phone', kind: 'phone', label: /휴대|핸드폰|이동전화|^(본인)?연락처$|mobile|^hp$/, strict: true },
    { key: 'basic.tel', kind: 'phone', label: /(자택|집|일반|유선)(전화)?(번호)?$|^전화(번호)?$|^tel/, strict: true },
    { key: 'basic.zipcode', kind: 'text', label: /우편번호|zipcode|postcode/, strict: true },
    { key: 'basic.address2', kind: 'text', label: /상세주소|나머지주소|주소\(?상세/, strict: true },
    { key: 'basic.address', kind: 'address', label: /주소|거주지/, strict: true },

    // 병역
    { key: 'military.dischargeType', kind: 'choice', label: /(전역|제대)(구분|사유|유형|종류)/ },
    { key: 'military.status', kind: 'choice', label: /병역(구분|사항|여부|이행|필)?$|군필|병역필/ },
    { key: 'military.status', kind: 'choice', label: /^(구분|이행여부|복무여부)$/, in: ['military'] },
    { key: 'military.branch', kind: 'choice', label: /군별|군종|복무군|^군$/ },
    { key: 'military.serviceType', kind: 'choice', label: /역종/ },
    { key: 'military.rank', kind: 'choice', label: /계급/ },
    { key: 'military.exemptionReason', kind: 'text', label: /면제사유|미필사유/ },
    { key: 'military.exemptionReason', kind: 'text', label: /^사유$/, in: ['military'] },
    { key: 'military.period', kind: 'period', label: /복무기간|군복무기간/ },
    { key: 'military.period', kind: 'period', label: /^기간$/, in: ['military'] },
    { key: 'military.startDate', kind: 'date', label: /입대|입영|복무시작/ },
    { key: 'military.endDate', kind: 'date', label: /전역(일|일자|년월일|예정일)?$|제대(일|일자)?$|소집해제(일)?$|복무종료/ },

    // 우대·가점
    { key: 'preference.veteranNo', kind: 'text', label: /보훈.*번호|취업지원.*번호|유공자.*번호/ },
    { key: 'preference.veteranRate', kind: 'choice', label: /보훈.*(가점|비율|%)|(가점|가산)(비율|률|점)$/ },
    { key: 'preference.veteran', kind: 'bool', label: /보훈|취업지원(대상)?|국가\s*유공|유공자/ },
    { key: 'preference.disabilityGrade', kind: 'choice', label: /장애.*(등급|정도|유형|종류)/ },
    { key: 'preference.disability', kind: 'bool', label: /장애/ },
    { key: 'preference.localRegion', kind: 'choice', label: /지역인재.*(지역|권역)$|학교소재지$|이전지역$/ },
    { key: 'preference.relocationTalent', kind: 'bool', label: /이전지역인재|혁신도시|이전공공기관/ }, // 이전지역(혁신도시) 인재 — 지역인재와 다름, 프로필 없으면 직접
    { key: 'preference.localTalent', kind: 'bool', label: /지역인재|비수도권|지방인재/ },
    { key: 'preference.lowIncome', kind: 'bool', label: /저소득|기초생활|차상위/ },
    { key: 'preference.northDefector', kind: 'bool', label: /북한이탈|새터민/ },
    { key: 'preference.multicultural', kind: 'bool', label: /다문화/ },
  ];

  // ── name/id 속성 기반 보조 규칙 (라벨을 못 찾았을 때만) ──
  const attrRules = [
    { key: 'basic.email', kind: 'email', attr: /e_?mail/i },
    { key: 'basic.phone', kind: 'phone', attr: /(^|[_\-])(hp|mobile|cell|handphone)/i },
    { key: 'basic.birth', kind: 'date', attr: /birth|brth|bday/i },
    { key: 'basic.zipcode', kind: 'text', attr: /zip|post_?no|postcode/i },
    { key: 'basic.address2', kind: 'text', attr: /addr(ess)?_?(2|dtl|detail)/i },
    { key: 'basic.address', kind: 'address', attr: /addr(ess)?_?1?$/i },
    { key: 'basic.nameEn', kind: 'nameEn', attr: /(eng|en)_?(nm|name)/i },
    { key: 'basic.nameHanja', kind: 'text', attr: /(chinese|hanja|chn|hnj)_?(nm|name)/i },
    { key: 'basic.nameKo', kind: 'text', attr: /^(kor_?|kr_?)?(nm|name|user_?name|apply_?nm)$/i },
  ];

  // ── 선택지 동의어 (셀렉트/라디오 옵션 고를 때) ──
  const synonyms = [
    ['남', '남자', '남성', 'm', 'male'],
    ['여', '여자', '여성', 'f', 'female'],
    ['군필', '병역필', '필', '복무완료', '전역', '예비역', '군필자'],
    ['미필', '미필자', '복무중', '미복무', '현역복무중'],
    ['면제', '병역면제', '면제자'],
    ['비대상', '해당없음', '대상아님', '병역비대상'],
    ['만기전역', '만기제대', '만기'],
    ['의가사전역', '의가사제대', '의가사'],
    ['의병전역', '의병제대', '의병'],
    ['소집해제', '소집해제(사회복무)', '복무만료'],
    ['육군', '육'], ['해군', '해'], ['공군', '공'], ['해병대', '해병'],
    ['의무경찰', '의경'], ['전투경찰', '전경'], ['해양경찰', '해경'], ['사회복무요원', '사회복무', '공익', '공익근무요원'],
    ['고등학교', '고졸', '고교', '고등학교졸업'],
    ['대학교(23년)', '대학교(23년제)', '대학(23년)', '전문대', '전문대학', '전문학사', '23년제', '초대졸', '2년제', '3년제'],
    ['대학교(4년)', '대학교(4년제)', '대학(4년)', '대학교4년', '4년제', '학사', '대졸'],
    ['대학원(석사)', '석사', '대학원석사', '석사과정'],
    ['대학원(박사)', '박사', '대학원박사', '박사과정'],
    ['졸업', '졸업(학위취득)', '졸'],
    ['졸업예정', '졸업예정자', '예정'],
    ['재학', '재학중'],
    ['전공', '주전공', '본전공'],
    ['미해당', '비해당', '해당안됨'],
    ['중퇴', '중도퇴학'],
    ['본교', '본캠퍼스'],
    ['정규직', '정규'], ['계약직', '계약', '비정규직'], ['인턴', '인턴십', '체험형인턴', '청년인턴'],
    ['파견직', '파견근무', '파견'], ['개인사업', '개인사업자', '자영업'],
    ['퇴사', '퇴직', '퇴사함'], ['재직', '재직중', '근무중'],
  ];

  // 동의·확인·서약 항목 — 자동 입력하지 않고 사용자가 직접 선택하도록 표시
  const CONSENT = /동의|확인했|확인하였|확인 했|충족(합|하)|서약|틀림없|사실과\s*다름|숙지/;

  const POS = /(^예$|^네$|^yes$|^y$|^true$|^1$|^o$|해당|대상|있음|^유$)/i;
  const NEG = /(아니|비해당|해당없|해당무|미해당|비대상|대상아님|대상외|없음|^무$|^n$|^no$|^false$|^0$|^x$|^부$)/i;
  const PLACEHOLDER_OPT = /^(-+.*-+|=+.*=+|::.*::|\[.*\])$|^(선택|선택하세요|선택해주세요|선택하십시오|전체|select)/i;

  const LIST_KEYS = Object.keys(lists);

  function sectionKey(text) {
    const n = U.norm(text);
    if (!n) return null;
    for (const [k, re] of sections) if (re.test(n)) return k;
    return null;
  }

  /** 표 머리글/반복블록 라벨 → 해당 목록의 컬럼 */
  function matchColumn(listKey, texts) {
    const cols = lists[listKey];
    if (!cols) return null;
    for (const t of texts) {
      const n = U.norm(t);
      if (!n) continue;
      for (const [col, re, kind] of cols) if (re.test(n)) return { list: listKey, col, kind };
    }
    return null;
  }

  /**
   * 라벨 후보들(구체적인 것부터) → 매칭 결과 { key, kind } 또는 { list, col, kind }
   */
  function match(texts, secKey, extraRules) {
    const isList = LIST_KEYS.includes(secKey);
    if (secKey === 'essays') return null;
    const rules = extraRules && extraRules.length ? extraRules.concat(single) : single;
    for (const t of texts) {
      const n = U.norm(t);
      if (!n) continue;
      if (isList) {
        const c = matchColumn(secKey, [t]);
        if (c) return c;
      }
      for (const r of rules) {
        if (r.in && !r.in.includes(secKey)) continue;
        if (r.strict && isList) continue;
        if (r.label.test(n)) return { key: r.key, kind: r.kind };
      }
    }
    return null;
  }

  function matchAttr(el) {
    const s = `${el.name || ''} ${el.id || ''}`.trim();
    if (!s) return null;
    for (const r of attrRules) {
      if (s.split(/\s+/).some((tok) => r.attr.test(tok))) return { key: r.key, kind: r.kind, viaAttr: true };
    }
    return null;
  }

  /** 원하는 값의 동의어 목록(정규화) */
  function variantsOf(value) {
    const n = U.norm(value);
    const set = synonyms.find((arr) => arr.some((s) => U.norm(s) === n));
    return set ? [n, ...set.map(U.norm).filter((s) => s !== n)] : [n];
  }

  AA.dict = {
    sections, lists, single, attrRules, synonyms,
    POS, NEG, CONSENT, PLACEHOLDER_OPT, LIST_KEYS,
    sectionKey, matchColumn, match, matchAttr, variantsOf,
  };
})(typeof window !== 'undefined' ? window : globalThis);
