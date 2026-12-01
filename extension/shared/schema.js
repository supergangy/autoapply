/**
 * 프로필 스키마 — 옵션 페이지(편집 UI)와 채우기 엔진이 함께 사용한다.
 * 항목 구성은 NCS 표준 입사지원서 기준:
 *   인적 / 병역 / 우대·가점 / 학력 / 교육 / 자격 / 어학 / 경력 / 경험 / 수상
 *
 * 날짜는 모두 'YYYY-MM-DD' 문자열로 저장한다. 사이트별 형식(YYYY.MM, YYYYMMDD,
 * 년·월·일 셀렉트 분리 등)은 채우기 엔진이 칸 모양을 보고 알아서 변환한다.
 */
(function (g) {
  'use strict';
  const AA = (g.AutoApply = g.AutoApply || {});
  if (AA.schema) return;

  const YN = ['해당없음', '해당'];

  AA.schema = [
    {
      key: 'basic', title: '인적사항', type: 'object',
      fields: [
        { key: 'nameKo', label: '성명(한글)' },
        { key: 'nameEn', label: '성명(영문)', placeholder: 'HONG GILDONG (성 이름 순)' },
        { key: 'nameHanja', label: '성명(한자)' },
        { key: 'birth', label: '생년월일', type: 'date' },
        { key: 'birthMD', label: '생일(월-일)', placeholder: '03-15 — 생년월일을 비워 둘 때 월일만' },
        { key: 'gender', label: '성별', type: 'select', options: ['', '남', '여'] },
        { key: 'nationality', label: '국적', placeholder: '대한민국' },
        { key: 'phone', label: '휴대전화', placeholder: '010-1234-5678' },
        { key: 'tel', label: '자택전화', placeholder: '02-123-4567' },
        { key: 'emergencyPhone', label: '비상연락처', placeholder: '010-0000-0000' },
        { key: 'emergencyRelation', label: '비상연락처 관계', placeholder: '예: 부, 모, 배우자' },
        { key: 'email', label: '이메일', type: 'email' },
        { key: 'zipcode', label: '우편번호' },
        { key: 'address1', label: '주소', placeholder: '도로명 주소' },
        { key: 'address2', label: '상세주소' },
      ],
    },
    {
      key: 'military', title: '병역사항', type: 'object',
      fields: [
        { key: 'status', label: '병역구분', type: 'select', options: ['', '군필', '미필', '면제', '비대상'] },
        { key: 'branch', label: '군별', type: 'select', options: ['', '육군', '해군', '공군', '해병대', '의무경찰', '의무소방', '사회복무요원', '기타'] },
        { key: 'serviceType', label: '역종', placeholder: '현역 / 보충역 등' },
        { key: 'rank', label: '계급', placeholder: '병장' },
        { key: 'startDate', label: '입대일', type: 'date' },
        { key: 'endDate', label: '전역일', type: 'date' },
        { key: 'dischargeType', label: '전역구분', type: 'select', options: ['', '만기전역', '의가사전역', '의병전역', '소집해제', '기타'] },
        { key: 'exemptionReason', label: '면제·미필 사유' },
      ],
    },
    {
      key: 'preference', title: '우대·가점사항', type: 'object',
      fields: [
        { key: 'veteran', label: '취업지원대상자(보훈)', type: 'select', options: YN },
        { key: 'veteranRate', label: '보훈 가점', type: 'select', options: ['', '5%', '10%'] },
        { key: 'veteranNo', label: '보훈번호' },
        { key: 'disability', label: '장애인', type: 'select', options: YN },
        { key: 'disabilityGrade', label: '장애 정도', placeholder: '심한 / 심하지 않은' },
        { key: 'localTalent', label: '지역인재', type: 'select', options: YN },
        { key: 'localRegion', label: '지역인재 지역', placeholder: '예: 부산·울산·경남' },
        { key: 'lowIncome', label: '저소득층', type: 'select', options: YN },
        { key: 'northDefector', label: '북한이탈주민', type: 'select', options: YN },
        { key: 'multicultural', label: '다문화가족', type: 'select', options: YN },
      ],
    },
    {
      key: 'education', title: '학력사항', type: 'list', itemLabel: '학력',
      fields: [
        { key: 'level', label: '학력구분', type: 'select', options: ['', '고등학교', '대학교(2·3년)', '대학교(4년)', '대학원(석사)', '대학원(박사)'] },
        { key: 'school', label: '학교명' },
        { key: 'major', label: '전공' },
        { key: 'startDate', label: '입학일', type: 'date' },
        { key: 'endDate', label: '졸업(예정)일', type: 'date' },
        { key: 'status', label: '졸업구분', type: 'select', options: ['', '졸업', '졸업예정', '수료', '재학', '휴학', '중퇴'] },
        { key: 'gpa', label: '학점' },
        { key: 'gpaMax', label: '만점', type: 'select', options: ['', '4.5', '4.3', '4.0', '100'] },
        { key: 'location', label: '본교/분교', type: 'select', options: ['', '본교', '분교'] },
        { key: 'region', label: '소재지', placeholder: '예: 서울' },
        { key: 'omit', label: '지원서에 넣기', type: 'select', options: ['', '안 넣음'] },
      ],
    },
    {
      key: 'courses', title: '학교교육 (직무관련 과목)', type: 'list', itemLabel: '과목',
      fields: [
        { key: 'name', label: '과목명', placeholder: '전공명이 아니라 과목명' },
        { key: 'credits', label: '학점', placeholder: '예: 3' },
        { key: 'content', label: '주요내용', type: 'textarea' },
      ],
    },
    {
      key: 'training', title: '직업교육 (직무관련 교육·훈련)', type: 'list', itemLabel: '교육',
      fields: [
        { key: 'name', label: '교육과정명' },
        { key: 'institution', label: '교육기관' },
        { key: 'startDate', label: '시작일', type: 'date' },
        { key: 'endDate', label: '종료일', type: 'date' },
        { key: 'hours', label: '이수시간', placeholder: '숫자만' },
        { key: 'content', label: '주요 내용', type: 'textarea' },
      ],
    },
    {
      key: 'certificates', title: '자격사항', type: 'list', itemLabel: '자격증',
      fields: [
        { key: 'name', label: '자격증명' },
        { key: 'grade', label: '등급' },
        { key: 'issuer', label: '발급기관' },
        { key: 'date', label: '취득일', type: 'date' },
        { key: 'number', label: '자격번호' },
      ],
    },
    {
      key: 'languages', title: '어학사항', type: 'list', itemLabel: '어학',
      fields: [
        { key: 'language', label: '언어', placeholder: '영어' },
        { key: 'test', label: '시험명', placeholder: 'TOEIC' },
        { key: 'score', label: '점수' },
        { key: 'grade', label: '등급' },
        { key: 'date', label: '응시(취득)일', type: 'date' },
        { key: 'expiry', label: '만료일', type: 'date' },
        { key: 'examNumber', label: '응시(수험)번호' },
        { key: 'preRegistered', label: '국가채용시스템 사전등록', type: 'select', options: ['', '등록', '미등록'] },
        { key: 'number', label: '발급(등록)번호' },
        { key: 'issuer', label: '시행기관' },
      ],
    },
    {
      key: 'careers', title: '경력사항', type: 'list', itemLabel: '경력',
      fields: [
        { key: 'company', label: '근무기관(회사)' },
        { key: 'dept', label: '부서' },
        { key: 'position', label: '직위' },
        { key: 'type', label: '고용형태', type: 'select', options: ['', '정규직', '계약직', '파견직', '프리랜서', '개인사업', '병역특례', '인턴', '아르바이트', '기타'] },
        { key: 'startDate', label: '입사일', type: 'date' },
        { key: 'endDate', label: '퇴사일', type: 'date' },
        { key: 'duty', label: '담당업무', type: 'textarea' },
        { key: 'reason', label: '퇴직사유' },
      ],
    },
    {
      key: 'experiences', title: '경험사항 (직무관련 기타활동)', type: 'list', itemLabel: '경험',
      fields: [
        { key: 'type', label: '구분', placeholder: '동아리 / 봉사 / 프로젝트 등' },
        { key: 'org', label: '소속조직' },
        { key: 'role', label: '역할' },
        { key: 'startDate', label: '시작일', type: 'date' },
        { key: 'endDate', label: '종료일', type: 'date' },
        { key: 'content', label: '활동내용', type: 'textarea' },
      ],
    },
    {
      key: 'awards', title: '수상사항', type: 'list', itemLabel: '수상',
      fields: [
        { key: 'name', label: '수상명' },
        { key: 'issuer', label: '수여기관' },
        { key: 'date', label: '수상일', type: 'date' },
        { key: 'content', label: '내용' },
      ],
    },
  ];

  /** 스키마에 없지만 엔진이 쓰는 합성 컬럼 이름 */
  AA.extraColumnLabels = { period: '기간', gpa: '학점', address: '주소', nameEn: '성명(영문)' };

  AA.emptyProfile = function () {
    const p = {};
    for (const sec of AA.schema) {
      if (sec.type === 'list') p[sec.key] = [];
      else p[sec.key] = Object.fromEntries(sec.fields.map((f) => [f.key, '']));
    }
    return p;
  };

  /** 매칭 결과를 사람이 읽을 이름으로: "자격사항 #2 · 취득일" */
  AA.keyLabel = function (m) {
    if (!m) return '';
    const secKey = m.list || (m.key || '').split('.')[0];
    const colKey = m.list ? m.col : (m.key || '').split('.')[1];
    const sec = AA.schema.find((s) => s.key === secKey);
    const field = sec && sec.fields.find((f) => f.key === colKey);
    const colLabel = (field && field.label) || AA.extraColumnLabels[colKey] || colKey;
    const title = sec ? sec.title.replace(/\s*\(.*\)$/, '') : secKey;
    return m.list ? `${title} #${(m.index || 0) + 1} · ${colLabel}` : `${title} · ${colLabel}`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
