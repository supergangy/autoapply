/**
 * 가상의 샘플 프로필 (테스트·체험용). 실제 인물/번호 아님.
 */
(function (g) {
  'use strict';
  const AA = (g.AutoApply = g.AutoApply || {});
  if (AA.sampleProfile) return;

  AA.sampleProfile = {
    basic: {
      nameKo: '홍길동',
      nameEn: 'HONG GILDONG',
      nameHanja: '洪吉童',
      birth: '1998-03-15',
      gender: '남',
      phone: '010-1234-5678',
      tel: '02-123-4567',
      emergencyPhone: '010-9876-5432',
      emergencyRelation: '모',
      email: 'gildong.hong@example.com',
      zipcode: '06236',
      address1: '서울특별시 강남구 테헤란로 123',
      address2: '4층 401호',
    },
    military: {
      status: '군필',
      branch: '육군',
      serviceType: '현역',
      rank: '병장',
      startDate: '2018-03-05',
      endDate: '2019-10-04',
      dischargeType: '만기전역',
      exemptionReason: '',
    },
    preference: {
      veteran: '해당없음',
      veteranRate: '',
      veteranNo: '',
      disability: '해당없음',
      disabilityGrade: '',
      localTalent: '해당',
      localRegion: '부산·울산·경남',
      lowIncome: '해당없음',
      northDefector: '해당없음',
      multicultural: '해당없음',
    },
    education: [
      { level: '고등학교', school: '한국고등학교', major: '', startDate: '2014-03-02', endDate: '2017-02-10', status: '졸업', gpa: '', gpaMax: '', location: '', region: '부산' },
      { level: '대학교(4년)', school: '한국대학교', major: '경영학', startDate: '2017-03-02', endDate: '2024-02-20', status: '졸업', gpa: '3.85', gpaMax: '4.5', location: '본교', region: '부산' },
    ],
    courses: [
      { name: '재무관리', credits: '3', content: '기업 재무 의사결정과 자본예산, 위험과 수익률 분석' },
      { name: '데이터베이스', credits: '3', content: 'SQL 기반 데이터 모델링과 질의 작성 실습' },
    ],
    training: [
      { name: '공공기관 NCS 직업기초능력 과정', institution: '한국산업인력공단', startDate: '2023-07-01', endDate: '2023-07-31', hours: '40', content: '의사소통·문제해결능력 등 NCS 직업기초능력 학습' },
      { name: '데이터 분석 실무(Python)', institution: 'OO직업전문학교', startDate: '2023-09-01', endDate: '2023-10-31', hours: '120', content: 'Pandas 기반 데이터 전처리 및 시각화 프로젝트' },
    ],
    certificates: [
      { name: '컴퓨터활용능력 1급', grade: '1급', issuer: '대한상공회의소', date: '2022-08-19', number: '22-K9-000001' },
      { name: '한국사능력검정시험', grade: '1급', issuer: '국사편찬위원회', date: '2023-02-25', number: '2023-0000001' },
      { name: '정보처리기사', grade: '', issuer: '한국산업인력공단', date: '2023-12-01', number: '23201000000X' },
    ],
    languages: [
      { language: '영어', test: 'TOEIC', score: '915', grade: '', date: '2024-05-12', expiry: '2026-05-11', examNumber: '1000001', number: '000000000', issuer: '한국TOEIC위원회' },
      { language: '영어', test: 'TOEIC Speaking', score: '160', grade: 'IH', date: '2024-06-02', expiry: '2026-06-01', examNumber: '1000002', number: '000000001', issuer: '한국TOEIC위원회' },
    ],
    careers: [
      { company: '(주)가나다', dept: '경영지원팀', position: '인턴', type: '인턴', startDate: '2024-01-02', endDate: '2024-06-28', duty: '예산 집행 내역 정리 및 보고서 작성 지원', reason: '인턴 기간 만료' },
    ],
    experiences: [
      { type: '봉사', org: 'OO구 자원봉사센터', role: '팀장', startDate: '2022-03-01', endDate: '2022-12-31', content: '지역 아동센터 학습지원 봉사 운영, 월 2회 프로그램 기획' },
    ],
    awards: [
      { name: '교내 공모전 최우수상', issuer: '한국대학교', date: '2023-11-20', content: '공공데이터 활용 아이디어' },
    ],
  };
})(typeof window !== 'undefined' ? window : globalThis);
