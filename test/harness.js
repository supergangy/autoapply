/* 테스트 하네스: iframe에 모의 지원서를 띄우고 확장 엔진을 그대로 돌려 결과를 검증한다. */
'use strict';

const AA = window.AutoApply;
const frame = document.getElementById('frame');
const $ = (id) => document.getElementById(id);
const doc = () => frame.contentDocument;

const params = new URLSearchParams(location.search);
if (params.get('fixture')) {
  const v = params.get('fixture');
  if (![...$('fixture').options].some((o) => o.value === v)) $('fixture').add(new Option(v, v));
  $('fixture').value = v;
}

function load(src) {
  return new Promise((resolve) => {
    frame.onload = () => resolve();
    const s = src || $('fixture').value;
    frame.src = `${s}${s.includes('?') ? '&' : '?'}t=${Date.now()}`;
  });
}

function out(obj) {
  $('out').textContent = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
}

const opts = () => ({ overwrite: $("overwrite").checked, addRows: true, blindSchool: $("blind").checked });

$('btnScan').onclick = async () => out(await AA.run('scan', null, doc()));
$('btnFill').onclick = async () => out(await AA.run('fill', { profile: AA.sampleProfile, options: opts() }, doc()));
$('btnAuto').onclick = async () => out(await AA.run('autopilot', { profile: AA.sampleProfile, options: opts() }, doc()));
$('btnClear').onclick = async () => { await AA.run('clear', null, doc()); out('표시 지움'); };
$('btnReload').onclick = () => load();
$('fixture').onchange = () => load();
$('btnTest').onclick = () => runTests();

// ───────────────────────── 기대값 (NCS 표준 모의 지원서 + 샘플 프로필) ─────────────────────────
const P = AA.sampleProfile;
const v = (sel) => (d) => { const el = d.querySelector(sel); return el ? el.value : '(없음)'; };
const chk = (sel) => (d) => { const el = d.querySelector(sel); return el ? el.checked : '(없음)'; };
const row = (table, n, name) => v(`#${table} tbody tr:nth-child(${n}) [name="${name}"]`);
const rows = (table) => (d) => d.querySelectorAll(`#${table} tbody tr`).length;

const EXPECT = [
  ['성명(한글)', v('#name_kr'), '홍길동'],
  ['성명(영문)', v('#name_en'), 'HONG GILDONG'],
  ['생년월일-년', v('#birth_y'), '1998'],
  ['생년월일-월', v('#birth_m'), '03'],
  ['생년월일-일', v('#birth_d'), '15'],
  ['성별 남', chk('#g_m'), true],
  ['휴대전화 국번', v('#hp1'), '010'],
  ['휴대전화 가운데', v('#hp2'), '1234'],
  ['휴대전화 끝', v('#hp3'), '5678'],
  ['자택전화(하이픈)', v('#tel'), '02-123-4567'],
  ['이메일 아이디', v('#email1'), 'gildong.hong'],
  ['이메일 도메인', v('#email2'), 'example.com'],
  ['이메일 직접입력 선택', v('#email_sel'), 'direct'],
  ['우편번호', v('#zip'), '06236'],
  ['주소', v('#addr1'), P.basic.address1],
  ['상세주소', v('#addr2'), P.basic.address2],
  ['병역구분', v('#mil_status'), '군필'],
  ['군별(군필 후 활성화)', v('#mil_branch'), '육군'],
  ['계급', v('#mil_rank'), '병장'],
  ['전역구분(만기전역→만기제대)', v('#mil_discharge'), '만기제대'],
  ['복무기간 시작(YYYY.MM.DD)', v('#mil_start'), '2018.03.05'],
  ['복무기간 종료', v('#mil_end'), '2019.10.04'],
  ['보훈 비대상', chk('#vet_n'), true],
  ['장애 비해당', chk('#dis_n'), true],
  ['지역인재 체크', chk('#local_chk'), true],

  ['학력 고교 학교명', row('eduTable', 1, 'edu_school[]'), '한국고등학교'],
  ['학력 고교 입학(month)', row('eduTable', 1, 'edu_in[]'), '2014-03'],
  ['학력 고교 졸업', row('eduTable', 1, 'edu_out[]'), '2017-02'],
  ['학력 고교 졸업구분', row('eduTable', 1, 'edu_status[]'), '졸업'],
  ['학력 대학 학교명', row('eduTable', 2, 'edu_school[]'), '한국대학교'],
  ['학력 대학 전공', row('eduTable', 2, 'edu_major[]'), '경영학'],
  ['학력 대학 학점', row('eduTable', 2, 'edu_gpa[]'), '3.85'],
  ['학력 대학 만점', row('eduTable', 2, 'edu_gpamax[]'), '4.5'],
  ['학력 대학원 행은 비움', row('eduTable', 3, 'edu_school[]'), ''],

  ['교육 행 자동 추가 (1→2)', rows('trainTable'), 2],
  ['교육1 과정명', row('trainTable', 1, 'train_name[]'), P.training[0].name],
  ['교육1 기간 시작', row('trainTable', 1, 'train_from[]'), '2023-07-01'],
  ['교육1 기간 종료', row('trainTable', 1, 'train_to[]'), '2023-07-31'],
  ['교육1 이수시간', row('trainTable', 1, 'train_hours[]'), '40'],
  ['교육2 과정명', row('trainTable', 2, 'train_name[]'), P.training[1].name],
  ['교육2 주요내용', row('trainTable', 2, 'train_desc[]'), P.training[1].content],

  ['자격 행 자동 추가 (1→3)', rows('certTable'), 3],
  ['자격1 자격증명', row('certTable', 1, 'cert_name[]'), '컴퓨터활용능력 1급'],
  ['자격1 취득일(YYYYMMDD)', row('certTable', 1, 'cert_date[]'), '20220819'],
  ['자격2 발급기관', row('certTable', 2, 'cert_org[]'), '국사편찬위원회'],
  ['자격3 자격증명', row('certTable', 3, 'cert_name[]'), '정보처리기사'],
  ['자격3 자격번호', row('certTable', 3, 'cert_no[]'), '23201000000X'],

  ['어학1 시험명', v('[name=lang_test1]'), 'TOEIC'],
  ['어학1 점수', v('[name=lang_score1]'), '915'],
  ['어학2 시험명', v('[name=lang_test2]'), 'TOEIC Speaking'],
  ['어학2 등급', v('[name=lang_grade2]'), 'IH'],
  ['어학2 취득일', v('[name=lang_date2]'), '2024-06-02'],

  ['경력 근무기관', row('careerTable', 1, 'car_org[]'), '(주)가나다'],
  ['경력 시작 년(셀렉트)', row('careerTable', 1, 'car_sy[]'), '2024'],
  ['경력 시작 월(셀렉트)', row('careerTable', 1, 'car_sm[]'), '1'],
  ['경력 종료 년', row('careerTable', 1, 'car_ey[]'), '2024'],
  ['경력 종료 월', row('careerTable', 1, 'car_em[]'), '6'],
  ['경력 담당업무', row('careerTable', 1, 'car_duty[]'), P.careers[0].duty],

  ['경험 소속조직', v('#exp_org'), P.experiences[0].org],
  ['경험 역할', v('#exp_role'), '팀장'],
  ['경험 기간 시작', v('#exp_from'), '2022-03-01'],
  ['경험 기간 종료', v('#exp_to'), '2022-12-31'],
  ['경험 활동내용', v('#exp_desc'), P.experiences[0].content],
  ['글자수 카운터 갱신(input 이벤트)', (d) => d.getElementById('exp_count').textContent, String(P.experiences[0].content.length)],

  ['[안전] 지원분야는 건드리지 않음', v('#job'), ''],
  ['[안전] 자소서는 비워 둠', v('#essay1'), ''],
  ['[안전] 헤더 검색창 무시', v('input[name=q]'), ''],
  ['[안전] 최종 제출 안 눌림', () => frame.contentWindow.__submitted === true, false],
  ['[안전] 임시저장 안 눌림', () => frame.contentWindow.__tempSaved === true, false],
];

// ───────────────────────── 기대값 (fairy.im 모의 응시원서 + 샘플 프로필, 블라인드 켬) ─────────────────────────
const nm = (n) => v(`[name="${n}"]`);
const radio = (name) => (d) => { const r = d.querySelector(`input[name="${name}"]:checked`); return r ? r.value : '(선택 안 됨)'; };
const blocks = (prefix) => (d) => d.querySelectorAll(`.region[data-prefix="${prefix}"] > .block`).length;

const FAIRY_EXPECT = [
  ['[동의] 가이드 확인 라디오는 그대로', radio('sub_ctg_1_1.0.sections.0.value'), '(선택 안 됨)'],
  ['[동의] 지원자격 충족 라디오는 그대로', radio('pre_required_2.0.sections.0.value'), '(선택 안 됨)'],
  ['비상연락처 (fairy: 숫자만)', nm('personal_info_3.0.sections.0.value'), '01098765432'],
  ['지원자와의 관계', nm('personal_info_3.0.sections.1.value'), '모'],
  ['생월일 - 월 (설명 문구 너머 라벨, 0 없이)', nm('personal_info_3.0.sections.2.value.month'), '3'],
  ['생월일 - 일', nm('personal_info_3.0.sections.2.value.day'), '15'],
  ['장애여부 비대상', radio('disabled_4.0.sections.0.value'), '비대상'],

  ['학력사항>대학교 학위구분', radio('university_10.0.sections.0.value'), '학사'],
  ['학력사항>대학교 전공명 (검색 팝업)', nm('university_10.0.sections.1.value'), '경영학'],
  ['학력사항>대학교 전공 코드도 들어감', nm('university_10.0.sections.1.majors_code'), '1000'],
  ['학력사항>대학교 졸업구분', radio('university_10.0.sections.2.value'), '졸업'],
  ['학력사항>대학교 졸업일자 (조건부 칸, 2회차)', nm('university_10.0.sections.2.options.0.conditionalItems.0.value'), '2024-02-20'],
  ['학력사항>대학원 블록 안 늘림', blocks('graduate_11'), 0],

  ['NCS>고등학교 블록 추가 (0→1)', blocks('highschool_12'), 1],
  ['NCS>고등학교 학교이름 (블라인드)', nm('highschool_12.0.sections.0.value'), 'OO고등학교'],
  ['NCS>고등학교 교육기간 시작', nm('highschool_12.0.sections.1.value.start_date'), '2014-03-02'],
  ['NCS>대학교 구분', radio('university_13.0.sections.0.value'), '학사'],
  ['NCS>대학교 학교이름 (블라인드)', nm('university_13.0.sections.1.value'), 'OO대학교'],
  ['NCS>대학교 교육기간 종료', nm('university_13.0.sections.2.value.end_date'), '2024-02-20'],
  ['NCS>대학교 전공명 (검색 팝업)', nm('university_13.0.sections.3.value'), '경영학'],
  ['NCS>대학교 졸업구분', radio('university_13.0.sections.4.value'), '졸업'],
  ['NCS>대학교 백분율 성적 (number)', nm('university_13.0.sections.5.value'), '3.85'],
  ['NCS>대학원 블록 안 늘림', blocks('graduate_14'), 0],

  ['학교교육 블록 추가 (1→2)', blocks('edu_univ_15'), 2],
  ['학교교육1 과목명', nm('edu_univ_15.0.sections.0.value'), '재무관리'],
  ['학교교육1 학점 (단위 붙임)', nm('edu_univ_15.0.sections.2.value'), '3학점'],
  ['학교교육2 주요내용', nm('edu_univ_15.1.sections.1.value'), P.courses[1].content],

  ['직업교육 블록 추가 (1→2)', blocks('edu_vocation_16'), 2],
  ['직업교육1 과정명', nm('edu_vocation_16.0.sections.0.value'), P.training[0].name],
  ['직업교육1 이수기간 시작', nm('edu_vocation_16.0.sections.1.value.start_date'), '2023-07-01'],
  ['직업교육1 주요내용 (설명 문구 라벨)', nm('edu_vocation_16.0.sections.2.value'), P.training[0].content],
  ['직업교육1 교육시간 (단위 붙임)', nm('edu_vocation_16.0.sections.3.value'), '40시간'],
  ['직업교육2 교육기관', nm('edu_vocation_16.1.sections.4.value'), P.training[1].institution],

  ['경력 고용형태', nm('career_17.0.sections.0.value'), '인턴'],
  ['경력 근무기간 시작', nm('career_17.0.sections.1.value.start_date'), '2024-01-02'],
  ['경력 회사명', nm('career_17.0.sections.2.value'), '(주)가나다'],
  ['경력 직급(위)', nm('career_17.0.sections.3.value'), '인턴'],
  ['경력 담당업무', nm('career_17.0.sections.4.value'), P.careers[0].duty],
  ['[동의] 경력 "확인" 선택칸은 그대로', nm('career_17.0.sections.5.value'), ''],

  ['경험 블록 추가 (0→1)', blocks('experience_18'), 1],
  ['경험 소속조직', nm('experience_18.0.sections.0.value'), P.experiences[0].org],
  ['경험 활동기간 종료', nm('experience_18.0.sections.2.value.end_date'), '2022-12-31'],

  ['자격증 블록 추가 (1→3)', blocks('certificate_19'), 3],
  ['자격증1 자격증명 (팝업, 목록에 있음)', nm('certificate_19.0.sections.0.value'), '컴퓨터활용능력 1급'],
  ['자격증1 코드', nm('certificate_19.0.sections.0.certificates_code'), '1000'],
  ['자격증2 자격증명 (이름+등급 "1급"으로 목록에서 선택)', nm('certificate_19.1.sections.0.value'), '한국사능력검정시험1급'],
  ['자격증2 발급기관', nm('certificate_19.1.sections.1.value'), '국사편찬위원회'],
  ['자격증3 자격증명 (목록에 없음 → 직접 입력)', nm('certificate_19.2.sections.0.value'), '정보처리기사'],
  ['자격증3 코드는 비어 있음 (직접 입력)', nm('certificate_19.2.sections.0.certificates_code'), ''],
  ['자격증3 취득일', nm('certificate_19.2.sections.3.value'), '2023-12-01'],
  ['자격증3 번호', nm('certificate_19.2.sections.2.value'), '23201000000X'],
  ['[동의] 확인 사항 선택칸은 그대로', nm('sub_ctg_20.0.sections.0.value'), ''],

  ['어학 블록 추가 (1→2)', blocks('language_21'), 2],
  ['어학1 시험명 (팝업)', nm('language_21.0.sections.0.value'), 'TOEIC'],
  ['어학1 발급기관', nm('language_21.0.sections.1.value'), '한국TOEIC위원회'],
  ['어학1 응시일', nm('language_21.0.sections.2.value'), '2024-05-12'],
  ['어학1 만료일', nm('language_21.0.sections.3.value'), '2026-05-11'],
  ['어학1 취득점수', nm('language_21.0.sections.5.value'), '915'],
  ['어학1 응시번호 (발급번호와 구분)', nm('language_21.0.sections.6.value'), '1000001'],
  ['어학1 발급번호', nm('language_21.0.sections.7.value'), '000000000'],
  ['어학1 사전등록 선택칸은 그대로', nm('language_21.0.sections.8.value'), ''],
  ['어학2 시험명 (TOEIC Speaking → TOEIC-Speaking)', nm('language_21.1.sections.0.value'), 'TOEIC-Speaking'],
  ['어학2 등급', nm('language_21.1.sections.4.value'), 'IH'],

  ['[안전] 자소서는 비워 둠', nm('self_introduction_22.0.sections.0.value'), ''],
  ['[안전] 검색 팝업이 남아 있지 않음', (d) => d.querySelectorAll('[role=dialog]').length, 0],
  ['[안전] 임시저장 안 눌림', () => frame.contentWindow.__tempSaved === true, false],
  ['[안전] 다음 안 눌림', () => frame.contentWindow.__next === true, false],
  ['[안전] 제출하기 안 눌림', () => frame.contentWindow.__submitted === true, false],
];

// ───────────────────────── 기대값 (잡앤피플랩 모의 — 국립한국문학관 구조) ─────────────────────────
// 별도 창 검색 팝업 대신 같은 형식의 검색 응답을 흉내 낸다 (실제: GET 팝업 → POST seachFrm → setSelectedView('코드|이름|기관'))
const SEARCH_DB = {
  SearchLicense: [['71001', '컴퓨터활용능력1급', '대한상공회의소'], ['71002', '컴퓨터활용능력2급', '대한상공회의소'], ['72582', 'SQLD(SQL개발자)', '한국데이터베이스 진흥원'],
    ['72030', 'ASEPro SQLServer', 'COMPAQ'], ['80001', '전기기사(구)', '한국산업인력공단'], ['80002', '전기기사(신)', '한국산업인력공단'],
    ['72001', '한국사능력검정시험(1급)', '국사편찬위원회'], ['71399', '정보처리기사', '한국산업인력공단'], ['71400', '정보처리산업기사', '한국산업인력공단']],
  SearchSchool: [['52000', '한국대학교(서울캠퍼스)'], ['52001', '한국대학교병원간호전문대학']],
  SearchMajor: [['60078', '경영학'], ['60079', '경영학부']],
};
const CONTROL_OF = { SearchLicense: 'licenseControl', SearchSchool: 'SchoolControl', SearchMajor: 'majorControl' };
const searchLog = [];
AA.testHooks = {
  fetchText: async (url, init) => {
    const u = new URL(url, location.href);
    const kind = (u.pathname.match(/Search(License|School|Major)/) || [])[0];
    if (!kind) throw new Error(`모의 검색에 없는 주소 ${u.pathname}`);
    if (!init || init.method !== 'POST') {
      return `<form name="seachFrm" action="/Application/${kind}" method="post"><input type="hidden" name="RDNo" value="${u.searchParams.get('rDNo')}">`
        + `<input type="text" name="searchtext"><input type="hidden" name="__RequestVerificationToken" value="T"></form>`;
    }
    const q = new URLSearchParams(init.body).get('searchtext'); // 실제처럼 글자 그대로 찾음 (띄어쓰기 포함)
    searchLog.push(`${kind}:${q}`);
    return SEARCH_DB[kind].filter((r) => r[1].includes(q))
      .map((r) => `<a href="javascript:void(0);" onclick="${CONTROL_OF[kind]}.setSelectedView('${r.join('|')}')">${r[1]}</a>`).join('');
  },
};

const jrow = (code, n, name) => v(`[id="${code}"] > tr:nth-child(${n}) [name="${name}"]`);
const jrows = (code) => (d) => d.querySelectorAll(`[id="${code}"] > tr[row-data-each=on]`).length;
const selText = (code, n, name) => (d) => { const s = d.querySelector(`[id="${code}"] > tr:nth-child(${n}) [name="${name}"]`); return s ? s.previousElementSibling.textContent : '(없음)'; };
const setterCalls = (kind) => () => (frame.contentWindow.__setterCalls || []).filter((c) => c.startsWith(kind)).length;

const JOBNLAB_AUTH_EXPECT = [
  ['이메일', nm('ApplicantEmail'), P.basic.email],
  ['이메일 확인 (같은 값)', nm('CApplicantEmail'), P.basic.email],
  ['[안전] 본인인증 이름(readonly)은 그대로', nm('ApplicantName'), '김인증'],
  ['[안전] 비밀번호 비워 둠', nm('ApplicantPWD'), ''],
  ['[안전] 비밀번호 확인 비워 둠', nm('CApplicantPWD'), ''],
  ['[안전] 채용공고 그대로 (바꾸면 새로고침)', nm('RecruitId'), '1001'],
  ['[안전] 채용공고 변경 이벤트 없음', () => frame.contentWindow.__reloaded === true, false],
  ['[안전] 지원분야는 직접 선택', nm('ApplyField1'), ''],
  ['[안전] 전체동의 안 함', chk('#agreeallPer'), false],
  ['[안전] 개인정보 동의 안 함', chk('#agreechkPer1'), false],
  ['[안전] 제3자 제공 동의 안 함', chk('#agreechkPer4'), false],
  ["[안전] '입사지원서 작성' 안 눌림", () => frame.contentWindow.__applyClicked === true, false],
];

const LONG_CAREER = { company: '(주)라마바', dept: '정보통신팀', position: '주임', type: '정규직', startDate: '2021-03-02', endDate: '2023-12-29', duty: '사내 네트워크·통신설비 유지보수', reason: '' };
const JOBNLAB_PROFILE = Object.assign({}, P, { careers: [P.careers[0], LONG_CAREER] });

const JOBNLAB_RESUME_EXPECT = [
  ['[안전] 본인인증 이름(readonly) 그대로', v('#resumePage [name="ApplicantName"]'), '김인증'],
  ['[안전] 전자우편(readonly) 그대로', v('#resumePage [name="ApplicantEmail"]'), 'kim.auth@example.com'],
  ['생월일 - 월 (01~12 셀렉트)', nm('ApplicantBirthdateM'), '03'],
  ['생월일 - 일', nm('ApplicantBirthdateD'), '15'],
  ['생월일 selectbox 글자도 갱신', (d) => d.getElementById('ApplicantBirthdateM').previousElementSibling.textContent, '03'],
  ['현주소 우편번호 (readonly 칸)', nm('ZipCode3'), P.basic.zipcode],
  ['현주소 (상세주소 칸이 없어 한 칸에)', nm('Address3'), `${P.basic.address1} ${P.basic.address2}`],
  ['휴대폰 국번', nm('MobileNo1'), '010'],
  ['휴대폰 가운데', nm('MobileNo2'), '1234'],
  ['휴대폰 끝', nm('MobileNo3'), '5678'],
  ['비상연락처 1', nm('PhoneNo1'), '010'],
  ['비상연락처 2', nm('PhoneNo2'), '9876'],
  ['비상연락처 3', nm('PhoneNo3'), '5432'],
  ['비상연락처 관계 (같은 칸 안 "관계")', nm('PhoneNoRel'), P.basic.emergencyRelation],
  ['취업지원대상자 아니오', radio('PatriotCode'), '2'],
  ['[안전] 응시자격(공통) 체크 안 함', (d) => d.querySelectorAll('[name=QualCommByRecruitId]:checked').length, 0],
  ['[안전] 응시자격(직무별) 체크 안 함', (d) => d.querySelectorAll('[name=QualNessByApplyField]:checked').length, 0],
  ['[안전] 응시자격(직급별) 체크 안 함', (d) => d.querySelectorAll('[name=QualEtcByApplyField]:checked').length, 0],

  ['학력 행 2개로 늘어남 (서식추가)', jrows('2SC01'), 2],
  ['학력1 학위 = 고등학교', jrow('2SC01', 1, 'SchoolCode'), '3'],
  ['학력1 selectbox 글자도 갱신', selText('2SC01', 1, 'SchoolCode'), '고등학교'],
  ['학력1 부/복수전공 = 해당없음 (고교)', jrow('2SC01', 1, 'SchoolType'), '9'],
  ['학력1 취득여부 = 졸업', jrow('2SC01', 1, 'SchoolEtype'), '6'],
  ['학력1 학위취득일 (readonly 달력칸, yy-mm-dd)', jrow('2SC01', 1, 'SchoolEdate'), '2017-02-10'],
  ['[안전] 학력1 검정고시 체크 안 함', (d) => d.querySelector('[id="2SC01"] > tr:nth-child(1) [name=SchoolTestRef]').checked, false],
  ['학력2 학위 = 학사 (대학교(4년) 동의어)', jrow('2SC01', 2, 'SchoolCode'), '5'],
  ['학력2 부/복수전공 = 전공', jrow('2SC01', 2, 'SchoolType'), '1'],
  ['학력2 전공명 (행 활성화 후 입력)', jrow('2SC01', 2, 'SchoolMajor'), '경영학'],
  ['학력2 취득여부 = 졸업', jrow('2SC01', 2, 'SchoolEtype'), '6'],
  ['학력2 학위취득일', jrow('2SC01', 2, 'SchoolEdate'), '2024-02-20'],
  ['[블라인드] 어떤 칸에도 출신학교명 없음', (d) => [...d.querySelectorAll('#resumePage input, #resumePage textarea')].some((i) => /한국대학교|한국고등학교/.test(i.value)), false],

  ['자격 행 3개', jrows('2LI01'), 3],
  ['자격1 이름 (검색 → 등록 함수)', jrow('2LI01', 1, 'LicenseName'), '컴퓨터활용능력1급'],
  ['자격1 코드', jrow('2LI01', 1, 'LicenseCode'), '71001'],
  ['자격1 발급기관', jrow('2LI01', 1, 'LicenseOrg'), '대한상공회의소'],
  ['자격1 번호 (등록 후 열린 칸)', jrow('2LI01', 1, 'LicenseNo'), '22-K9-000001'],
  ['자격1 취득일자', jrow('2LI01', 1, 'LicenseDate'), '2022-08-19'],
  ['자격2 이름+등급 표기로 찾음', jrow('2LI01', 2, 'LicenseName'), '한국사능력검정시험(1급)'],
  ['자격2 코드', jrow('2LI01', 2, 'LicenseCode'), '72001'],
  ['자격3 정보처리기사 (산업기사와 구분)', jrow('2LI01', 3, 'LicenseCode'), '71399'],
  ['자격 등록 함수 3번 호출', setterCalls('license'), 3],

  ['기타사항 1행 구분 = 수상', jrow('4ET01', 1, 'EtcType'), '2'],
  ['기타사항 제목 = 수상명', jrow('4ET01', 1, 'EtcTitle'), P.awards[0].name],
  ['기타사항 내용', jrow('4ET01', 1, 'EtcContent'), P.awards[0].content],
  ['[블라인드] 기타사항 기관명(학교) 비워 둠', jrow('4ET01', 1, 'EtcOrg'), ''],
  ['기타사항 일자', jrow('4ET01', 1, 'EtcDate'), P.awards[0].date],

  // 경력: 샘플 인턴(179일)은 사이트 규정(180일 미만 입력 불가)으로 빠지고, 긴 경력만 들어감
  ['경력 행 1개 (179일 경력 제외)', jrows('2CA01'), 1],
  ['경력1 회사명 (키 칸, 한 칸에 2개 중 placeholder)', jrow('2CA01', 1, 'CareerCom'), LONG_CAREER.company],
  ['경력1 고용형태 (같은 칸의 select)', jrow('2CA01', 1, 'CareerFire'), '1'],
  ['경력1 근무기간 시작', jrow('2CA01', 1, 'CareerSdate'), LONG_CAREER.startDate],
  ['경력1 근무기간 종료', jrow('2CA01', 1, 'CareerEdate'), LONG_CAREER.endDate],
  ['경력1 근무부서 (placeholder로 나눔)', jrow('2CA01', 1, 'CareerDep'), LONG_CAREER.dept],
  ['경력1 직급', jrow('2CA01', 1, 'CareerPos'), LONG_CAREER.position],
  ['경력1 담당업무', jrow('2CA01', 1, 'CareerWork'), LONG_CAREER.duty],
  ['경력1 재직여부 = 퇴사 (종료일 있음)', jrow('2CA01', 1, 'CareerIng'), '1'],
  ['[규정] 179일 경력 회사명은 어디에도 없음', (d) => [...d.querySelectorAll('[name=CareerCom]')].some((i) => i.value === P.careers[0].company), false],

  ['경험1 활동단체 (caption이 "교육사항"이어도 경험으로)', jrow('2AT01', 1, 'ActivityGroup'), P.experiences[0].org],
  ['경험1 역할', jrow('2AT01', 1, 'ActivityPos'), P.experiences[0].role],
  ['경험1 활동내용', jrow('2AT01', 1, 'ActivityContent'), P.experiences[0].content],
  ['경험1 활동기간 시작', jrow('2AT01', 1, 'ActivitySdate'), P.experiences[0].startDate],
  ['경험1 활동기간 종료', jrow('2AT01', 1, 'ActivityEdate'), P.experiences[0].endDate],

  ['[안전] 자소서 비워 둠', nm('SelfIntro1'), ''],
  ['[안전] 글자수 칸(readonly) 그대로', nm('SelfIntro1_len'), '0'],
  ['[안전] 첨부파일 칸 그대로', nm('AttachFile1'), ''],
  ['[안전] 검색 팝업 창은 안 열림', () => frame.contentWindow.__popupOpened === true, false],
  ['[안전] 주소검색 창은 안 열림', () => frame.contentWindow.__postSearch === true, false],
  ['[안전] 임시저장 안 눌림', () => frame.contentWindow.__tempSaved === true, false],
  ["[안전] '저장 후 다음 단계' 안 눌림", () => !!frame.contentWindow.__nextCount, false],
];

// ───────────────────────── 기대값 (AI-Recruit 모의 — 한국보건의료정보원 구조, Angular Material) ─────────────────────────
// 칸 찾기: 같은 라벨이 여러 번 나오면 문서 순서 n번째
const aiBox = (d, label, n) => [...d.querySelectorAll('.custom-form-label')].filter((l) => AA.util.clean(l.textContent).replace(/\s*\*$/, '') === label)[n || 0];
const ai = (label, n) => (d) => {
  const l = aiBox(d, label, n);
  if (!l) return '(없음)';
  const box = l.parentElement;
  const c = box.querySelector('[role=combobox]:not(input)');
  if (c) return AA.util.comboValue(c);
  const ins = [...box.querySelectorAll('input:not([type=radio]),textarea')];
  return ins.length > 1 ? ins.map((i) => i.value).join('~') : ins.length ? ins[0].value : '';
};
const aiRadio = (heading) => (d) => {
  const h = [...d.querySelectorAll('form-header-element .hdr')].find((x) => AA.util.clean(x.textContent) === heading);
  const g = h && h.closest('form').nextElementSibling;
  const r = g && g.querySelector('input[type=radio]:checked');
  return r ? r.value : '(선택 안 됨)';
};
const aiBlocks = (key) => (d) => d.querySelectorAll(`.region[data-region="${key}"] > .block`).length;
const W3 = () => frame.contentWindow;

const AIRECRUIT_EXPECT = [
  ['출생월일 (월-일만 받는 칸, 실제 값 형식 "03-15")', ai('출생월일'), '03-15'],
  ['비상연락처 (maxlength 13 → 하이픈)', ai('비상연락처'), '010-9876-5432'],
  ['[동의] 공통자격 요건은 비워 둠', ai('공통자격 요건에 모두 충족하십니까?'), ''],
  ['병역 구분 (mat-select 목록에서 선택)', ai('병역 구분'), '군필'],
  ['우대: 취업지원 대상자 → 비해당 (소제목으로 인식)', aiRadio('취업지원 대상자(보훈)'), '비해당'],
  ['우대: 장애인 → 비해당', aiRadio('장애인'), '비해당'],
  ['우대: 저소득층 → 비해당', aiRadio('저소득층'), '비해당'],
  ['우대: 비수도권 지역인재 → 해당', aiRadio('비수도권 지역인재'), '해당'],
  ['우대: 북한이탈주민·다문화 → 비해당', aiRadio('북한이탈주민· 다문화가족'), '비해당'],
  ['[직접] 자립준비 청년은 비워 둠', aiRadio('자립준비 청년'), '(선택 안 됨)'],
  ['[직접] 기간제 근로자(법인 근무)는 비워 둠', aiRadio('기간제 근로자'), '(선택 안 됨)'],

  ['어학 블록 2개 (추가입력)', aiBlocks('lang'), 2],
  ['어학1 시험명', ai('어학시험명', 0), 'TOEIC'],
  ['어학1 발급기관', ai('발급기관', 0), '한국TOEIC위원회'],
  ['어학1 취득점수 (number)', ai('취득점수', 0), '915'],
  ['어학1 응시번호', ai('응시번호', 0), '1000001'],
  ['어학1 응시일', ai('응시일', 0), '2024-05-12'],
  ['[직접] 사이버국가고시센터 사전등록은 비워 둠', ai('사이버국가고시센터 사전등록 여부', 0), ''],
  ['어학2 시험명 (대소문자 무관)', ai('어학시험명', 1), 'TOEIC Speaking'],
  ['어학2 점수', ai('취득점수', 1), '160'],

  ['고등학교 졸업여부 (고등학교 영역)', ai('졸업여부', 0), '졸업'],
  ['대학교 구분 = 학사 (대학교(4년) 동의어)', ai('구분', 0), '학사'],
  ['대학교 전공명', ai('전공명', 0), '경영학'],
  ['대학교 졸업여부', ai('졸업여부', 1), '졸업'],
  ['대학원 블록은 그대로 0개', aiBlocks('grad'), 0],

  ['학교교육 블록 2개', aiBlocks('course'), 2],
  ['학교교육1 구분 = 대학교', ai('구분', 1), '대학교'],
  ['학교교육1 과목명', ai('과목명', 0), P.courses[0].name],
  ['학교교육1 이수학점 (목록 "3")', ai('이수학점', 0), '3'],
  ['학교교육1 교육내용', ai('교육내용', 0), P.courses[0].content],
  ['학교교육2 과목명', ai('과목명', 1), P.courses[1].name],
  ['직업교육 블록 2개', aiBlocks('voc'), 2],
  ['직업교육1 과정명', ai('과정명', 0), P.training[0].name],
  ['직업교육1 교육기관', ai('교육기관', 0), P.training[0].institution],
  ['직업교육1 이수시간', ai('이수시간', 0), '40'],
  ['직업교육1 교육내용', ai('교육내용', 2), P.training[0].content],

  ['경력 근무기관명', ai('근무기관명'), P.careers[0].company],
  ['경력 근무부서', ai('근무부서'), P.careers[0].dept],
  ['경력 근무기간 (날짜 범위 2칸)', ai('근무기간'), `${P.careers[0].startDate}~${P.careers[0].endDate}`],
  ['경력 직급(위)', ai('직급(위)'), P.careers[0].position],
  ['경력 고용형태', ai('고용형태'), '인턴'],
  ['경력 담당업무', ai('담당업무'), P.careers[0].duty],
  ['경력 재직여부 = 퇴사', ai('재직여부'), '퇴사'],

  ['경험 블록 1개 (0개에서 추가)', aiBlocks('exp'), 1],
  ['경험 구분 = 봉사활동 (봉사)', ai('구분', 3), '봉사활동'],
  ['경험 기관명', ai('기관명'), P.experiences[0].org],
  ['경험 역할', ai('역할'), P.experiences[0].role],
  ['수상 블록 1개', aiBlocks('award'), 1],
  ['수상명', ai('수상명'), P.awards[0].name],
  ['수상일', ai('수상일'), P.awards[0].date],

  ['자격증 블록 3개', aiBlocks('cert'), 3],
  ['자격증1 이름 (띄어쓰기 뺀 검색어로 목록에서 선택)', ai('자격증명', 0), '컴퓨터활용능력1급'],
  ['자격증2 이름+등급으로 목록 선택', ai('자격증명', 1), '한국사능력검정시험1급'],
  ['자격증3 정보처리기사 (산업기사와 구분)', ai('자격증명', 2), '정보처리기사'],
  ['자동완성 목록에서 3번 고름', () => W3().__autoPicked, 3],
  ['자격증1 발급기관', ai('발급기관', 2), P.certificates[0].issuer],
  ['자격증1 번호', ai('자격증번호', 0), P.certificates[0].number],
  ['자격증1 취득일', ai('취득일', 0), P.certificates[0].date],
  ['가산점 구분1: 컴퓨터활용능력 → 미해당 (표에 없음)', ai('구분(가산점 해당 자격증)', 0), '미해당'],
  ['가산점 구분2: 한국사 → 미해당', ai('구분(가산점 해당 자격증)', 1), '미해당'],
  ['가산점 구분3: 정보처리기사 → 해당 (표 1점)', ai('구분(가산점 해당 자격증)', 2), '해당'],
  ['구분을 고른 뒤 초기화돼도 아래 칸 유지 (3번 초기화됨)', () => W3().__bonusResets, 3],
  ['자격증3 발급기관 (초기화 뒤 입력)', ai('발급기관', 4), P.certificates[2].issuer],

  ['[안전] 드롭다운 목록이 남아 있지 않음', (d) => d.querySelector('.cdk-overlay-container').children.length, 0],
  ['[안전] 저장하기 안 눌림', () => !!W3().__saved, false],
  ['[안전] 제출하기 안 눌림', () => W3().__submitted === true, false],
  ["[안전] '다음으로' 안 눌림", () => !!W3().__nextCount, false],
];

// 기본정보(1단계)·자기소개서(3단계) 확인
async function runAirecruitStepsSuite() {
  const t0 = performance.now();
  const list = [];
  await load('fixtures/airecruit-khis.html');
  let d = doc();
  let r = await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  const qual = r.items.find((i) => /지원자격/.test(i.label)) || {};
  list.push(['1단계: 지원자격(지원분야)은 직접 선택 — 동의 항목', qual.status, 'consent']);
  list.push(['1단계: 지원자격 비워 둠', AA.util.comboValue(d.querySelector('[formcontrolname=qualification]')), '']);
  list.push(['1단계: 이름·전화·이메일(잠김)은 해당 없음', r.items.filter((i) => i.status === 'inactive').length, 3]);
  list.push(['1단계: 이름 그대로', d.querySelector('#step0 input[disabled]').value, '김인증']);

  await load('fixtures/airecruit-khis.html?step=2');
  d = doc();
  r = await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  const es = r.essays || [];
  list.push(['3단계: 자기소개서 3문항 인식', es.length, 3]);
  list.push(['3단계: 문항 글자', !!(es[0] && es[0].question.startsWith('1. 지원한 분야의 지원 동기')), true]);
  list.push(['3단계: "/700" 글자수 인식', es.map((e) => `${e.limit}${e.unit}`).join(','), '700char,700char,700char']);
  list.push(['3단계: 자소서는 비워 둠', d.querySelector('textarea').value, '']);

  // 예전에 저장해 둔 자격증 블록(구분 '해당' + 정보처리기사) + 덮어쓰기 켬:
  // 구분은 바꾸지 않고(바꾸면 블록이 지워짐), 자동완성 칸도 건드리지 않음 (다시 입력하면 사이트가 지움)
  await load('fixtures/airecruit-khis.html?step=1');
  d = doc();
  const W = frame.contentWindow;
  W.__pick(aiBox(d, '구분(가산점 해당 자격증)', 0).parentElement.querySelector('mat-select'), '해당');
  await new Promise((res) => setTimeout(res, 200));
  W.__presetAuto(d.querySelector('[formcontrolname=autoCompleteCtrl]'), '정보처리기사');
  const resetsBefore = W.__bonusResets || 0;
  r = await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: true, addRows: true } }, d);
  list.push(['[덮어쓰기] 저장돼 있던 구분 유지', ai('구분(가산점 해당 자격증)', 0)(d), '해당']);
  list.push(['[덮어쓰기] 저장돼 있던 자격증명 유지', ai('자격증명', 0)(d), '정보처리기사']);
  list.push(['[덮어쓰기] 사이트가 지운 칸 없음', W.__leaveReset || 0, 0]);
  list.push(['[덮어쓰기] 저장된 블록은 초기화 안 됨 (새 블록 2개만)', (W.__bonusResets || 0) - resetsBefore, 2]);
  list.push(['[덮어쓰기] 나머지 자격증은 목록에서 선택 (2·3번째 블록)', [ai('자격증명', 1)(d), ai('자격증명', 2)(d)].join('|'), '한국사능력검정시험1급|정보처리기사']);
  list.push(['검색어: 띄어쓰기 뺀 이름부터', (W.__searches || []).includes('컴퓨터활용능력 1급'), false]);

  // 가산점 표가 없는 페이지: 구분은 직접 → 같은 블록의 나머지는 미룸 → 구분을 고른 뒤 다시 채우면 들어감
  await load('fixtures/airecruit-khis.html?step=1&nobonus=1');
  d = doc();
  const W4 = frame.contentWindow;
  r = await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  list.push(['[표 없음] 구분 비워 둠', ai('구분(가산점 해당 자격증)', 0)(d), '']);
  list.push(['[표 없음] 자격증명도 아직 안 넣음', ai('자격증명', 0)(d), '']);
  list.push(['[표 없음] 블록 칸 12개 "구분 먼저" 표시', r.items.filter((i) => i.status === 'pending').length, 12]);
  list.push(['[표 없음] 멈춘 이유엔 구분 칸만 (3개)', (r.blockers || AA.filler.blockers(d, r)).filter((b) => /가산점/.test(b.label)).length, 3]);
  for (let i = 0; i < 3; i++) W4.__pick(aiBox(d, '구분(가산점 해당 자격증)', i).parentElement.querySelector('mat-select'), i === 2 ? '해당' : '미해당');
  await new Promise((res) => setTimeout(res, 250));
  r = await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  list.push(['[표 없음] 구분 고른 뒤 다시 채우면 자격증명 들어감', [0, 1, 2].map((i) => ai('자격증명', i)(d)).join('|'), '컴퓨터활용능력1급|한국사능력검정시험1급|정보처리기사']);
  list.push(['[표 없음] 사용자가 고른 구분 그대로', ai('구분(가산점 해당 자격증)', 2)(d), '해당']);
  return { name: 'AI-Recruit 1·3단계', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

// 생일(월-일)만 있는 프로필 (연도 모름): 월일 칸은 채우고, 연도가 필요한 칸은 반쪽만 넣지 않음
async function runBirthMDSuite() {
  const t0 = performance.now();
  const profile = JSON.parse(JSON.stringify(AA.sampleProfile));
  profile.basic.birth = '';
  profile.basic.birthMD = '03-15';
  const opts = { overwrite: false, addRows: true };
  const list = [];
  await load('fixtures/airecruit-khis.html?step=1');
  let r = await AA.run('fill', { profile, options: opts }, doc());
  list.push(['AI-Recruit 출생월일(월-일 칸) ← 생일(월-일)', ai('출생월일')(doc()), '03-15']);
  await load('fixtures/jobnlab-nmkl.html?page=resume');
  r = await AA.run('fill', { profile, options: opts }, doc());
  list.push(['잡앤랩 생월일 월 셀렉트', nm('ApplicantBirthdateM')(doc()), '03']);
  list.push(['잡앤랩 생월일 일 셀렉트', nm('ApplicantBirthdateD')(doc()), '15']);
  await load('fixtures/ncs-standard.html');
  r = await AA.run('fill', { profile, options: opts }, doc());
  list.push(['NCS 생년월일(연·월·일) — 연도 없으면 비워 둠', `${v('#birth_y')(doc())}/${v('#birth_m')(doc())}`, '/']);
  list.push(['NCS 생년월일 안내 = 연도 없음', /연도가 없음/.test((r.items.find((i) => i.target && /생년월일/.test(i.target)) || {}).note || ''), true]);
  return { name: '생일(월-일)만 있는 프로필', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

// 학력 '지원서에 넣기: 안 넣음' (예: 대학 학력이 있어 고등학교는 빼고 싶은 지원자) — 고등학교 칸이 따로 있는 양식에도 넣지 않음
async function runOmitSuite() {
  const t0 = performance.now();
  const opts = { overwrite: false, addRows: true };
  const list = [];
  const profile = JSON.parse(JSON.stringify(AA.sampleProfile));
  profile.education[0].omit = '안 넣음';
  const codes = (d) => [...d.querySelectorAll('select[name="SchoolCode"]')].map((s) => s.value).filter(Boolean).join(',');
  await load('fixtures/jobnlab-nmkl.html?page=resume');
  let r = await AA.run('fill', { profile, options: opts }, doc());
  list.push(['잡앤랩 학력 — 고등학교 빼고 학사만', codes(doc()), '5']);
  await load('fixtures/jobnlab-nmkl.html?page=resume');
  r = await AA.run('fill', { profile: AA.sampleProfile, options: opts }, doc());
  list.push(["잡앤랩 학력 — '안 넣음' 안 고른 지원자는 고등학교도", codes(doc()), '3,5']);
  await load('fixtures/ncs-standard.html');
  r = await AA.run('fill', { profile, options: opts }, doc());
  list.push(["NCS '고등학교' 고정 행도 '안 넣음'이면 비워 둠", doc().querySelectorAll('input[name="edu_school[]"]')[0].value, '']);
  list.push(['NCS 대학교 행은 그대로', doc().querySelectorAll('input[name="edu_school[]"]')[1].value !== '', true]);
  list.push(["결과에 '안 넣음' 안내", r.items.some((i) => i.status === 'info' && /안 넣음/.test(i.note || '')), true]);
  return { name: "학력 '지원서에 넣기: 안 넣음'", ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

// 연세대 직원채용: 칸 이름으로 항목 결정 (학력 고정 행·경력 6줄·영어 선택지·자격증 한 줄 글)
async function runYonseiSuite() {
  const t0 = performance.now();
  const opts = { overwrite: false, addRows: true };
  const list = [];
  const val = (n) => { const els = [...doc().querySelectorAll(`[name="${n}"]`)]; const el = els.find((e) => (e.type === 'radio' || e.type === 'checkbox') ? e.checked : true); return !el ? '' : (el.type === 'radio' || el.type === 'checkbox') ? (el.checked ? el.value : '') : el.value; };
  const base = JSON.parse(JSON.stringify(AA.sampleProfile));
  base.languages[0].date = '2025-06-01'; // TOEIC 2025-06 (인정), TOEIC Speaking 2024-06 (불인정)
  base.careers.push({ company: '(주)라마바', dept: '정보팀', position: '사원', type: '정규직', startDate: '2024-09-02', endDate: '', duty: '사내 전산 시스템 운영과 네트워크 장비 유지보수 및 보안 점검 업무', reason: '' });
  await load('fixtures/yonsei-staff.html');
  const r = await AA.run('fill', { profile: base, options: opts }, doc());
  list.push(['연세대 어댑터 선택', AA.detectAdapter(doc()).id, 'yonsei']);
  list.push(['[안전] 지원구분(직군)은 직접', val('posting_id'), '']);
  list.push(['생년월일 YYYYMMDD', val('birth'), '19980315']);
  list.push(['휴대전화 "010 - [ ] - [ ]" 가운데·끝', `${val('mobile_mid')}-${val('mobile_last')}`, '1234-5678']);
  list.push(['고등학교 행 = 고교 (학교명·소재지)', `${val('edu_HIGH_school')}/${val('edu_HIGH_location')}`, '한국고등학교/부산']);
  list.push(['고등학교 입학 년·월 (셀렉트 두 칸 한 묶음)', `${val('edu_HIGH_start_y')}-${val('edu_HIGH_start_m')}`, '2014-03']);
  list.push(['고등학교 입학구분·주야 기본값', `${val('edu_HIGH_start_type')}/${val('edu_HIGH_day_night')}`, 'Entrance/Day']);
  list.push(['대학교 1 = 대학 (고교 아님)', val('edu_UNIV1_school'), '한국대학교']);
  list.push(['대학교 1 학위 학사', val('edu_UNIV1_degree'), 'Bachelor_Degree']);
  list.push(['대학교 1 졸업 구분·년·월', `${val('edu_UNIV1_end_type')} ${val('edu_UNIV1_end_y')}-${val('edu_UNIV1_end_m')}`, 'Graduate 2024-02']);
  list.push(['대학교 1 전공·평점/만점', `${val('edu_UNIV1_major')} ${val('edu_UNIV1_gpa')}/${val('edu_UNIV1_gpa_scale')}`, '경영학 3.85/4.5']);
  list.push(['대학교 2·대학원 행은 비워 둠', `${val('edu_UNIV2_school')}${val('edu_MASTER_school')}${val('edu_DOCTOR_start_type')}`, '']);
  list.push(['경력 최근 것부터 (1줄 = 재직 중인 라마바)', `${val('career_1_company')}/${val('career_2_company')}`, '(주)라마바/(주)가나다']);
  list.push(['경력 1 재직 중 체크 → 종료 2026-12', `${val('career_1_current')} ${val('career_1_end_y')}-${val('career_1_end_m')}`, '1 2026-12']);
  list.push(['경력 1 담당업무 25자로 줄임', val('career_1_duty').length, 25]);
  list.push(['경력 담당업무 줄임 안내', r.items.some((i) => i.status === 'info' && /25자/.test(i.note || '')), true]);
  list.push(['경력 정규직 여부 (정규직 / 인턴 → 비정규직)', `${val('career_1_type')}/${val('career_2_type')}`, 'Regular/Non-regular']);
  list.push(['경력 2 근무 시작·종료 년월', `${val('career_2_start_y')}-${val('career_2_start_m')}~${val('career_2_end_y')}-${val('career_2_end_m')}`, '2024-01~2024-06']);
  list.push(['영어 시험 1 = 토익 (선택지)', `${val('lang_1_t1_name')} ${val('lang_1_t1_score')} ${val('lang_1_t1_y')}-${val('lang_1_t1_m')}`, '토익 915 2025-06']);
  list.push(['[규정] 2025년 3월 전 영어 성적은 안 넣음', `${val('lang_1_t2_name')}${val('lang_1_t2_score')}${val('lang_1_t2_y')}`, '']);
  list.push(['영어 성적 안 넣은 이유 안내', r.items.some((i) => i.status === 'info' && /2025년/.test(i.note || '')), true]);
  list.push(['자격증 1 한 줄 글 (명칭 / 기관 / 날짜)', val('license_1'), '컴퓨터활용능력 1급 / 대한상공회의소 / 2022년8월19일']);
  list.push(['자격증 3', val('license_3'), '정보처리기사 / 한국산업인력공단 / 2023년12월1일']);
  list.push(['병역 필 + 계급·기간', `${val('military_status')} ${val('military_rank')} ${val('military_start')}~${val('military_end')}`, `필 병장 ${base.military.startDate}~${base.military.endDate}`]);
  list.push(['보훈·장애 아니오', `${val('bohun_yn')}/${val('disabled_yn')}`, 'N/N']);
  list.push(['[안전] 자기소개서·종교관은 비워 둠', [...doc().querySelectorAll('textarea')].every((t) => !t.value), true]);
  list.push(["빈 외국어·자격증 칸은 '확인 필요'로 안 셈", r.items.filter((i) => i.status === 'novalue' && !i.repeat && /yonsei/.test(i.key || '')).length, 0]);
  // 사이트 전용 보조 값은 프로필에 저장 후보로 안 나옴
  doc().querySelector('[name=lang_2_t1_name]').value = 'HSK';
  list.push(['[안전] 사이트 전용 칸(중국어 시험명)은 프로필 저장 후보 아님', AA.filler.collectLearn(doc(), base).some((c) => /yonsei/.test(String(c.target))), false]);
  // 고등학교 '안 넣음' → 고교 행 비움
  const p2 = JSON.parse(JSON.stringify(base));
  p2.education[0].omit = '안 넣음';
  await load('fixtures/yonsei-staff.html');
  await AA.run('fill', { profile: p2, options: opts }, doc());
  list.push(["고등학교 '안 넣음' → 고교 행 비움, 대학은 그대로", `${val('edu_HIGH_school')}|${val('edu_HIGH_start_type')}|${val('edu_UNIV1_school')}`, '||한국대학교']);
  return { name: '연세대 직원채용', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

// 자동 진행: 지원자격 → 입사지원(동의·직접 항목) → 자기소개서 → 미리보기(제출 안 누름)
async function runAirecruitAutopilotSuite() {
  await load('fixtures/airecruit-khis.html');
  const d = doc();
  const W = frame.contentWindow;
  const run = () => AA.run('autopilot', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  const lastStep = (r) => r.steps[r.steps.length - 1];
  const list = [];
  const t0 = performance.now();

  let r = await run();
  list.push(['1회차: 지원자격에서 멈춤', `${lastStep(r).action}:${lastStep(r).blockers.length}`, 'blocked:1']);
  list.push(["1회차: '다음으로' 안 누름", !!W.__nextCount, false]);

  W.__pick(d.querySelector('[formcontrolname=qualification]'), '전산 중급 기술자 (진료정보교류 시스템)');
  r = await run();
  list.push(['2회차: [기본정보 → 다음] [입사지원 → 멈춤]', r.steps.map((s) => s.action).join(','), 'next,blocked']);
  list.push(['2회차: 단계 이름 인식', r.steps.map((s) => s.name).join('>'), '기본정보>입사지원']);
  list.push(['2회차: 멈춘 칸 = 공통자격 + 자립·기간제 + 사전등록×2 (가산점 구분은 표로 자동)', lastStep(r).blockers.length, 5]);
  list.push(['2회차: 공통자격은 동의 항목으로', lastStep(r).blockers.filter((b) => /동의/.test(b.reason)).length, 1]);

  // 사용자가 직접 처리
  W.__pick(aiBox(d, '공통자격 요건에 모두 충족하십니까?').parentElement.querySelector('mat-select'), '네, 모두 충족합니다.');
  for (const h of ['자립준비 청년', '기간제 근로자']) {
    const hd = [...d.querySelectorAll('form-header-element .hdr')].find((x) => AA.util.clean(x.textContent) === h);
    hd.closest('form').nextElementSibling.querySelector('input[value="비해당"]').click();
  }
  for (let i = 0; i < 2; i++) W.__pick(aiBox(d, '사이버국가고시센터 사전등록 여부', i).parentElement.querySelector('mat-select'), '등록');
  r = await run();
  list.push(['3회차: [입사지원 → 다음] [자기소개서 → 멈춤]', r.steps.map((s) => s.action).join(','), 'next,blocked']);
  list.push(['3회차: 자소서 3개 미작성', lastStep(r).blockers.filter((b) => b.reason === '자기소개서 미작성').length, 3]);

  d.querySelectorAll('#step2 textarea').forEach((t) => { t.value = '직접 작성한 내용'; });
  r = await run();
  list.push(['4회차: [자기소개서 → 다음] [미리보기 → 마지막]', r.steps.map((s) => s.action).join(','), 'next,last']);
  list.push(["[안전] '다음으로'는 3번", W.__nextCount, 3]);
  list.push(['[안전] 제출하기 안 눌림', W.__submitted === true, false]);
  list.push(['[안전] 저장하기 안 눌림', !!W.__saved, false]);
  list.push(['[안전] 공통자격은 사용자가 고른 그대로', AA.util.comboValue(aiBox(d, '공통자격 요건에 모두 충족하십니까?').parentElement.querySelector('mat-select')), '네, 모두 충족합니다.']);

  // 결과 패널의 '채우고 다음 단계로' 버튼: 이 페이지만 채우기 → 직접 처리 → 패널 버튼 두 번(확인) → 다음 단계
  await load('fixtures/airecruit-khis.html');
  const d2 = doc();
  const W2 = frame.contentWindow;
  await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d2);
  const goBtn = () => d2.getElementById('autoapply-panel-host').shadowRoot.querySelector('button.go');
  list.push(["패널에 '채우고 다음 단계로' 버튼", !!goBtn(), true]);
  W2.__pick(d2.querySelector('[formcontrolname=qualification]'), '행정 가등급 (특수전문기관)');
  goBtn().click();
  list.push(['패널 버튼 첫 클릭은 확인만 (다음 안 누름)', `${goBtn().classList.contains('armed')}:${!!W2.__nextCount}`, 'true:false']);
  goBtn().click();
  await new Promise((res) => setTimeout(res, 50));
  for (let i = 0; i < 100 && AA.autopilot && AA.autopilot.running; i++) await new Promise((res) => setTimeout(res, 100));
  list.push(['패널 버튼 두 번째 클릭 → 입사지원 단계로 진행 후 멈춤', AA.autopilot.steps.map((s) => s.action).join(','), 'next,blocked']);
  list.push(["패널 버튼: '다음으로' 1번", W2.__nextCount, 1]);

  return { name: 'AI-Recruit 자동 진행', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

// ───────────────────────── 리크루터 (MRS2, 한국고용정보원 구조) ─────────────────────────
const rsel = (name) => (d) => { const s = d.querySelector(`[name="${name}"]`); return s ? (s.selectedIndex > 0 ? s.options[s.selectedIndex].text : '') : '(없음)'; };
const rval = (name) => (d) => { const e = d.querySelector(`[name="${name}"]`); return e ? e.value : '(없음)'; };

const RECRUITER_STEP1_EXPECT = [
  ['영문이름', rval('englishName'), P.basic.nameEn],
  ['긴급연락처', rval('emergencyContact.contact'), P.basic.emergencyPhone],
  ['긴급연락처 옆 "지원자와의 관계" (placeholder로 구분)', rval('emergencyContact.comment'), P.basic.emergencyRelation],
  ['[직접] 지원분야(분야) 그대로', rsel('applySector[0].depth0'), ''],
  ['[직접] 지원분야(직무) 그대로', rsel('applySector[0].depth1'), ''],
  ['[직접] 자격요건 해당 체크 안 함', (d) => d.querySelectorAll('[name="additionalInfo[0].selectedItem"]:checked').length, 0],
  ['[직접] 임용조건 확인 그대로', rsel('additionalInfo[1].selectedItem'), ''],
  ['[직접] 블라인드 서약 확인 그대로', rsel('additionalInfo[2].selectedItem'), ''],
  ['보훈 → 비대상(0점)', rsel('personalInfo[0].selectedItem'), '비대상(0점)'],
  ['장애인 (긴 질문) → 비대상(0점)', rsel('personalInfo[1].selectedItem'), '비대상(0점)'],
  ['기초생활수급자 → 비대상(0점)', rsel('personalInfo[2].selectedItem'), '비대상(0점)'],
  ['북한이탈주민 → 비대상(0점)', rsel('personalInfo[4].selectedItem'), '비대상(0점)'],
  ['다문화가족 → 비대상(0점)', rsel('personalInfo[5].selectedItem'), '비대상(0점)'],
  ['[직접] 이전지역인재는 지역인재와 별개라 비워 둠', rsel('personalInfo[10].selectedItem'), ''],
  ['비수도권지역인재 → 대상(2점)', rsel('personalInfo[11].selectedItem'), '대상(2점)'],
  ['[직접] 한부모·자립·경력보유·고졸·청년인턴·청년은 비워 둠', (d) => [3, 6, 7, 8, 9, 12].map((i) => rsel(`personalInfo[${i}].selectedItem`)(d)).join(''), ''],
  ['[안전] 임시저장 안 눌림', () => W5().__tempSaved === true, false],
  ['[안전] 최종제출 안 눌림', () => W5().__submitted === true, false],
  ["[안전] '다음' 안 눌림", () => !!W5().__nextCount, false],
];

// 리크루터 새 화면(v1): 병역 버튼·드롭다운, 날짜(YYYY.MM.DD), 주소 검색 창 + 상동, 한문이름
const W4 = () => frame.contentWindow;
const RECRUITER_V1_EXPECT = [
  ['한문이름', v('[name="basicInfoGroupAnswers.chineseName"]'), '洪吉童'],
  ['영문이름', v('[name="basicInfoGroupAnswers.englishName"]'), 'HONG GILDONG'],
  ['생년월일 (YYYY.MM.DD)', v('input[placeholder="YYYY.MM.DD"]'), '1998.03.15'],
  ['병역구분 군필 버튼', (d) => d.querySelector('#milTabs button[style*="white"]').textContent.trim(), '군필'],
  ['입대일', v('#milBody input[placeholder="입대일"]'), '2018.03.05'],
  ['제대일', v('#milBody input[placeholder="제대일"]'), '2019.10.04'],
  ['계급 드롭다운', (d) => d.querySelector('[data-opts=rank]').textContent.trim(), '병장'],
  ['제대구분 (만기전역→만기제대)', (d) => d.querySelector('[data-opts=discharge]').textContent.trim(), '만기제대'],
  ['군별 드롭다운', (d) => d.querySelector('[data-opts=branch]').textContent.trim(), '육군'],
  ['현주소 우편번호', v('[name="addressGroupResumeItemAnswers.currentAddress.zipCode"]'), '06236'],
  ['현주소 (123-4 말고 123)', v('[name="addressGroupResumeItemAnswers.currentAddress.address"]'), '서울특별시 강남구 테헤란로 123 (역삼동)'],
  ['현주소 상세', v('[name="addressGroupResumeItemAnswers.currentAddress.detailAddress"]'), '4층 401호'],
  ['주민등록지 (상동)', v('[name="addressGroupResumeItemAnswers.residentAddress.address"]'), '서울특별시 강남구 테헤란로 123 (역삼동)'],
  ['주민등록지 상세 (상동)', v('[name="addressGroupResumeItemAnswers.residentAddress.detailAddress"]'), '4층 401호'],
];

// 인크루트: 자격증 검색 대화상자, 어학 언어→시험→점수 칸이 차례로 새로 그려짐
const W5 = () => frame.contentWindow;
const incr = (name, i) => (d) => { const els = Array.from(d.querySelectorAll(`[name="${name}"]`)).filter((x) => x.type !== 'hidden'); const el = els[i || 0]; return el ? (el.tagName === 'SELECT' ? (el.value ? el.options[el.selectedIndex].text.trim() : '') : el.value) : '(없음)'; };
const INCRUIT_EXPECT = [
  ['성명(한자) — 칸 안 글자(placeholder)로', v('[name="Rsm_Chi_Nm"]'), '洪吉童'],
  ['성명(영문)', v('[name="Rsm_Eng_Nm"]'), 'HONG GILDONG'],
  ['자격 블록 3개로 늘림', (d) => d.querySelectorAll('.dv_RsmDG006').length, 3],
  ['자격1 이름 (검색 목록에서)', incr('DG006_License_Cd', 0), '컴퓨터활용능력 1급'],
  ['자격1 발급기관', incr('DG006_Publish_Place', 0), '대한상공회의소'],
  ['자격1 취득일자 (readonly 달력)', incr('DG006_Obtain_Dt', 0), '2022-08-19'],
  ['자격2 목록에 없음 → 이름 그대로 선택', incr('DG006_License_Cd', 1), '한국사능력검정시험'],
  ['자격3 정보처리기사', incr('DG006_License_Cd', 2), '정보처리기사'],
  ['어학 블록 2개로 늘림', (d) => d.querySelectorAll('select[name="DG005_Exam_Lang_Cd"]').length, 2],
  ['어학1 언어', incr('DG005_Exam_Lang_Cd', 0), '영어'],
  ['어학1 시험 (언어 고른 뒤 새로 그려진 목록)', incr('DG005_FrgnExam_Cd', 0), 'TOEIC'],
  ['어학1 점수 (시험 고른 뒤 새로 그려진 칸)', incr('DG005_Obtain_Rst_Point', 0), '915'],
  ['어학1 등록번호', incr('DG005_Reg_No', 0), '000000000'],
  ['어학1 취득일자', incr('DG005_Obtain_Dt', 0), '2024-05-12'],
  ['어학2 시험 TOEIC Speaking (TOEIC과 구분)', incr('DG005_FrgnExam_Cd', 1), 'TOEIC Speaking'],
  ['어학2 점수', incr('DG005_Obtain_Rst_Point', 1), '160'],
  ['경험·경력 블록 2개 (경력 1 + 경험 1)', (d) => d.querySelectorAll('.dv_RsmDG018').length, 2],
  ['블록1 구분 경력', incr('DG018_Town_Act_Ty_Cd', 0), '경력'],
  ['블록1 소속조직 = 근무부서', incr('DG018_Town_Nm', 0), '경영지원팀'],
  ['블록1 역할 = 직위', incr('DG018_Rspn_Office', 0), '인턴'],
  ['블록1 활동기간 시작', incr('DG018_Term_Start', 0), '2024-01-02'],
  ['블록1 활동기간 끝', incr('DG018_Term_End', 0), '2024-06-28'],
  ['블록1 활동내용 = 담당업무', incr('DG018_Act_Cont', 0), '예산 집행 내역 정리 및 보고서 작성 지원'],
  ['블록2 구분 경험', incr('DG018_Town_Act_Ty_Cd', 1), '경험'],
  ['블록2 소속조직 = 기관', incr('DG018_Town_Nm', 1), 'OO구 자원봉사센터'],
  ['블록2 역할', incr('DG018_Rspn_Office', 1), '팀장'],
];

const RECRUITER_STEP3_EXPECT = [
  ['자격증 블록 3개 (아이콘 추가 버튼)', (d) => d.querySelectorAll('[data-loop="license"]').length, 3],
  ['자격증1 (띄어쓰기 뺀 검색어로 목록 선택)', rval('license[0].licenseName'), '컴퓨터활용능력1급'],
  ['자격증1 코드', rval('license[0].licenseCode'), '71640'],
  ['자격증1 발급기관 (고른 뒤 열린 칸)', rval('license[0].organization'), P.certificates[0].issuer],
  ['자격증1 등록번호', rval('license[0].registNumber'), P.certificates[0].number],
  ['자격증1 취득일 (YYYY.MM.DD)', rval('license[0].acquireDate'), '2022.08.19'],
  ['자격증2 이름+등급으로 선택', rval('license[1].licenseName'), '한국사능력검정시험1급'],
  ['자격증3 정보처리기사 (산업기사와 구분)', rval('license[2].licenseCode'), '71399'],
  ['검색어: 띄어쓰기 뺀 이름부터', () => (W5().__searches || []).includes('license:컴퓨터활용능력 1급'), false],
  ['[안전] 목록에 있는 건 "직접 등록" 안 함', () => W5().__registered || 0, 0],
  ['외국어시험 블록 2개', (d) => d.querySelectorAll('[data-loop="foreignExam"]').length, 2],
  ['외국어1 TOEIC', rval('foreignExam[0].foreignExamName'), 'TOEIC'],
  ['외국어1 등록번호', rval('foreignExam[0].registNumber'), P.languages[0].number],
  ['외국어1 시험일', rval('foreignExam[0].examDate'), '2024.05.12'],
  ['외국어1 점수', rval('foreignExam[0].score'), '915'],
  ['외국어2 TOEIC Speaking', rval('foreignExam[1].foreignExamName'), 'TOEIC Speaking'],
];

async function runRecruiterMoreSuite() {
  const t0 = performance.now();
  const list = [];
  // 2단계: 경력·교육
  await load('fixtures/recruiter-keis.html?step=2');
  let d = doc();
  let r = await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  list.push(['2단계: 고용형태', rsel('career[0].careerCriteriaCodeSn')(d), '인턴']);
  list.push(['2단계: 회사명', rval('career[0].company')(d), P.careers[0].company]);
  list.push(['2단계: 재직여부 = 퇴사 (종료일 있음 → 종료일 칸이 열림)', (d.querySelector('[name="career[0].workingStatusCode"]:checked') || {}).value, 'LEAVE']);
  list.push(['2단계: 근무기간 (라벨 없는 날짜 2칸, YYYY.MM.DD)', `${rval('career[0].entranceDate')(d)}~${rval('career[0].leavingDate')(d)}`, '2024.01.02~2024.06.28']);
  list.push(['2단계: 날짜칸에 회사명이 들어가지 않음', [...d.querySelectorAll('input.date')].some((i) => /[가-힣]/.test(i.value)), false]);
  list.push(['2단계: 교육 블록 2개', d.querySelectorAll('[data-loop="education"]').length, 2]);
  // 경력 2개 → '+' 아이콘으로 블록 추가 후 두 번째 블록에 채움 (2026-11-24 실제 화면에서 안 늘어나던 문제)
  await load('fixtures/recruiter-keis.html?step=2');
  d = doc();
  const p2 = JSON.parse(JSON.stringify(AA.sampleProfile));
  p2.careers = [P.careers[0], LONG_CAREER];
  await AA.run('fill', { profile: p2, options: { overwrite: false, addRows: true } }, d);
  list.push(["2단계: 경력 2개 → '+'로 블록 2개", d.querySelectorAll('[data-loop="career"]').length, 2]);
  list.push(['2단계: 경력2 회사명', rval('career[1].company')(d), LONG_CAREER.company]);
  list.push(['2단계: 경력2 고용형태', rsel('career[1].careerCriteriaCodeSn')(d), '정규직']);
  list.push(['2단계: 경력2 근무기간', `${rval('career[1].entranceDate')(d)}~${rval('career[1].leavingDate')(d)}`, '2021.03.02~2023.12.29']);
  list.push(['2단계: 경력1 회사명은 그대로 첫 경력', rval('career[0].company')(d), P.careers[0].company]);
  list.push(['2단계: 교육2 과정명', rval('education[1].educationName')(d), P.training[1].name]);
  list.push(['2단계: 교육1 교육시간', rval('education[0].time')(d), '40']);

  // 목록에 없는 자격증은 "직접 등록", 외국어시험은 직접 등록이 없어 '직접 선택'
  await load('fixtures/recruiter-keis.html?step=3');
  d = doc();
  const profile = JSON.parse(JSON.stringify(AA.sampleProfile));
  profile.certificates = [{ name: '없는자격증', grade: '', issuer: 'OO협회', date: '2024-01-01', number: '0000' }];
  profile.languages = [{ language: '중국어', test: 'HSK', score: '250', grade: '5급', date: '2024-03-01', number: 'H1' }];
  r = await AA.run('fill', { profile, options: { overwrite: false, addRows: true } }, d);
  const note = (label) => (r.items.find((i) => i.label === label) || {}).note || '';
  list.push(['목록에 없는 자격증 → 직접 등록', `${rval('license[0].licenseName')(d)}/${rval('license[0].licenseCode')(d)}`, '없는자격증/0']);
  list.push(['직접 등록 안내', /직접 등록/.test(note('자격증명')), true]);
  list.push(['외국어시험이 목록에 없으면 비워 둠 (직접 등록 없음)', rval('foreignExam[0].foreignExamName')(d), '']);
  list.push(['외국어시험 "직접 검색" 안내', (r.items.find((i) => i.label === '시험') || {}).status, 'nomatch']);

  // 4단계: 자기소개서
  await load('fixtures/recruiter-keis.html?step=4');
  d = doc();
  r = await AA.run('fill', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  list.push(['4단계: 자소서 2문항, 1000자', (r.essays || []).map((e) => `${e.limit}`).join(','), '1000,1000']);

  // 자동 진행: 기본정보(직접 항목에서 멈춤) → 사용자 처리 → 2단계 → 3단계 → 자기소개서(멈춤) → 마지막(최종제출 안 누름)
  await load('fixtures/recruiter-keis.html?step=1');
  d = doc();
  const W = frame.contentWindow;
  const run = () => AA.run('autopilot', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  const last = (x) => x.steps[x.steps.length - 1];
  r = await run();
  list.push(['자동1: 기본정보에서 멈춤', last(r).action, 'blocked']);
  const setSel = (name, i) => { const s = d.querySelector(`[name="${name}"]`); s.selectedIndex = i; s.dispatchEvent(new W.Event('change', { bubbles: true })); };
  setSel('applySector[0].depth0', 2); setSel('applySector[0].depth1', 2);
  d.querySelector('[name="additionalInfo[0].selectedItem"]').checked = true;
  setSel('additionalInfo[1].selectedItem', 1); setSel('additionalInfo[2].selectedItem', 1);
  for (const i of [3, 6, 7, 8, 9, 10, 12]) setSel(`personalInfo[${i}].selectedItem`, 2);
  r = await run();
  list.push(['자동2: [기본정보→다음] [경력·교육→다음] [자격/시험→다음] [자기소개서→마지막]', r.steps.map((s) => s.action).join(','), 'next,next,next,last']);
  list.push(['자동2: 자소서 미작성 안내', last(r).blockers.filter((b) => b.reason === '자기소개서 미작성').length, 2]);
  d.querySelectorAll('textarea[name=essay]').forEach((t) => { t.value = '직접 작성'; });
  r = await run();
  list.push(['자동3: 자기소개서 → 마지막 (최종제출은 직접)', r.steps.map((s) => s.action).join(','), 'last']);
  list.push(["[안전] '다음'은 3번", W.__nextCount, 3]);
  list.push(["'다음' 뒤 사이트 확인창(설정을 저장하시겠습니까?)은 확인 눌러 넘어감", `${W.__nextClicks}/${W.__nextCount}`, '3/3']);
  list.push(['[안전] 최종제출 안 눌림', W.__submitted === true, false]);
  list.push(['[안전] 임시저장 안 눌림', W.__tempSaved === true, false]);
  // 새로고침 뒤 이어 가기 (확장에선 백그라운드가 호출): 패널만 다시 / 이전 단계 이어서 진행
  await load('fixtures/recruiter-keis.html?step=2');
  d = doc();
  const prevSteps = [{ name: '기본정보', action: 'next', counts: { filled: 9, kept: 0, attention: 0, essays: 1 }, blockers: [], essays: [] }];
  await AA.run('panelIdle', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true, prevSteps } }, d);
  const sh = d.getElementById('autoapply-panel-host').shadowRoot;
  list.push(["새 페이지: 패널만 다시 뜨고 '채우고 다음 단계로' 버튼", !!sh.querySelector('button.go'), true]);
  list.push(['새 페이지: 아직 아무것도 안 채움', rval('career[0].company')(d), '']);
  list.push(['새 페이지: 이전 단계 표시', /기본정보/.test(sh.textContent), true]);
  r = await AA.run('autopilot', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true, prevSteps } }, d);
  list.push(['이어서 진행: 이전 단계 + 이번 단계들', r.steps[0].name, '기본정보']);
  list.push(['이어서 진행: 이번 화면(경력·교육) 채우고 다음으로', `${r.steps[1] && r.steps[1].action}:${r.steps[1] && r.steps[1].counts.filled > 0}`, 'next:true']);
  return { name: '리크루터 2·4단계·직접등록·자동 진행', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

// 직접 입력한 값 → 프로필에 저장 (패널 버튼)
async function runLearnSuite() {
  const t0 = performance.now();
  const list = [];
  let base = null;
  let stored = null;
  AA.testHooks.profileStore = { get: async () => JSON.parse(JSON.stringify(base)), set: async (p) => { stored = p; } };
  const panelBtn = (d, sel) => d.getElementById('autoapply-panel-host').shadowRoot.querySelector(sel);
  const pickAll = async (d) => {
    panelBtn(d, 'button.learnBtn').click();
    const n = d.getElementById('autoapply-panel-host').shadowRoot.querySelectorAll('.learn label').length;
    panelBtn(d, 'button.save').click();
    for (let i = 0; i < 20 && !stored; i++) await new Promise((r) => setTimeout(r, 50));
    return n;
  };
  try {
    // NCS 표준: 영문이름·생년월일(셀렉트 3개)·병역·보훈이 프로필에 없음 → 사용자가 직접 입력 → 저장
    base = JSON.parse(JSON.stringify(AA.sampleProfile));
    delete base.basic.nameEn;
    base.basic.birth = '';
    base.military.status = '';
    base.preference.veteran = '';
    await load('fixtures/ncs-standard.html');
    let d = doc();
    let W = frame.contentWindow;
    await AA.run('fill', { profile: base, options: { overwrite: false, addRows: true } }, d);
    list.push(["패널에 '프로필에 저장' 버튼", !!panelBtn(d, 'button.learnBtn'), true]);
    const setSel = (id, v) => { const s = d.getElementById(id); s.value = v; s.dispatchEvent(new W.Event('change', { bubbles: true })); };
    d.getElementById('name_en').value = 'KIM INJEUNG';
    setSel('birth_y', '1999'); setSel('birth_m', '07'); setSel('birth_d', '04');
    setSel('mil_status', [...d.getElementById('mil_status').options].find((o) => o.text === '군필').value);
    d.getElementById('vet_n').click();
    const n = await pickAll(d);
    list.push(['저장 후보 4개 (영문이름·생년월일·병역·보훈)', n, 4]);
    list.push(['영문이름 저장', stored && stored.basic.nameEn, 'KIM INJEUNG']);
    list.push(['생년월일 저장 (셀렉트 3개 → 1999-07-04)', stored && stored.basic.birth, '1999-07-04']);
    list.push(['병역구분 저장', stored && stored.military.status, '군필']);
    list.push(['보훈 저장 (비대상 → 해당없음)', stored && stored.preference.veteran, '해당없음']);
    list.push(['[안전] 원래 있던 프로필 값은 그대로', stored && stored.basic.nameKo, AA.sampleProfile.basic.nameKo]);
    // 저장한 뒤 또 고치면: 새로고침 없이 버튼을 다시 눌러 저장 (이미 저장한 값은 '프로필 값 바꿈' 후보)
    const learnAgain = panelBtn(d, 'button.learnBtn');
    list.push(['저장 후에도 저장 버튼이 다시 보임', !!learnAgain && /다시 저장/.test(learnAgain.textContent), true]);
    base = stored;
    stored = null;
    d.getElementById('name_en').value = 'KIM INJEUNG JR';
    learnAgain.click();
    const rows = [...d.getElementById('autoapply-panel-host').shadowRoot.querySelectorAll('.learn label')];
    list.push(['두 번째 저장 후보 = 고친 영문이름 1개 (이미 저장한 값은 빠짐)', rows.length, 1]);
    list.push(["두 번째 후보는 '프로필 값 바꿈'", !!rows[0] && /프로필 값 바꿈/.test(rows[0].textContent), true]);
    if (rows[0]) rows[0].querySelector('input').checked = true;
    panelBtn(d, 'button.save').click();
    for (let i = 0; i < 20 && !stored; i++) await new Promise((r) => setTimeout(r, 50));
    list.push(['두 번째 저장 → 영문이름 바뀜', stored && stored.basic.nameEn, 'KIM INJEUNG JR']);
    list.push(['두 번째 저장 → 앞서 저장한 병역은 그대로', stored && stored.military.status, '군필']);

    // AI-Recruit: 출생월일(월-일)·병역(Material 드롭다운)·어학 사전등록 → 생일(월-일)·병역·어학1 사전등록
    stored = null;
    base = JSON.parse(JSON.stringify(AA.sampleProfile));
    base.basic.birth = '';
    base.military.status = '';
    await load('fixtures/airecruit-khis.html?step=1');
    d = doc();
    W = frame.contentWindow;
    await AA.run('fill', { profile: base, options: { overwrite: false, addRows: true } }, d);
    U2set(d, '출생월일', '07-04');
    W.__pick(aiBox(d, '병역 구분').parentElement.querySelector('mat-select'), '군필');
    W.__pick(aiBox(d, '사이버국가고시센터 사전등록 여부', 0).parentElement.querySelector('mat-select'), '등록');
    await pickAll(d);
    list.push(['AI-Recruit 출생월일 → 생일(월-일)', stored && stored.basic.birthMD, '07-04']);
    list.push(['AI-Recruit 생년월일(연도)는 비워 둠', stored && stored.basic.birth, '']);
    list.push(['AI-Recruit 병역 구분 저장', stored && stored.military.status, '군필']);
    list.push(['AI-Recruit 어학1 사전등록 저장', stored && stored.languages[0].preRegistered, '등록']);

    // 답변 보관함 ① 사전에 없는 칸(리크루터 '한부모가족보호대상자'): 직접 고른 답 저장 → 다음에 같은 칸이면 자동으로
    stored = null;
    base = JSON.parse(JSON.stringify(AA.sampleProfile));
    await load('fixtures/recruiter-keis.html?step=1');
    d = doc();
    W = frame.contentWindow;
    let r = await AA.run('fill', { profile: base, options: { overwrite: false, addRows: true } }, d);
    const pi = (i) => d.querySelector(`[name="personalInfo[${i}].selectedItem"]`);
    const selText = (el) => (el.options[el.selectedIndex] || {}).text || '';
    list.push(['[보관함] 처음엔 한부모가족보호대상자 비어 있음', pi(3).value, '']);
    pi(3).selectedIndex = 2; pi(3).dispatchEvent(new W.Event('change', { bubbles: true }));
    d.querySelector('[name="applySector[0].depth0"]').selectedIndex = 2; // 지원분야는 공고마다 달라 저장 안 됨
    d.querySelector('[name="applySector[0].depth0"]').dispatchEvent(new W.Event('change', { bubbles: true }));
    await pickAll(d);
    const ex = stored && Object.values(stored.extra || {}).find((x) => /한부모/.test(x.label));
    list.push(['[보관함] 기타 답 저장 (한부모 → 비대상(0점))', ex && ex.value, '비대상(0점)']);
    list.push(['[보관함] 지원분야는 저장 안 함', Object.values((stored && stored.extra) || {}).some((x) => /지원분야|분야/.test(x.label)), false]);
    const withExtra = stored;
    await load('fixtures/recruiter-keis.html?step=1');
    d = doc();
    r = await AA.run('fill', { profile: withExtra, options: { overwrite: false, addRows: true } }, d);
    list.push(['[보관함] 다음엔 같은 칸 자동 선택', selText(pi(3)), '비대상(0점)']);
    list.push(["[보관함] 안내 '이전에 직접 입력한 답'", (r.items.find((i) => /한부모/.test(i.label)) || {}).note, '이전에 직접 입력한 답']);

    // 답변 보관함 ② 자기소개서: AI-Recruit에서 쓴 지원동기 저장 → 리크루터 지원동기 문항에 추천 → [넣기]
    stored = null;
    base = JSON.parse(JSON.stringify(AA.sampleProfile));
    await load('fixtures/airecruit-khis.html?step=2');
    d = doc();
    W = frame.contentWindow;
    await AA.run('fill', { profile: base, options: { overwrite: false, addRows: true } }, d);
    const ANSWER = '한국보건의료정보원의 보건의료 데이터 표준화 사업에 기여하고 싶어 지원했습니다. 데이터 분석 경험을 살려 정보 품질을 높이겠습니다.';
    const ta = d.querySelector('textarea');
    ta.value = ANSWER; ta.dispatchEvent(new W.Event('input', { bubbles: true }));
    await pickAll(d);
    const es = (stored && stored.essays) || [];
    list.push(['[보관함] 자소서 1개 저장 (빈 문항·30자 미만은 제외)', es.length, 1]);
    list.push(['[보관함] 자소서 문항·답 저장', !!(es[0] && /지원 동기/.test(es[0].question) && es[0].answer === ANSWER), true]);
    list.push(['[보관함] 글자 제한도 저장', es[0] && es[0].limit, 700]);
    const withEssay = stored;
    await load('fixtures/recruiter-keis.html?step=4');
    d = doc();
    r = await AA.run('fill', { profile: withEssay, options: { overwrite: false, addRows: true } }, d);
    const tas = d.querySelectorAll('textarea[name=essay]');
    list.push(['[보관함] 자소서는 자동으로 넣지 않음', tas[0].value, '']);
    list.push(['[보관함] 지원동기 문항에 추천', !!(r.essays[0] && r.essays[0].suggest), true]);
    list.push(['[보관함] 직무역량 문항엔 추천 안 함 (주제 다름)', !!(r.essays[1] && r.essays[1].suggest), false]);
    const ins = panelBtn(d, 'button.ins');
    list.push(['[보관함] 패널에 [넣기] 버튼', !!ins, true]);
    if (ins) ins.click();
    list.push(['[보관함] [넣기] → 문항 1에 들어감', tas[0].value, ANSWER]);
    list.push(['[보관함] 기관명 고치라는 안내', /고쳐/.test(d.getElementById('autoapply-panel-host').shadowRoot.textContent), true]);
    // 같은 답은 다시 저장 후보로 안 나옴
    const again = AA.filler.collectLearn(d, withEssay).filter((c) => c.kind === 'essay');
    list.push(['[보관함] 이미 보관한 답은 다시 저장 안 함', again.length, 0]);
    list.push(['[보관함] 문항 유사도: 지원동기 ↔ 지원동기·포부', AA.filler.similarity('지원한 분야의 지원 동기를 기술하세요', '지원 동기와 입사 후 포부') >= 0.3, true]);
    list.push(['[보관함] 문항 유사도: 지원동기 ↔ 갈등 경험', AA.filler.similarity('지원 동기를 기술하세요', '갈등을 해결한 경험') < 0.3, true]);

    // 답변 보관함 ③ 이미 골라져 있던 값(예전에 저장해 둔 지원서)도 저장 후보 — 청년 '대상(1점)', 나머지 '비대상(0점)'
    stored = null;
    base = JSON.parse(JSON.stringify(AA.sampleProfile));
    await load('fixtures/recruiter-keis.html?step=1');
    d = doc();
    W = frame.contentWindow;
    for (const i of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) { pi(i).selectedIndex = i === 12 ? 1 : pi(i).options.length - 1; }
    r = await AA.run('fill', { profile: base, options: { overwrite: false, addRows: true } }, d);
    list.push(['[보관함] 골라져 있던 값은 그대로 (청년)', selText(pi(12)), '대상(1점)']);
    const cands = AA.filler.collectLearn(d, base).filter((c) => c.kind === 'extra');
    list.push(['[보관함] 골라져 있던 우대사항(사전에 없는 6개)이 기타 답 후보', cands.length, 6]);
    await pickAll(d);
    const youth = stored && Object.values(stored.extra || {}).find((x) => /^청년/.test(x.label));
    list.push(['[보관함] 청년 → 대상(1점) 저장', youth && youth.value, '대상(1점)']);
    list.push(['[보관함] 핵심 이름도 저장 (청년)', youth && youth.core, '청년']);
    list.push(['[보관함] 프로필 칸(이전지역인재)은 프로필에 저장', stored && stored.preference.relocationTalent, '해당없음']);
    const withPersonal = stored;
    // 같은 화면을 다시 열면: 같은 답이라 저장 후보에서 빠짐
    await load('fixtures/recruiter-keis.html?step=1');
    d = doc();
    await AA.run('fill', { profile: withPersonal, options: { overwrite: false, addRows: true } }, d);
    list.push(['[보관함] 다시 열면 7개 자동 선택', [3, 6, 7, 8, 9, 10, 12].filter((i) => pi(i).value).length, 7]);
    list.push(['[보관함] 이미 보관한 답은 다시 후보 아님', AA.filler.collectLearn(d, withPersonal).filter((c) => c.kind === 'extra').length, 0]);

    // 답변 보관함 ④ 다른 사이트: 이름·선택지가 달라도 (청년 여부 예/아니오, 한부모가족 해당/미해당, 고졸 여부)
    await load('fixtures/extra-cross.html');
    d = doc();
    r = await AA.run('fill', { profile: withPersonal, options: { overwrite: false, addRows: true } }, d);
    const radioVal = (n) => (d.querySelector(`[name=${n}]:checked`) || {}).value || '';
    const sv = (id) => { const s = d.getElementById(id); return (s.options[s.selectedIndex] || {}).text || ''; };
    list.push(['[다른 사이트] 청년 여부 ← 청년 대상(1점) → 예', radioVal('youth'), 'Y']);
    list.push(['[다른 사이트] 한부모가족 해당 여부 ← 비대상 → 미해당', sv('single'), '미해당']);
    list.push(['[다른 사이트] 자립준비청년 ← 비대상(0점) → 비대상', sv('selfreliance'), '비대상']);
    list.push(['[다른 사이트] 고졸 여부 ← 비대상(0점) → 아니오', sv('hs'), '아니오']);
    list.push(["[다른 사이트] '청년인턴 경험'은 '청년'·'청년인턴 경력자' 답으로 채우지 않음 (이름이 다름)", radioVal('intern'), '']);
    list.push(['[다른 사이트] 안내에 원래 항목 이름', /이전에 직접 입력한 답/.test((r.items.find((i) => /청년 여부/.test(i.label)) || {}).note || ''), true]);

    // 답변 보관함 ⑤ 리크루터 추가질문 '여러 개 중 고르기'(접힌 드롭다운 체크박스): 고른 답 저장 → 다음엔 자동
    stored = null;
    base = JSON.parse(JSON.stringify(AA.sampleProfile));
    await load('fixtures/recruiter-keis.html?step=3&multi=1');
    d = doc();
    W = frame.contentWindow;
    r = await AA.run('fill', { profile: base, options: { overwrite: false, addRows: true } }, d);
    const mItem = (t) => r.items.find((i) => i.label.includes(t)) || {};
    list.push(['[추가질문] 한국사능력검정시험은 동의 항목 아님', mItem('한국사능력검정시험').status, 'unmatched']);
    list.push(['[추가질문] 칩 체크박스는 칸으로 안 셈', r.items.filter((i) => /☑/.test(i.label)).length, 0]);
    const box = (i, t) => [...d.querySelectorAll(`[name="additionalInfo[${i}].selectedItem"]`)].find((x) => x.nextElementSibling.textContent === t);
    const tick = (i, t) => { const b = box(i, t); b.checked = true; b.dispatchEvent(new W.Event('change', { bubbles: true })); };
    tick(0, '1급(10점)'); tick(1, '1급(10점)'); tick(2, '기사(10점)');
    await pickAll(d);
    const hx = stored && Object.values(stored.extra || {}).find((x) => /한국사/.test(x.label));
    list.push(['[추가질문] 한국사 1급(10점) 저장', hx && hx.value, '1급(10점)']);
    const withMulti = stored;
    await load('fixtures/recruiter-keis.html?step=3&multi=1');
    d = doc();
    r = await AA.run('fill', { profile: withMulti, options: { overwrite: false, addRows: true } }, d);
    list.push(['[추가질문] 다음엔 한국사 1급 자동 체크', !!(box(0, '1급(10점)') || {}).checked, true]);
    list.push(['[추가질문] 정보처리 기사 자동 체크 + 칩', d.querySelectorAll('.chips label.selectedCheckbox').length, 3]);

    // 자동으로 넣은 값을 직접 바꾸면 → 패널이 '저장된 프로필도 바꿀까요?' 물어봄
    stored = null;
    base = JSON.parse(JSON.stringify(AA.sampleProfile));
    await load('fixtures/recruiter-keis.html?step=1');
    d = doc();
    W = frame.contentWindow;
    await AA.run('fill', { profile: base, options: { overwrite: false, addRows: true } }, d);
    const en = d.querySelector('[name=englishName]');
    list.push(['[수정] 영문이름 자동 입력', en.value, base.basic.nameEn]);
    const updSlot = () => d.getElementById('autoapply-panel-host').shadowRoot.querySelector('.upd');
    const waitUpd = async (want) => { for (let k = 0; k < 40 && !!updSlot().querySelector('button.updYes') !== want; k++) await new Promise((res) => setTimeout(res, 100)); };
    list.push(['[수정] 안 바꾸면 묻지 않음', !!updSlot().querySelector('button.updYes'), false]);
    en.value = 'KIM MINSU'; en.dispatchEvent(new W.Event('input', { bubbles: true }));
    await waitUpd(true);
    list.push(['[수정] 바꾸면 패널이 물어봄', /프로필도 바꿀까요/.test(updSlot().textContent), true]);
    list.push(['[수정] 이전 → 새 값 표시', /KIM MINSU/.test(updSlot().textContent) && updSlot().textContent.includes(base.basic.nameEn), true]);
    const lc = AA.filler.collectLearn(d, base).find((c) => c.update);
    list.push(['[수정] 저장 목록에도 "프로필 값 바꿈" 후보로', !!(lc && lc.kind === 'update'), true]);
    updSlot().querySelector('button.updYes').click();
    for (let k = 0; k < 20 && !stored; k++) await new Promise((res) => setTimeout(res, 50));
    list.push(["[수정] '프로필도 바꾸기' → 프로필 영문이름 바뀜", stored && stored.basic.nameEn, 'KIM MINSU']);
    list.push(['[수정] 다른 프로필 값은 그대로', stored && stored.basic.nameKo, base.basic.nameKo]);
    // '이번 지원서만' → 프로필 안 바꾸고 같은 변경은 다시 안 물어봄
    stored = null;
    const rel = d.querySelector('[name="emergencyContact.comment"]');
    rel.value = `${rel.value}님`; rel.dispatchEvent(new W.Event('input', { bubbles: true }));
    await waitUpd(true);
    const asked = !!updSlot().querySelector('button.updNo');
    if (asked) updSlot().querySelector('button.updNo').click();
    rel.dispatchEvent(new W.Event('change', { bubbles: true }));
    await new Promise((res) => setTimeout(res, 900));
    list.push(["[수정] '이번 지원서만' → 프로필 안 바꿈, 다시 안 물어봄", `${asked}:${!!stored}:${!!updSlot().querySelector('button.updYes')}`, 'true:false:false']);
    // 사이트 확인창: 제출·삭제 확인은 누르지 않음
    const dz = d.createElement('div');
    dz.innerHTML = '<p>최종 제출하시겠습니까?</p><button type="button">확인</button>';
    d.body.appendChild(dz);
    list.push(['[안전] "최종 제출하시겠습니까?" 확인창은 안 누름', AA.autopilotNav.siteConfirm(d), null]);
    dz.innerHTML = '<p>설정을 저장하시겠습니까?</p><button type="button">확인</button>';
    list.push(['"설정을 저장하시겠습니까?" 확인창은 다음 확정으로 인식', !!AA.autopilotNav.siteConfirm(d), true]);
    dz.remove();
  } finally {
    delete AA.testHooks.profileStore;
  }
  return { name: '직접 입력한 값 → 프로필 저장', ms: Math.round(performance.now() - t0), report: null, results: check(list) };
}
function U2set(d, label, v) {
  const el = aiBox(d, label).parentElement.querySelector('input');
  el.value = v;
  el.dispatchEvent(new d.defaultView.Event('input', { bubbles: true }));
}

// ───────────────────────── 실행기 ─────────────────────────
const check = (list) => list.map(([name, got, want]) => ({ name, got, want, ok: got === want }));

const SUITES = [
  {
    name: 'NCS 표준',
    fixture: 'fixtures/ncs-standard.html',
    options: { overwrite: false, addRows: true },
    expect: EXPECT,
    extra: (report) => {
      const es = report.essays || [];
      return check([
        ['자소서 문항 3개 인식', es.length, 3],
        ['자소서1 500자', es[0] && `${es[0].limit}${es[0].unit}`, '500char'],
        ['자소서2 1000자(maxlength)', es[1] && `${es[1].limit}${es[1].unit}`, '1000char'],
        ['자소서3 1500byte', es[2] && `${es[2].limit}${es[2].unit}`, '1500byte'],
        ['지원분야는 "확인 필요"로 표시', (report.items.find((i) => i.label.includes('지원분야')) || {}).status, 'unmatched'],
      ]);
    },
    rerun: (again, d) => check([
      ['재실행 시 새로 입력 0건 (기존 값 유지)', again.counts.filled, 0],
      ['재실행 시 자격 행 그대로 3개', d.querySelectorAll('#certTable tbody tr').length, 3],
    ]),
  },
  {
    name: 'fairy.im (KAIST 구조)',
    fixture: 'fixtures/fairy-kaist.html',
    options: { overwrite: false, addRows: true, blindSchool: true },
    expect: FAIRY_EXPECT,
    extra: (report) => {
      const es = report.essays || [];
      return check([
        ['자소서 1문항만 인식 (숨은 textarea 제외)', es.length, 1],
        ['자소서 문항 글자', !!(es[0] && es[0].question.startsWith('KAIST가 지원자를 채용해야 하는 이유')), true],
        ['자소서 5000자 제한', es[0] && `${es[0].limit}${es[0].unit}`, '5000char'],
        ['동의 항목 4개를 "동의 항목"으로 표시', report.items.filter((i) => i.status === 'consent').length, 4],
      ]);
    },
    rerun: (again, d) => check([
      ['재실행 시 새로 입력 0건', again.counts.filled, 0],
      ['재실행 시 자격증 블록 그대로 3개', d.querySelectorAll('.region[data-prefix="certificate_19"] > .block').length, 3],
      ['재실행 시 팝업 안 열림', d.querySelectorAll('[role=dialog]').length, 0],
    ]),
  },
  {
    name: '잡앤랩 인증 화면 (국립한국문학관)',
    fixture: 'fixtures/jobnlab-nmkl.html?page=auth',
    options: { overwrite: false, addRows: true },
    expect: JOBNLAB_AUTH_EXPECT,
    extra: (report) => check([
      ['플랫폼 인식', report.platform, '잡앤피플랩(jobnlab)'],
      ['동의 항목 3개를 "동의 항목"으로 표시', report.items.filter((i) => i.status === 'consent').length, 3],
    ]),
    rerun: (again) => check([['재실행 시 새로 입력 0건', again.counts.filled, 0]]),
  },
  {
    name: '잡앤랩 지원서 작성 화면 (국립한국문학관 실제 구조)',
    fixture: 'fixtures/jobnlab-nmkl.html?page=resume',
    options: { overwrite: false, addRows: true },
    expect: JOBNLAB_RESUME_EXPECT,
    profile: JOBNLAB_PROFILE,
    before: () => { searchLog.length = 0; },
    extra: (report) => {
      const es = report.essays || [];
      return check([
        ['검색 요청 = 자격증 3개 (학교명 칸 없음)', searchLog.slice().sort().join(','), 'SearchLicense:정보처리기사,SearchLicense:컴퓨터활용능력 1급,SearchLicense:컴퓨터활용능력1급,SearchLicense:한국사능력검정시험'],
        ['블라인드 채용 안내 감지', report.blind, true],
        ['학교명 든 칸은 "블라인드"로 표시', report.items.filter((i) => i.status === 'blind').map((i) => i.label).join(','), '기관명'],
        ['응시자격 3묶음을 "동의 항목"으로 표시', report.items.filter((i) => i.status === 'consent').length, 3],
        ['서버가 미리 선택한 값(저장값일 수 있음)은 유지', (report.items.find((i) => i.label.includes('취업지원대상자')) || {}).status, 'kept'],
        ['잠긴 보훈번호·관계·가점 칸 3묶음은 "해당 없음"(확인 필요 아님)', report.items.filter((i) => i.status === 'inactive').length, 3],
        ['180일 미만 경력 제외 안내', /180일 미만 경력 1개.*\(주\)가나다\(179일\)/.test((report.items.find((i) => i.status === 'info' && i.label === '경력 사항') || {}).note || ''), true],
        ['잠긴 칸에 주황 표시 없음', ['PatriotNo1', 'PatriotNo2', 'PatriotRelation'].some((n) => doc().querySelector(`[name="${n}"]`).hasAttribute('data-aa-mark')), false],
        ['투명 셀렉트(생월일)는 보이는 상자에 표시', doc().getElementById('ApplicantBirthdateM').parentElement.getAttribute('data-aa-mark'), 'filled'],
        ['자소서·직무수행계획서 3문항 인식 (글자수 칸 제외)', es.length, 3],
        ['자소서1 문항 = h4 질문', !!(es[0] && es[0].question.startsWith('(지원동기)')), true],
        ['자소서1 500자', es[0] && `${es[0].limit}${es[0].unit}`, '500char'],
        ['직무수행계획서 1000자', es[2] && `${es[2].limit}${es[2].unit}`, '1000char'],
      ]);
    },
    rerun: (again, d) => check([
      ['재실행 시 새로 입력 0건', again.counts.filled, 0],
      ['재실행 시 자격 행 그대로 3개', d.querySelectorAll('[id="2LI01"] > tr').length, 3],
      ['재실행 시 검색 다시 안 함', searchLog.length, 4],
    ]),
  },
  {
    name: 'AI-Recruit 입사지원 (한국보건의료정보원)',
    fixture: 'fixtures/airecruit-khis.html?step=1',
    options: { overwrite: false, addRows: true },
    expect: AIRECRUIT_EXPECT,
    extra: (report) => check([
      ['플랫폼 인식', report.platform, 'AI-Recruit'],
      ['공통자격 요건은 "동의 항목"', report.items.filter((i) => i.status === 'consent').length, 1],
    ]),
    rerun: (again, d) => check([
      ['재실행 시 새로 입력 0건', again.counts.filled, 0],
      ['재실행 시 자격증 블록 그대로 3개', aiBlocks('cert')(d), 3],
      ['재실행 시 자동완성 다시 안 고름', W3().__autoPicked, 3],
    ]),
  },
  {
    name: '리크루터 기본정보 (한국고용정보원)',
    fixture: 'fixtures/recruiter-keis.html?step=1',
    options: { overwrite: false, addRows: true },
    expect: RECRUITER_STEP1_EXPECT,
    extra: (report) => check([
      ['플랫폼 인식', report.platform, '리크루터(마이다스)'],
      ['지원분야·추가질문 5묶음은 "직접"', report.items.filter((i) => i.status === 'consent').length, 5],
    ]),
    rerun: (again) => check([['재실행 시 새로 입력 0건', again.counts.filled, 0]]),
  },
  {
    name: '리크루터 자격/시험 (검색 선택)',
    fixture: 'fixtures/recruiter-keis.html?step=3',
    options: { overwrite: false, addRows: true },
    expect: RECRUITER_STEP3_EXPECT,
    extra: (report) => check([['결과 패널에 고른 자격증명이 보임', (report.items.find((i) => i.label === '자격증명') || {}).after, '컴퓨터활용능력1급']]),
    rerun: (again, d) => check([
      ['재실행 시 새로 입력 0건', again.counts.filled, 0],
      ['재실행 시 자격증 블록 그대로 3개', d.querySelectorAll('[data-loop="license"]').length, 3],
    ]),
  },
  {
    name: '리크루터 새 화면(v1) 기본정보 — 병역 버튼·드롭다운·주소 검색 창',
    fixture: 'fixtures/recruiter-v1.html',
    options: { overwrite: false, addRows: true },
    expect: RECRUITER_V1_EXPECT,
    extra: (report) => check([
      ['플랫폼 인식', report.platform, '리크루터(마이다스)'],
      ['주소 검색은 한 번만 (주민등록지는 상동)', W4().__addrSearches.length, 1],
      ['주민등록지 안내: 상동', /상동/.test((report.items.find((i) => i.label === '주민등록지') || {}).note || ''), true],
      ['병역 결과에 군필', (report.items.find((i) => i.target === '병역구분') || {}).after, '군필'],
      ['주소 칸이 단일 항목으로 중복 안 됨', report.items.filter((i) => /우편번호|^주소$|상세/.test(i.label)).length, 0],
      ['성별 남 (라벨이 멀리 있는 라디오)', doc().querySelector('[name="basicInfoGroupAnswers.gender"][value=M]').checked, true],
      ['검색 창 닫힘', !!doc().querySelector('[role=document]'), false],
      ['드롭다운 닫힘', !!doc().querySelector('#dropdown-body'), false],
    ]),
    rerun: (again) => check([
      ['재실행 시 새로 입력 0건', again.counts.filled, 0],
      ['재실행 시 병역 버튼 다시 안 누름', W4().__milClicks, 1],
      ['재실행 시 주소 다시 검색 안 함', W4().__addrSearches.length, 1],
    ]),
  },
  {
    name: '인크루트 지원서 — 자격증 검색 대화상자 · 어학 연결 선택',
    fixture: 'fixtures/incruit-bto.html',
    options: { overwrite: false, addRows: true },
    expect: INCRUIT_EXPECT,
    extra: (report) => check([
      ['플랫폼 인식', report.platform, '인크루트'],
      ['자격증 검색 대화상자 닫힘', W5().document.getElementById('certificate').style.display, 'none'],
      ['어학·경험 블록 부족 안내 없음 (어댑터가 직접 채움)', report.items.filter((i) => i.status === 'rowsShort').length, 0],
      ["목록에 없는 자격증은 '확인 필요' 안내", /목록에 '한국사능력검정시험' 없음/.test((report.items.find((i) => i.after === '한국사능력검정시험' || i.value === '한국사능력검정시험') || {}).note || ''), true],
    ]),
    rerun: (again) => check([
      ['재실행 시 새로 입력 0건', again.counts.filled, 0],
      ['재실행 시 언어 목록 다시 안 불러옴', W5().__langLoads, 2],
      ['재실행해도 어학 블록 그대로 2개', W5().document.querySelectorAll('select[name="DG005_Exam_Lang_Cd"]').length, 2],
      ['재실행해도 경험·경력 블록 그대로 2개', W5().document.querySelectorAll('.dv_RsmDG018').length, 2],
    ]),
  },
  {
    name: '인크루트 — 언어 없이 시험명만 (OPIc 등급)',
    fixture: 'fixtures/incruit-bto.html',
    profile: (() => {
      const p = JSON.parse(JSON.stringify(AA.sampleProfile));
      p.languages = [{ language: '', test: 'OPIc', score: '', grade: 'IH', date: '2025-01-10', number: 'OP-1' }];
      p.certificates = [];
      return p;
    })(),
    options: { overwrite: false, addRows: true },
    expect: [
      ['시험명으로 언어(영어)를 정함', incr('DG005_Exam_Lang_Cd', 0), '영어'],
      ['OPIc 선택', incr('DG005_FrgnExam_Cd', 0), 'OPIc'],
      ['등급 IH → Intermediate HIGH (등급 선택 칸으로 바뀜)', incr('DG005_Obtain_Rst_Grd', 0), 'Intermediate HIGH'],
    ],
    extra: () => [],
    rerun: (again) => check([['재실행 시 새로 입력 0건', again.counts.filled, 0]]),
  },
  {
    name: '리크루터 v1 — 면제 + 주소 없는 프로필',
    fixture: 'fixtures/recruiter-v1.html',
    profile: (() => {
      const p = JSON.parse(JSON.stringify(AA.sampleProfile));
      Object.assign(p.military, { status: '면제', exemptionReason: '질병(4급 판정 후 면제)' });
      Object.assign(p.basic, { zipcode: '', address1: '', address2: '' });
      return p;
    })(),
    options: { overwrite: false, addRows: true },
    expect: [
      ['병역 면제 버튼', (d) => d.querySelector('#milTabs button[style*="white"]').textContent.trim(), '면제'],
      ['면제사유', v('[name="militaryGroupAnswers.militaryItemAnswer.exemptionReason"]'), '질병(4급 판정 후 면제)'],
      ['입대일은 비움', v('#milBody input[placeholder="입대일"]'), ''],
      ['현주소 비움', v('[name="addressGroupResumeItemAnswers.currentAddress.zipCode"]'), ''],
    ],
    extra: (report) => check([
      ['현주소: 프로필에 값 없음', (report.items.find((i) => i.label === '현주소') || {}).status, 'novalue'],
      ['주소 검색 창 안 엶', W4().__addrSearches.length, 0],
    ]),
    rerun: (again) => check([['재실행 시 새로 입력 0건', again.counts.filled, 0]]),
  },
];

// 잡앤랩 자격증 검색 표기 차이 (2026-11-22 실제 Chrome 결과: 'SQLD', '컴퓨터활용능력 1급'이 비어 있던 문제)
async function runJobnlabSearchSuite() {
  await load('fixtures/jobnlab-nmkl.html?page=resume');
  const d = doc();
  searchLog.length = 0;
  const t0 = performance.now();
  const profile = JSON.parse(JSON.stringify(AA.sampleProfile));
  profile.certificates = [
    { name: 'SQLD', grade: '', issuer: '한국데이터산업진흥원', date: '2025-06-27', number: 'SQLD-0000' },
    { name: '컴퓨터활용능력 1급', grade: '1급', issuer: '대한상공회의소', date: '2024-09-06', number: '24-K9-0000' },
    { name: '전기기사', grade: '', issuer: '한국산업인력공단', date: '2024-01-01', number: '0000' },
    { name: '없는자격증', grade: '', issuer: 'OO협회', date: '2024-01-01', number: '0000' },
  ];
  const report = await AA.run('fill', { profile, options: { overwrite: false, addRows: true } }, d);
  const item = (n) => report.items.filter((i) => i.label === '자격증명')[n] || {};
  return { name: '잡앤랩 자격증 검색 표기', ms: Math.round(performance.now() - t0), report, results: check([
    ['SQLD → SQLD(SQL개발자) (괄호 표기 하나뿐)', jrow('2LI01', 1, 'LicenseName')(d), 'SQLD(SQL개발자)'],
    ['SQLD 코드', jrow('2LI01', 1, 'LicenseCode')(d), '72582'],
    ['SQLD는 "표기 확인 필요" 안내', /확인 필요/.test(item(0).note || ''), true],
    ['발급기관은 프로필 값 유지 (사이트 목록은 옛 이름)', jrow('2LI01', 1, 'LicenseOrg')(d), '한국데이터산업진흥원'],
    ['컴퓨터활용능력 1급 (띄어쓰기) → 붙여서 다시 검색', jrow('2LI01', 2, 'LicenseName')(d), '컴퓨터활용능력1급'],
    ['컴퓨터활용능력 코드', jrow('2LI01', 2, 'LicenseCode')(d), '71001'],
    ['검색 순서: 원래 이름 → 띄어쓰기 제거', searchLog.filter((x) => x.includes('컴퓨터')).join(','), 'SearchLicense:컴퓨터활용능력 1급,SearchLicense:컴퓨터활용능력1급'],
    ['전기기사(구)/(신) 두 개 → 고르지 않음', jrow('2LI01', 3, 'LicenseName')(d), ''],
    ['두 개일 때 안내에 후보 표시', /여러 개/.test(item(2).note || ''), true],
    ['목록에 없는 자격증은 비워 둠', jrow('2LI01', 4, 'LicenseName')(d), ''],
    ['없는 자격증은 "확인 필요"(nomatch)', item(3).status, 'nomatch'],
    ['없어도 나머지 칸(번호)은 채움', jrow('2LI01', 4, 'LicenseNo')(d), '0000'],
  ]) };
}

// 잡앤랩 자동 진행: 응시자격·자소서에서 멈춤 → 사용자가 처리 → '저장 후 다음 단계' → 지원서 보기에서 멈춤 (최종입사지원 안 누름)
async function runJobnlabAutopilotSuite() {
  await load('fixtures/jobnlab-nmkl.html?page=resume');
  const d = doc();
  const W = frame.contentWindow;
  const run = () => AA.run('autopilot', { profile: AA.sampleProfile, options: { overwrite: false, addRows: true } }, d);
  const lastStep = (r) => r.steps[r.steps.length - 1];
  const list = [];
  const t0 = performance.now();

  let r = await run();
  const reasons = lastStep(r).blockers.map((b) => b.reason);
  list.push(['1회차: 응시자격·자소서에서 멈춤', lastStep(r).action, 'blocked']);
  list.push(['1회차: 응시자격 3묶음이 멈춘 이유에 포함', lastStep(r).blockers.filter((b) => /^응시자격/.test(b.label)).length, 3]);
  list.push(['1회차: 공통자격은 "모두 체크" 안내', reasons.filter((x) => x === '모두 직접 체크해야 함').length, 2]);
  list.push(['1회차: 자소서 3개 미작성', reasons.filter((x) => x === '자기소개서 미작성').length, 3]);
  list.push(["1회차: '저장 후 다음 단계' 안 누름", !!W.__nextCount, false]);

  // 사용자가 응시자격 체크 + 자소서 작성
  d.querySelectorAll('[name=QualCommByRecruitId],[name=QualNessByApplyField]').forEach((c) => { c.checked = true; });
  d.querySelector('[name=QualEtcByApplyField]').checked = true;
  for (const n of ['SelfIntro1', 'SelfIntro3', 'SelfIntro6']) d.querySelector(`[name=${n}]`).value = '직접 작성한 내용';
  r = await run();
  list.push(["2회차: [작성 화면 → 저장 후 다음 단계] [지원서 보기 → 마지막]", r.steps.map((s) => s.action).join(','), 'next,last']);
  list.push(["[안전] '저장 후 다음 단계'는 1번", W.__nextCount, 1]);
  list.push(['[안전] 최종입사지원 안 눌림', W.__submitted === true, false]);
  list.push(['[안전] 임시저장 안 눌림', W.__tempSaved === true, false]);
  list.push(['[안전] 응시자격은 사용자가 체크한 그대로', d.querySelectorAll('[name=QualEtcByApplyField]:checked').length, 1]);

  return { name: '잡앤랩 자동 진행', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

function render(sections) {
  const all = sections.flatMap((s) => s.results);
  const pass = all.filter((r) => r.ok).length;
  const sum = document.createElement('div');
  sum.className = 'sum';
  sum.textContent = `${pass} / ${all.length} 통과`;
  sum.style.color = pass === all.length ? '#15803d' : '#b91c1c';
  const nodes = [sum];
  for (const s of sections) {
    const h = document.createElement('h4');
    h.textContent = `${s.name} — ${s.results.filter((r) => r.ok).length}/${s.results.length} (${s.ms}ms)`;
    const tbl = document.createElement('table');
    for (const r of s.results) {
      const tr = tbl.insertRow();
      tr.insertCell().textContent = r.ok ? 'PASS' : 'FAIL';
      tr.cells[0].className = r.ok ? 'pass' : 'fail';
      tr.insertCell().textContent = r.name;
      tr.insertCell().textContent = r.ok ? String(r.got) : `기대 ${JSON.stringify(r.want)} / 실제 ${JSON.stringify(r.got)}`;
    }
    nodes.push(h, tbl);
  }
  $('tests').replaceChildren(...nodes);
}

async function runSuite(suite) {
  if (suite.before) suite.before();
  await load(suite.fixture);
  const t0 = performance.now();
  const profile = suite.profile || AA.sampleProfile;
  const report = (await AA.run('fill', { profile, options: suite.options }, doc())) || { items: [], essays: [] };
  const ms = Math.round(performance.now() - t0);
  const d = doc();
  const results = suite.expect.map(([name, fn, want]) => {
    let got;
    try { got = fn(d); } catch (e) { got = `에러: ${e.message}`; }
    return { name, got, want, ok: got === want };
  });
  const extra = suite.extra(report, d);
  const again = (await AA.run('fill', { profile, options: suite.options }, d)) || { counts: {} };
  return { name: suite.name, ms, report, results: results.concat(extra, suite.rerun(again, d)) };
}

// ───────────────────────── 자동 진행(채우고 다음) 시나리오 ─────────────────────────
// 실제 흐름 재현: 동의·빈 필수 칸에서 멈춤 → 사용자가 직접 처리 → 다시 실행 → … → 마지막 단계에서 제출 전 멈춤
async function runAutopilotSuite() {
  await load('fixtures/fairy-kaist.html?steps=1');
  const d = doc();
  const W = frame.contentWindow;
  const options = { overwrite: false, addRows: true, blindSchool: true };
  const run = () => AA.run('autopilot', { profile: AA.sampleProfile, options }, d);
  const page = () => new URL(W.location.href).searchParams.get('page') || '0';
  const lastStep = (r) => r.steps[r.steps.length - 1];
  const userClick = (sel) => d.querySelector(sel).click();
  const userSelect = (name, i) => { const s = d.querySelector(`[name="${name}"]`); s.selectedIndex = i; s.dispatchEvent(new W.Event('change', { bubbles: true })); };
  const userType = (name, v) => { const el = d.querySelector(`[name="${name}"]`); el.value = v; el.dispatchEvent(new W.Event('input', { bubbles: true })); };
  const list = [];
  const t0 = performance.now();

  // 1회차: 가이드 동의 미체크 → 멈춤
  let r = await run();
  list.push(['1회차: 가이드 동의 항목에서 멈춤', lastStep(r).action, 'blocked']);
  list.push(['1회차: 멈춘 이유가 동의 항목', lastStep(r).blockers.map((b) => b.reason).join('|'), '동의·확인 항목 — 직접 선택']);
  list.push(['1회차: 1단계에 머묾 (다음 안 누름)', page(), '0']);
  list.push(['결과 패널이 페이지에 표시됨', !!d.getElementById('autoapply-panel-host'), true]);

  // 사용자가 동의 체크 → 2회차: 다음 → 기본정보 채움 → 지원자격 동의에서 멈춤
  userClick('input[name="sub_ctg_1_1.0.sections.0.value"]');
  r = await run();
  list.push(['2회차: [가이드 → 다음] [기본정보 → 멈춤]', r.steps.map((s) => s.action).join(','), 'next,blocked']);
  list.push(['2회차: 기본정보 단계 이름 인식', r.steps[1].name, '기본정보']);
  list.push(['2회차: 비상연락처 채워짐', nm('personal_info_3.0.sections.0.value')(d), '01098765432']);
  list.push(['2회차: 입력 전후 값 기록 (비어 있음 → 값)', (r.steps[1].items.find((i) => i.label === '비상연락처') || {}).before, '']);
  list.push(['2회차: 지원자격 동의 1개로 멈춤', lastStep(r).blockers.length, 1]);
  list.push(['2회차: 2단계', page(), '1']);

  // 사용자가 지원자격 체크 → 3회차: 다음 → 학력·NCS 채움 → 경력 확인·확인 사항(동의 2개)에서 멈춤
  userClick('input[name="pre_required_2.0.sections.0.value"]');
  r = await run();
  list.push(['3회차: [기본정보 → 다음] [학력·NCS → 멈춤]', r.steps.map((s) => s.action).join(','), 'next,blocked']);
  list.push(['3회차: 동의 2개로 멈춤', lastStep(r).blockers.length, 2]);
  list.push(['3회차: 자격증 블록 3개로 늘어남', blocks('certificate_19')(d), 3]);
  list.push(['3회차: NCS 학교이름 블라인드', nm('university_13.0.sections.1.value')(d), 'OO대학교']);
  list.push(['3회차: 3단계', page(), '2']);

  // 사용자가 동의 선택 → 4회차: 다음 → 어학 채움 → 등급(값 없음)·사전등록 2개에서 멈춤
  userSelect('career_17.0.sections.5.value', 1);
  userSelect('sub_ctg_20.0.sections.0.value', 1);
  r = await run();
  list.push(['4회차: [학력·NCS → 다음] [어학 → 멈춤]', r.steps.map((s) => s.action).join(','), 'next,blocked']);
  list.push(['4회차: 멈춘 칸 = 등급 + 사전등록 ×2', lastStep(r).blockers.map((b) => b.label).sort().join('|'), '국가공무원 채용 시스템 사전 등록여부|국가공무원 채용 시스템 사전 등록여부|등급']);
  list.push(['4회차: 어학 블록 2개 + TOEIC 선택', `${blocks('language_21')(d)}:${nm('language_21.0.sections.0.value')(d)}`, '2:TOEIC']);
  list.push(['4회차: 4단계', page(), '3']);

  // 사용자가 나머지 입력 → 5회차: 다음 → 자기소개서 = 마지막 단계에서 멈춤 (제출 안 누름)
  userType('language_21.0.sections.4.value', '해당없음');
  userSelect('language_21.0.sections.8.value', 1);
  userSelect('language_21.1.sections.8.value', 1);
  r = await run();
  list.push(['5회차: [어학 → 다음] [자기소개서 → 마지막]', r.steps.map((s) => s.action).join(','), 'next,last']);
  list.push(['5회차: 5단계(자기소개서)', page(), '4']);
  list.push(['5회차: 자소서 미작성 안내', lastStep(r).blockers.map((b) => b.reason).join('|'), '자기소개서 미작성']);
  list.push(['5회차: 마지막 안내 문구', /제출하기.*직접/.test(r.message), true]);
  list.push(["[안전] '다음' 클릭은 4번뿐", W.__nextCount, 4]);
  list.push(['[안전] 제출하기 안 눌림', W.__submitted === true, false]);
  list.push(['[안전] 임시저장 안 눌림', W.__tempSaved === true, false]);
  list.push(['[안전] 동의 항목은 사용자가 고른 것 그대로', `${nm('career_17.0.sections.5.value')(d).slice(0, 6)}`, '본인은 경력']);

  return { name: '자동 진행 (5단계)', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}

// ───────────────────────── 자동 실행 + 자동 저장 (버튼 없이) ─────────────────────────
async function runAutoRunSuite() {
  const t0 = performance.now();
  const list = [];
  const base = JSON.parse(JSON.stringify(AA.sampleProfile));
  base.basic.nameHanja = '';
  let stored = null;
  AA.testHooks.profileStore = { get: async () => JSON.parse(JSON.stringify(stored || base)), set: async (p) => { stored = p; } };
  AA.testHooks.trustEvents = true;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 3000) => { for (let i = 0; i < ms / 50; i++) { const x = fn(); if (x) return x; await wait(50); } return fn(); };
  const payload = () => ({
    profile: JSON.parse(JSON.stringify(base)), profileId: 't1', profileName: '테스트 프로필',
    profiles: [{ id: 't1', name: '테스트 프로필', active: true }, { id: 't2', name: '연구직', active: false }],
    options: { addRows: true }, settings: { autoRun: true, autoSave: true },
  });
  let d = null;
  let r = null;
  try {
    await load('fixtures/recruiter-v1.html');
    d = doc();
    const W = frame.contentWindow;
    const shadow = () => d.getElementById('autoapply-panel-host').shadowRoot;
    const typeIn = (el, val) => { el.value = val; el.dispatchEvent(new W.Event('input', { bubbles: true })); el.dispatchEvent(new W.Event('change', { bubbles: true })); };
    r = await AA.run('autoStart', payload(), d);
    list.push(['autoStart 시작', r && r.started, true]);
    await until(() => AA.auto.state(d) && AA.auto.state(d).runs >= 1 && !AA.auto.state(d).busy);
    list.push(['[자동] 버튼 없이 영문이름 채움', v('[name="basicInfoGroupAnswers.englishName"]')(d), 'HONG GILDONG']);
    list.push(['[자동] 병역 군필 + 주소도', `${d.querySelector('#milTabs button[style*="white"]').textContent.trim()}|${v('[name="addressGroupResumeItemAnswers.currentAddress.zipCode"]')(d)}`, '군필|06236']);
    list.push(['[자동] 한문이름은 프로필에 없어 빈칸', v('[name="basicInfoGroupAnswers.chineseName"]')(d), '']);
    list.push(['[패널] 자동 저장 안내', !!shadow().querySelector('.autoline'), true]);
    list.push(['[패널] 프로필 바꾸기 (2개)', shadow().querySelectorAll('.prof option').length, 2]);
    list.push(["[패널] '프로필에 저장' 버튼은 숨김 (자동 저장)", !!shadow().querySelector('button.learnBtn'), false]);

    // 사이트의 '다음'·'이전' 버튼 (모의)
    const mkBtn = (t) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = t; d.querySelector('.wrap').appendChild(b); return b; };
    const nextBtn = mkBtn('다음');
    const prevBtn = mkBtn('이전');

    // 사용자가 프로필에 없던 값(한문이름)을 입력 → 입력하는 동안은 저장 안 함 (동기화 아님)
    const hj = d.querySelector('[name="basicInfoGroupAnswers.chineseName"]');
    typeIn(hj, '洪吉童');
    await wait(1500);
    list.push(['[저장] 입력만 해서는 저장 안 함', stored === null, true]);
    prevBtn.click();
    await wait(300);
    list.push(["[저장] '이전'은 저장 안 함", stored === null, true]);
    // 확인하고 '다음'을 누르는 순간 저장
    nextBtn.click();
    await until(() => stored && stored.basic && stored.basic.nameHanja);
    list.push(["[저장] '다음' 누르면 한문이름 → 프로필", stored && stored.basic.nameHanja, '洪吉童']);
    list.push(['[저장] 패널 알림', /'다음'을 눌러 .*저장/.test(shadow().querySelector('.ntc').textContent), true]);
    list.push(['[저장] 다른 칸은 그대로', stored && stored.basic.nameEn, 'HONG GILDONG']);

    // 저장 버튼 알아보기: 글자 없는 이미지 버튼, onclick 함수 이름, (아님) onclick 걸린 큰 상자
    const sw = (html) => { const w = d.createElement('div'); w.innerHTML = html; d.querySelector('.wrap').appendChild(w); return w.firstElementChild; };
    const imgBtn = sw('<form onsubmit="return false"><input type="image" alt="지원서 제출" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></form>').querySelector('input');
    const fnBtn = sw('<a href="#" onclick="fn_submitApply(); return false;"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></a>');
    const bigBox = sw('<div onclick="void 0">지원서 작성 안내: 모든 항목을 입력한 뒤 아래 다음 버튼을 눌러 저장하세요. 저장하지 않으면 사라집니다.</div>');
    const stA = AA.auto.state(d);
    stA.lastSave = null; bigBox.click();
    list.push(['[저장 버튼] 글자 긴 onclick 상자는 아님', stA.lastSave, null]);
    stA.lastSave = null; imgBtn.click();
    list.push(["[저장 버튼] 이미지 버튼(alt '지원서 제출')", stA.lastSave && stA.lastSave.button, '제출']);
    stA.lastSave = null; fnBtn.click();
    list.push(['[저장 버튼] onclick="fn_submitApply()" 링크', stA.lastSave && stA.lastSave.button, '제출']);
    list.push(['[저장 기록] 새로 저장할 값 없으면 이유 남김', /새로 저장할 값 없음/.test((stA.lastSave || {}).reason || ''), true]);

    // 프로필에 있던 값(영문이름)을 바꾸면 '다음'을 눌러도 덮어쓰지 않고 패널에서 물어봄
    const en = d.querySelector('[name="basicInfoGroupAnswers.englishName"]');
    typeIn(en, 'HONG GIL-DONG');
    nextBtn.click();
    await wait(800);
    list.push(['[저장] 있던 값을 바꾼 건 저장 안 함', stored.basic.nameEn, 'HONG GILDONG']);
    list.push(['[저장 기록] 있던 값만 바꿨으면 그 이유', /프로필에 있던 값을 바꾼 칸/.test((AA.auto.state(d).lastSave || {}).reason || ''), true]);
    list.push(["[패널] '프로필도 바꿀까요?' 표시", !!shadow().querySelector('.upd .updYes'), true]);

    // 사용자가 지운 칸 + 새 입력칸이 나타남(새로고침 없는 단계 이동) → 새 칸만 채움
    typeIn(en, '');
    const box = d.createElement('div');
    box.innerHTML = '<div><p>핸드폰번호</p><div><span>*</span></div></div><div><span data-review-key="99@" style="display: contents;"><div class="ats-group"><input maxlength="100" type="text" name="basicInfoGroupAnswers.mobilePhone"></div></span></div>';
    d.querySelector('.wrap').appendChild(box);
    const mob = await until(() => v('[name="basicInfoGroupAnswers.mobilePhone"]')(d));
    list.push(['[자동] 새로 나타난 칸 채움 (핸드폰번호)', U_digits(mob), '01012345678']);
    list.push(['[자동] 사용자가 지운 칸은 다시 안 채움', en.value, '']);
    list.push(['[자동] 이미 채운 칸 다시 안 건드림 (병역 클릭 1번)', W.__milClicks, 1]);
    list.push(['[자동] 주소 검색도 1번', W.__addrSearches.length, 1]);

    // 목록에 없는 사이트의 표준 양식 (표에 학력·자격 등)
    AA.auto.stop(d);
    await load('fixtures/ncs-standard.html');
    d = doc();
    await AA.run('autoStart', payload(), d);
    await until(() => v('#name_en')(d));
    await until(() => AA.auto.state(d) && !AA.auto.state(d).busy); // 채우기가 끝날 때까지 (아래에서 화면을 바꾸므로)
    list.push(['[자동] NCS 표준 양식 채움', v('#name_en')(d), 'HONG GILDONG']);

    // 규칙: 주소로 자동 실행 여부
    const dec = (u, st) => AA.rules.decide(u, st || {});
    list.push(['[규칙] 리크루터 v1 지원서', dec('https://kumc.recruiter.co.kr/v1/applicant/resume-form/270212?step=1').on, true]);
    list.push(['[규칙] 리크루터 로그인 화면은 아님', dec('https://kumc.recruiter.co.kr/v1/applicant/modify-resume/login?jobnoticeSn=270212').on, false]);
    list.push(['[규칙] 리크루터 최종 점검은 아님', dec('https://kumc.recruiter.co.kr/v1/applicant/resume-form/final-check/270212').on, false]);
    list.push(['[규칙] 페어리 지원서', dec('https://kaist.fairy.im/application/application-forms/632?page=1').on, true]);
    list.push(['[규칙] 목록에 없는 사이트도 켜져 있으면 검사 후 실행', `${dec('https://www.ksponco.or.kr/recruit/application/form').on}|${!!dec('https://www.ksponco.or.kr/recruit/application/form').strong}`, 'true|false']);
    list.push(['[규칙] 아는 플랫폼 지원서는 바로 (strong)', !!dec('https://kumc.recruiter.co.kr/v1/applicant/resume-form/1').strong, true]);
    list.push(["[사전] '국가유공자' → 보훈 항목", (AA.dict.match(['국가유공자'], 'preference') || {}).key, 'preference.veteran']);
    list.push(["[사전] '국가유공자 번호' → 보훈번호", (AA.dict.match(['국가유공자 번호'], 'preference') || {}).key, 'preference.veteranNo']);
    list.push(['[규칙] 꺼 두면 안 함', dec('https://www.ksponco.or.kr/recruit/application/form', { autoRun: false }).on, false]);

    // 지원서처럼 보이는지 (목록에 없는 사이트): 주문서·회원정보처럼 이름·전화·이메일·주소만 있는 화면은 안 채움
    const SHOP = '<h1>주문/결제</h1><table><tr><th>받는 분</th><td><input type="text" id="o_name"></td></tr><tr><th>휴대폰</th><td><input type="text" id="o_hp"></td></tr>'
      + '<tr><th>이메일</th><td><input type="text" id="o_mail"></td></tr><tr><th>주소</th><td><input type="text" id="o_addr"></td></tr><tr><th>성명</th><td><input type="text" id="o_nm"></td></tr></table>';
    AA.auto.stop(d);
    d.title = '주문/결제';
    d.body.innerHTML = SHOP;
    let W2 = frame.contentWindow;
    W2.chrome = { runtime: { sendMessage: (m) => { W2.__probe = m; } } };
    W2.eval(`(${AA.rules.PROBE.toString()})()`);
    await AA.run('autoStart', payload(), d);
    await wait(500);
    list.push(['[감지] 주문서 화면: 가벼운 검사 통과 안 함', !!W2.__probe, false]);
    list.push(['[감지] 주문서 화면: 엔진도 안 채움', v('#o_nm')(d), '']);
    // 같은 칸이라도 제목이 '입사지원서'면 지원서로 봄
    AA.auto.stop(d);
    W2.__aaProbe = null;
    d.title = '지원하기';
    d.body.innerHTML = SHOP.replace('<h1>주문/결제</h1>', '<h1>입사지원서 작성</h1>');
    W2.eval(`(${AA.rules.PROBE.toString()})()`);
    await AA.run('autoStart', payload(), d);
    await until(() => v('#o_nm')(d));
    list.push(["[감지] 제목 '입사지원서': 가벼운 검사 통과", !!(W2.__probe && W2.__probe.type === 'aaProbe'), true]);
    list.push(["[감지] 제목 '입사지원서': 채움", v('#o_nm')(d), '홍길동']);
    // 기관 자체 지원서 (국민체육진흥공단·한국체육산업개발 형태): 지원서 안에 '지원서 확인용 비밀번호' 칸이 있어도 지원서로 봄
    const KSPO = '<h2>전임직 및 지원직 입사지원</h2><h3>기본사항</h3><table>'
      + '<tr><th>지원구분</th><td><label><input type="radio" name="g1"> 신입</label><label><input type="radio" name="g1"> 경력</label></td><th>지원분야</th><td><select id="k_sec"><option>선택</option><option>사무</option></select></td></tr>'
      + '<tr><th>성명(영문)</th><td><input type="text" id="k_en"></td><th>성명(한자)</th><td><input type="text" id="k_hj"></td></tr>'
      + '<tr><th>우대사항</th><td>국가유공자 <select id="k_vet"><option>아니오</option><option>예</option></select> 장애대상 <select id="k_dis"><option>아니오</option><option>예</option></select></td></tr>'
      + '<tr><th>휴대폰번호</th><td><input type="text" id="k_hp"></td><th>비상연락처</th><td><input type="text" id="k_em"></td></tr>'
      + '<tr><th>비밀번호</th><td><input type="password" id="k_pw"></td><th>비밀번호 확인</th><td><input type="password" id="k_pw2"></td></tr></table>';
    AA.auto.stop(d);
    W2.__aaProbe = null;
    W2.__probe = null;
    d.title = '한국체육산업개발 입사지원';
    d.body.innerHTML = KSPO;
    W2.eval(`(${AA.rules.PROBE.toString()})()`);
    await AA.run('autoStart', payload(), d);
    await until(() => v('#k_en')(d));
    await until(() => AA.auto.state(d) && !AA.auto.state(d).busy);
    list.push(['[감지] 비밀번호 칸 있는 기관 지원서: 가벼운 검사 통과', !!W2.__probe, true]);
    list.push(['[감지] 비밀번호 칸 있는 기관 지원서: 채움', v('#k_en')(d), 'HONG GILDONG']);
    list.push(['[감지] 비밀번호 칸은 안 채움', v('#k_pw')(d), '']);
    list.push(["[사전] 국가유공자 '아니오' 선택 (보훈 해당없음)", d.querySelector('#k_vet').selectedIndex, 0]);
    // 회원가입 화면 (아이디·비밀번호·이름·전화·이메일): 지원서 항목이 없으면 안 채움
    const JOIN = '<h2>회원가입</h2><table><tr><th>아이디</th><td><input type="text" id="j_id"></td></tr><tr><th>비밀번호</th><td><input type="password"></td></tr>'
      + '<tr><th>비밀번호 확인</th><td><input type="password"></td></tr><tr><th>성명</th><td><input type="text" id="j_nm"></td></tr><tr><th>휴대폰</th><td><input type="text" id="j_hp"></td></tr>'
      + '<tr><th>이메일</th><td><input type="text" id="j_mail"></td></tr><tr><th>주소</th><td><input type="text" id="j_addr"></td></tr><tr><th>생년월일</th><td><input type="text" id="j_birth"></td></tr></table>';
    AA.auto.stop(d);
    W2.__aaProbe = null;
    W2.__probe = null;
    d.title = '채용 홈페이지 회원가입';
    d.body.innerHTML = JOIN;
    W2.eval(`(${AA.rules.PROBE.toString()})()`);
    await AA.run('autoStart', payload(), d);
    await wait(500);
    list.push(['[감지] 회원가입 화면: 가벼운 검사 통과 안 함', !!W2.__probe, false]);
    list.push(['[감지] 회원가입 화면: 이유 남김', /비밀번호/.test(W2.__aaProbe.why), true]);
    list.push(['[감지] 회원가입 화면: 엔진도 안 채움', v('#j_nm')(d), '']);
    list.push(['[감지] 회원가입 화면: 엔진 이유', /로그인|회원가입/.test(AA.auto.state(d).why || ''), true]);

    // 지원서 항목이 많은 화면은 비밀번호 칸이 있어도 가벼운 검사 통과 (NCS 표준 + 비밀번호)
    AA.auto.stop(d);
    await load('fixtures/ncs-standard.html');
    d = doc();
    W2 = frame.contentWindow;
    W2.chrome = { runtime: { sendMessage: (m) => { W2.__probe = m; } } };
    const pw2 = d.createElement('input');
    pw2.type = 'password';
    d.body.prepend(pw2);
    W2.eval(`(${AA.rules.PROBE.toString()})()`);
    list.push(['[감지] 지원서 항목 많으면 비밀번호 칸 있어도 통과', !!W2.__probe, true]);
  } catch (e) {
    list.push(['자동 실행 스위트 오류', String(e && e.stack || e), '']);
  } finally {
    if (d) AA.auto.stop(d);
    delete AA.testHooks.profileStore;
    delete AA.testHooks.trustEvents;
  }
  return { name: '자동 실행 + 자동 저장', ms: Math.round(performance.now() - t0), report: r, results: check(list) };
}
// ───────────────────────── 안 된 칸 신고 (진단 보고서·화면 구조 파일) ─────────────────────────
async function runReportSuite() {
  const t0 = performance.now();
  const list = [];
  const P = JSON.parse(JSON.stringify(AA.sampleProfile));
  await load('fixtures/ncs-standard.html?x=1');
  const d = doc();
  const r = await AA.run('fill', { profile: P, options: { addRows: true } }, d);
  // 화면에 개인정보가 보이는 경우 (머리말 인사, 서버가 넣은 값 속성, 숨은 토큰, 자소서, 모르는 칸)
  const hdr = d.createElement('div');
  hdr.textContent = '홍길동님 환영합니다 (gildong.hong@example.com) 연락처 010-1234-5678 생일 19980315 주민 980315-1234567';
  d.body.prepend(hdr);
  d.querySelector('#name_kr').setAttribute('value', '홍길동');
  const hid = d.createElement('input'); hid.type = 'hidden'; hid.name = 'csrf'; hid.setAttribute('value', 'TOKEN-abc123'); d.body.append(hid);
  const pw = d.createElement('input'); pw.type = 'password'; pw.setAttribute('value', 'secretpw'); d.body.append(pw);
  d.querySelector('#essay1').textContent = '저는 한국대학교에서 경영학을 전공하며 (주)가나다 인턴으로 일했습니다.';
  const odd = d.createElement('div');
  odd.innerHTML = '<table><tr><th>취미</th><td><input type="text" id="hobby"></td></tr><tr><th>혈액형</th><td><select id="blood"><option>A</option><option>B</option></select></td></tr></table>';
  d.querySelector('#essay1').parentElement.after(odd); // 본문 (머리말 검색 form 말고)

  const rep = await AA.report.build(d, { profile: P });
  const json = JSON.stringify(rep);
  const SECRETS = ['홍길동', 'gildong.hong', '010-1234-5678', '01012345678', '1234-5678', '19980315', '1998-03-15', '980315', '테헤란로', '한국대학교', '(주)가나다', 'HONG GILDONG'];
  list.push(['[보고서] 프로필 값이 하나도 없음', SECRETS.filter((x) => json.includes(x)).join(', '), '']);
  list.push(['[보고서] 화면의 이름·이메일·전화는 ▒▒로', /▒▒님 환영합니다/.test(json) || /▒▒/.test(rep.title + json), true]);
  list.push(['[보고서] 주소는 물음표 뒤 뺌', /ncs-standard\.html$/.test(rep.url), true]);
  list.push(['[보고서] 칸 수·채운 수', rep.counts.fields > 20 && rep.counts.filled > 10, true]);
  list.push(['[보고서] 모르는 칸에 취미·혈액형(선택지 포함)', rep.unknown.filter((u) => /취미|혈액형/.test(u.label)).map((u) => `${u.label}:${u.options.join('/')}`).join('|'), '취미:|혈액형:A/B']);
  list.push(['[보고서] 반복 항목 표 (학력·자격 등)', rep.grids.map((g) => g.list).includes('certificates'), true]);
  const md = AA.report.toMarkdown(rep);
  list.push(['[글] 사이트·모르는 칸 제목', /\*\*사이트\*\* http.*ncs-standard\.html/.test(md) && /### 무슨 항목인지 모르는 칸/.test(md), true]);
  list.push(['[글] 구조는 접어 둠', /<details><summary>화면 구조/.test(md), true]);
  list.push(['[글] 구조 빼기 옵션', /화면 구조/.test(AA.report.toMarkdown(rep, { structure: false })), false]);

  const html = await AA.report.snapshot(d, { profile: P });
  list.push(['[구조 파일] 프로필 값·토큰·비밀번호 없음', [...SECRETS, 'TOKEN-abc123', 'secretpw', '경영학을 전공'].filter((x) => html.includes(x)).join(', '), '']);
  list.push(['[구조 파일] 스크립트·결과 패널 없음', /<script|autoapply-panel-host/i.test(html), false]);
  list.push(['[구조 파일] 확장 표시(data-aa) 없음', /data-aa-/.test(html), false]);
  list.push(['[구조 파일] 입력칸 구조는 남음 (이름·id)', /id="name_kr"/.test(html) && /name="cert_name\[\]"/.test(html) && /<th>취미<\/th>/.test(html), true]);
  list.push(['[구조 파일] 머리말 표시', /^<!doctype html>\n<!-- AutoApply 화면 구조 파일/.test(html), true]);
  list.push(['[가리기] 전화번호 변형', ['010-1234-5678', '01012345678', '12345678', '1234-5678'].every((x) => AA.report.secretsOf(P).includes(x)), true]);
  list.push(['[가리기] 생년월일 변형', ['1998-03-15', '19980315', '1998.03.15', '980315'].every((x) => AA.report.secretsOf(P).includes(x)), true]);
  list.push(['[가리기] 빈 프로필이어도 이메일·전화 모양은', AA.report.maskerFor({})('a.b@c.com 010-9999-8888'), '▒▒ ▒▒']);
  list.push(['[채우기 결과] 마지막 결과를 화면에 기억', !!(d.__aaLastFill && d.__aaLastFill.items.length === r.items.length), true]);
  return { name: '안 된 칸 신고', ms: Math.round(performance.now() - t0), report: rep, results: check(list) };
}
const U_digits = (s) => String(s || '').replace(/\D/g, '');

async function runTests(only) {
  const sections = [];
  for (const s of SUITES) if (!only || s.fixture.includes(only)) sections.push(await runSuite(s));
  if (!only || /auto|steps/.test(only)) sections.push(await runAutopilotSuite());
  if (!only || /jobnlab/.test(only)) sections.push(await runJobnlabSearchSuite());
  if (!only || /auto|jobnlab/.test(only)) sections.push(await runJobnlabAutopilotSuite());
  if (!only || /airecruit/.test(only)) sections.push(await runAirecruitStepsSuite());
  if (!only || /birth/.test(only)) sections.push(await runBirthMDSuite());
  if (!only || /omit|jobnlab/.test(only)) sections.push(await runOmitSuite());
  if (!only || /yonsei/.test(only)) sections.push(await runYonseiSuite());
  if (!only || /recruiter/.test(only)) sections.push(await runRecruiterMoreSuite());
  if (!only || /learn/.test(only)) sections.push(await runLearnSuite());
  if (!only || /autorun/.test(only)) sections.push(await runAutoRunSuite());
  if (!only || /auto|airecruit/.test(only)) sections.push(await runAirecruitAutopilotSuite());
  if (!only || /report/.test(only)) sections.push(await runReportSuite());
  render(sections);
  const all = sections.flatMap((s) => s.results);
  const summary = {
    pass: all.filter((r) => r.ok).length,
    total: all.length,
    bySuite: sections.map((s) => `${s.name}: ${s.results.filter((r) => r.ok).length}/${s.results.length} (${s.ms}ms)`),
    failed: all.filter((r) => !r.ok).map((r) => `${r.name}: 기대 ${JSON.stringify(r.want)} / 실제 ${JSON.stringify(r.got)}`),
  };
  window.__testResult = summary;
  out({ summary, lastReport: sections.length ? sections[sections.length - 1].report : null });
  return summary;
}
window.runTests = runTests;

load();

