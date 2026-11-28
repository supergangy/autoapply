# 연세대학교 정규직원 채용 — `staff.yonsei.ac.kr`

| 항목 | 내용 |
|---|---|
| 어댑터 | `extension/content/sites/yonsei.js` |
| 모의 지원서 | `test/fixtures/yonsei-staff.html` — `test/tools/make_yonsei_fixture.py`로 생성 (직접 고치지 말 것) |
| 테스트 | 하네스 `runTests('yonsei')` (29개) |
| 확인 방법 | 2026-11-24 로그인 후 지원서 화면 구조를 읽기 전용으로 조회(값 제거) + 공개 스크립트 `js/resume_form.js`·`js/common.js` |

## 공고 (2027년도 제1차[상반기])

- 첫 화면 `https://staff.yonsei.ac.kr/default.asp` — 행정·전산(`cycle_id=13`), 시설기술(`cycle_id=14`) 두 공고
- 신규 작성 `/apply/start.asp?cycle_id=…` (이메일 인증 — 직접), 이어쓰기 `/apply/login.asp?cycle_id=…` (이메일 + 비밀번호 — 직접)
- 접수 마감 **2026-12-01(화) 17:00**. 임시저장만으로는 접수 안 됨, 최종 제출 후에는 열람·수정 불가
- 지원서 `/apply/form.asp` — 한 페이지 `form#resumeForm` → POST `/apply/save.asp` (`action` = `draft` 임시저장 / `submit` 최종 제출)
- 30분 자동 로그아웃 (하단 `연장` 버튼), 저장 직전 세션 확인

## 지원서 구조 (칸 이름)

| 영역 | 칸 | 확장 동작 |
|---|---|---|
| 지원구분 | `posting_id` 라디오 (8급 행정(일반)·행정(기록물관리) = 영어 성적 필수 `data-require-english`, 8급 전문(전산)) | **직접** (동의 항목처럼 표시) |
| 인적사항 | 성명·이메일(readonly), `gender`, `birth`(YYYYMMDD 8자리), `nationality_type`(KOR/OTHER), `mobile_mid`·`mobile_last`(앞 010 고정 글자), `address`(readonly, 주소 검색 팝업 `/apply/juso_popup.asp` → `jusoCallBack`), `photo`(JPG 1MB) | 국적은 프로필 '국적'. 사진은 직접 |
| 학력 | 고정 행 `edu_{HIGH,UNIV1,UNIV2,MASTER,DOCTOR}_` + `degree`(대학만: 학사/전문학사), `start_type`(입학/편입), `start_y/m`, `end_type`(졸업·졸업예정·수료·중퇴·재학·휴학), `end_y/m`, `school`, `location`, `major`·`gpa`·`gpa_scale`(고교 없음), `day_night` | 행 = 학력 수준(고교/대학 1·2번째/석사/박사). 입학구분 '입학', 주야 '주간' 기본값 |
| 경력 | `career_{1..6}_` `company`·`dept`·`title`(직위)·`start_y/m`·`end_y/m`·`type`(정규직/비정규직)·`duty`(**25자**), `career_1_current`(재직 중 → 종료 2026-12) | 최근 것부터. 담당업무는 25자로 줄이고 안내 |
| 외국어 | 영어 `lang_1_level`, 시험 1 `lang_1_t1_name`(선택: 토익·토플(iBT)·New TEPS·토익스피킹·오픽·IELTS), 시험 2는 글. 중국어 `lang_2_*`, 기타 `lang_3_name` + `lang_3_*`. 점수 글, 취득 년·월 셀렉트 | 영어는 **2025년 3월 이후** 성적만 (`data-lang-from`), 그 밖은 2023년 1월 이후. 수준(상·중·하)은 직접 |
| 보훈·장애·병역 | `bohun_yn`/`bohun_no`, `disabled_yn`/`disabled_no`, `military_status`(필/면제/미필), `military_rank`, `military_start`·`end`(date) | 프로필 |
| 자격증 | `license_1~5` 글 한 칸 (70자) "정보처리기사 / 한국산업인력공단 / 2026년5월20일", `etc_note` | 프로필 자격증 5개까지 |
| 자기소개서 | `essay_136~140` (200·500·200·200·800자, 직군별 `essay-set`) | 비슷한 이전 답 **추천만** |
| 종교상황 | `religion`(개신교·천주교·불교·없음·기타), 출석교회·교파·교회 주소·전화·담임목사, `faith_level`, `attendance`, 봉사활동, `religion_opinion`(종교관 350자, 필수) | 답변 보관함(직접 고른 답 기억). 종교관은 추천만 |

## 사이트 검증 (최종 제출 때, `resume_form.js` `submitChecks`)

- 필수: 지원구분, 성별, 생년월일(8자리·실제 날짜), 국적, 주소, 휴대전화(4+4자리), 사진, 종교, 종교관, 자기소개서 필수 문항
- 학력: 한 칸이라도 넣은 행은 학교명·소재지·주야·입학구분·입학년월·졸업구분·졸업년월 모두 (대학·대학원은 전공·평점·만점, 대학은 학위도). 평점 소수 둘째 자리, 만점 이하
- 경력: 넣은 줄은 9칸 모두, 시작 ≤ 종료
- 외국어: 시험 한 줄(시험명·점수·년·월)은 전부 또는 전무. 행정 직군은 영어 시험 1 필수
- 병역 '필'이면 기간·계급 필수. 보훈·장애 '예'면 번호 필수

## 엔진에 더한 것 (다른 사이트에도 적용)

- 어댑터 훅 `skipGrid(table)` + `mapControl`의 `region`(학력 영역)·`group`(여러 칸 한 묶음)·`optional`(비어도 확인 필요 아님)
- 앞자리가 글자로 고정된 휴대전화 칸("010 - [ ] - [ ]")은 가운데·끝만 넣음. 프로필 앞자리가 다르면 직접
- 프로필 '국적' 항목, 사전 `국적`
