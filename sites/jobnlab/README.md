# 잡앤피플랩 (JOB&PEOPLE LAB) — `*.jobnlab.co.kr`

기관마다 하위 도메인을 씀 (예: 국립한국문학관 `nmkl.jobnlab.co.kr`). 지원서 양식 틀은 기관이 달라도 같음.

| 항목 | 내용 |
|---|---|
| 어댑터 | `extension/content/sites/jobnlab.js` |
| 모의 지원서 | `test/fixtures/jobnlab-nmkl.html` — `?page=auth` 인증 화면(15개 검증), `?page=resume` 지원서 작성 화면(실제 구조, 78개 검증) + 자동 진행 10개 |
| 기관별 메모 | [nmkl-1001.md](nmkl-1001.md) (국립한국문학관 2027 제1차) |
| 확인 방법 | 2026-11-22 인증 화면·지원서 작성 화면(로그인 후)·공개 스크립트(`resumeItemSet.js` 등)·검색 팝업을 읽기 전용으로 조회 |

## 기술 구조

- ASP.NET Core + **jQuery 1.11** + jQuery UI. 서버에서 그린 `<table>` 기반 지원서 (`form[name=resumefrm]`)
- 모바일 접속 시 지원서 작성 차단 (PC만)
- CSP 헤더 없음 → 확장이 사이트 함수(`setLicenseItemValue` 등)를 호출할 수 있음

### 입력칸 모양

- **셀렉트**: `<span class="selectbox"><span>표시글자</span><select></span>` — select는 `opacity:0`으로 덮여 있고,
  `change` 이벤트가 나면 `selectboxFnc`가 앞 `<span>` 글자를 바꿈
- **체크박스·라디오**: `<label class="checkbox off"><input class="chk">` / `input.rdi` — 클릭 시 label에 `on/off` 클래스
- **날짜**: `readonly` text + jQuery UI datepicker, 형식 `yy-mm-dd` (예 `2023-02-17`), `maxlength=10`,
  `row-data-type="date"` (학력 졸업일은 `schooldate`)
- **주소**: 우편번호 팝업(`/Application/SearchPost/?no=N`) → `jusoCallBack`이 `ZipCode{N}`, `Address{N}` 채움

### 반복 항목 (표의 행)

- `<tbody id="2SC01" item-code="2SC01">` 안의 `<tr row-data-each="on" row-data-no="2SC01{순번}">`
- 행 추가: `$(tbody).addItemRowData(최대개수, 항목명, '')` — 최대 개수 넘으면 `허용된 개수를 초과하였습니다` alert
- 행 삭제: 행 끝 X 이미지 (`ResumeItemControl._remove`), 첫 행은 삭제 불가
- **행의 키 칸**(`row-data-key="on"`)을 채우기 전에는 나머지 칸이 `readonly`(회색), select 옵션은 비활성.
  키 칸의 `onchange`/`onkeyup` → `initItemTr()`가 행을 활성화. → **행은 왼쪽(키 칸)부터 채워야 함**
- readonly 칸도 폼 전송에는 포함됨 (disabled가 아님)

| item-code | 항목 | 칸 name (왼쪽부터, ★ = 키 칸) |
|---|---|---|
| `2SC01` | 학력 | ★`SchoolCode`(고등학교3/전문학사4/학사5/석사6/박사7), `SchoolTestRef`(검정고시), `SchoolName`+`SchoolNameCode`, `SchoolType`(전공/부전공/복수전공/해당없음), `SchoolMajor`+`SchoolMajorCode`, `SchoolEtype`(휴학/중퇴/재학/수료/졸업예정/졸업), `SchoolEdate` |
| `2ED01` | 교육 | ★`EduType`(학교교육1/직업교육2/기타9), `EduName`, `EduContent`, `EduTime`(직업교육만) |
| `2LI01` | 자격 | ★`LicenseName`(readonly, 검색 팝업)+`LicenseCode`, `LicenseOrg`, `LicenseNo`, `LicenseDate` |
| `2FO01` | 어학 | ★`ForeignLangCode`(TOEIC 1, TOEFL CBT 2, iBT 10, TEPS 3, G-TELP 4, JPT 5, JLPT 15, OPIc 12, 토익스피킹 14, NEW TEPS 25 …), `ForeignLangScore`(시험에 따라 점수칸 또는 등급 select로 바뀜), `ForeignLangRegNo`, `ForeignLangDate` |
| `2CA01` | 경력 | ★`CareerCom`, `CareerFire`(정규직1/무기계약직8/계약직2/인턴3/프리랜서4/파견근무5), `CareerSdate`~`CareerEdate`, `CareerDep`, `CareerPos`(직급), `CareerEndWhy`(직책), `CareerWork`, `CareerWeeklyHours`, `CareerIng`(퇴사1/재직2) |
| `2AT01` | 대외활동 | ★`ActivityGroup`, `ActivityPos`, `ActivityContent`, `ActivitySdate`~`ActivityEdate` |
| `2AW01` | 수상 | ★`AwardName`, `AwardOrg`, `AwardContent`, `AwardDate` |
| `2CU01` | 컴퓨터활용 | ★`SkillName`, `SkillLevel`(기초/보통/전문가), `SkillUsed`(1~10년) |
| `4ET01` | 기타(논문·수상·문학활동) | ★`EtcType`, `EtcTitle`, `EtcContent`, `EtcOrg`, `EtcDate` |
| `3ED01` | NCS 학교교육 | ★`NcsEduSchSubject`, `NcsEduSchOrg`, `NcsEduSchPoint`, `NcsEduSchTime`, `NcsEduSchMainContent` |
| `3ED02` | NCS 직업교육 | ★`NcsEduJobSubject`, `NcsEduJobOrg`, `NcsEduJobPoint`, `NcsEduJobTime`, `NcsEduJobMainContent` |
| `3CA01` | NCS 경력 | ★`NcsCareerCom`, `NcsCareerFire`, `NcsCareerSdate`~`Edate`, `NcsCareerDep`, `NcsCareerPos`, `NcsCareerWork` |
| `3EX01` | NCS 경험 | ★`NcsExperienceType`(사회봉사/동아리), `NcsExperienceGroup`, `NcsExperienceContent`, `Sdate`~`Edate` |

- NCS 항목은 질문별 "있음(y)/없음(n)" 라디오 아래에 표가 열리는 구조 (`fnAnswerAreaShow`)
- 병역(`#1MI01`): 병역구분 select(`fnChgMilitary`: 군필1/복무중2/면제3/미필4) → 군별·병과·계급·전역사유(`MTypeCode` 등)·기간(`MSdate`,`MEdate`)·면제사유(`MReason`)가 열림

### 검색 팝업 (별도 창, `window.open`)

| 칸 | 팝업 주소 | 결과 행 | 등록 시 호출 |
|---|---|---|---|
| 자격증명 | `/Application/SearchLicense/?rDNo={행번호}` | `licenseControl.setSelectedView('코드\|이름\|발급기관')` | `setLicenseItemValue(rDNo, {LicenseCode, LicenseName, LicenseOrg, LicenseNo})` |
| 학교명 | `/Application/SearchSchool/?rDNo=…&schoolCode={SchoolCode}` | `SchoolControl.setSelectedView('코드\|이름')` | `setSchoolItemValue(rDNo, {SchoolNameCode, SchoolName})` |
| 전공 | `/Application/SearchMajor/?cate=major\|majordouble\|minor&rDNo=…&schoolCode=…` | `majorControl.setSelectedView('코드\|이름')` | `setMajorItemValue(cate, rDNo, {SchoolMajorCode, SchoolMajor})` |

- 검색은 `form[name=seachFrm]` POST (`searchtext` 2자 이상 + `__RequestVerificationToken`). 로그인 없이도 열림
- **검색은 글자 그대로 부분 일치** — `컴퓨터활용능력 1급`(띄어쓰기) 0건, `컴퓨터활용능력1급` 1건 → 어댑터는 원래 이름 → 띄어쓰기 제거 → 등급·괄호 뺀 이름 순으로 검색
- 목록 표기가 다른 경우: `SQLD` → `SQLD(SQL개발자)` (발급기관은 옛 이름 `한국데이터베이스 진흥원`) — 괄호 표기만 다른 결과가 **하나뿐**이면 고르고 "확인 필요" 안내, 여러 개면 직접 선택
- 발급기관은 이미 적힌 값 → 프로필 값 → 검색 목록 값 순으로 넣음 (목록의 기관명이 옛 이름일 수 있음)
- 학교 검색은 캠퍼스별로 나옴: `한국외국어대학교` → `(글로벌캠퍼스)`, `(서울캠퍼스)` — 여러 개면 직접 선택
- 고등학교는 검색 없이 학교명 직접 입력 (`고등학교는 학교명을 직접 입력해주세요`)

## 어댑터 동작

1. 반복 행 밖의 `readonly` 칸(본인인증 이름·전자우편·글자수 칸·첨부파일 등)은 건드리지 않음. 날짜·주소칸은 예외
2. 채용공고(`RecruitId`, 바꾸면 페이지 새로고침)·지원분야(`ApplyField*`)는 사용자가 직접 선택
3. 학교·전공·자격증 검색 칸: 같은 사이트에 검색 요청 → 같은 이름이 있으면 사이트의 등록 함수로 입력
   (팝업에서 고르고 '등록'을 누른 것과 같은 결과). 없거나 여러 개면 주황 표시로 남김
4. **응시자격 체크박스는 동의 항목** — 자동 체크 안 함. 비어 있으면 '채우고 다음 단계로'가 멈춤
5. **블라인드 채용 감지**: 페이지에 블라인드 + 출신학교 안내가 있으면 프로필의 학교명이 들어간 값(예: 수상 기관 '○○대학교')은 넣지 않고 주황 표시
6. 표 caption 무시(`ignoreCaption`) — 화면 제목(h3)으로 섹션 판단 (경험 사항 표 caption이 '교육사항')
7. 서버가 그린 선택값 유지(`serverValues`) — 임시저장 후 다시 열면 저장값이 기본 선택으로 내려오므로 덮어쓰기 끄면 그대로 둠
8. 자기소개서(`SelfIntro*`)는 필수로 표시 — 비어 있으면 자동 진행이 '저장 후 다음 단계'를 누르지 않음
9. **근속 180일 미만 경력은 넣지 않음** (사이트 규정, 넣으면 '저장 후 다음 단계'에서 거부) — 결과 패널에 'i' 안내
10. 사이트가 잠가 둔 칸(취업지원 '아니오' → 보훈번호 등)은 '잠긴 칸(해당 없음)' — 주황 표시 안 함
11. 비밀번호·본인인증·약관 동의·첨부파일·최종입사지원은 하지 않음

## 알림창(alert/confirm) 주의

- 이 사이트는 검증 실패·확인을 전부 브라우저 기본 알림창으로 띄움
  (예: 약관을 안 펼치고 전체동의 → `아래 약관을 확인하셔야 전체 동의를 클릭할 수 있습니다`, 입사지원서 작성 → confirm)
- **Claude 내장 브라우저는 기본 알림창을 막고 `confirm()`을 항상 '취소'로 돌려줌** → 그 창에서는 `입사지원서 작성`이 아무 반응 없음.
  실제 Chrome(확장이 도는 곳)에서는 정상적으로 확인창이 뜸

## 직접 하는 것 (확장이 안 함)

- 본인인증(NICE 휴대폰/PASS) — 보안문자·인증번호는 사용자 본인만
- 비밀번호, 약관 동의, `입사지원서 작성` 버튼(지원분야 확정), 최종 제출

## 실제 Chrome 확인 결과

- 2026-11-22 자격증 4개: 정보처리기사·한국사능력검정시험1급 검색 등록 성공, 발급기관·번호·취득일 입력 성공.
  SQLD·컴퓨터활용능력 1급은 검색 표기 차이로 자격증명만 비어 있었음 → 위 검색 규칙으로 수정 (모의 테스트 12개 추가)
- 응시자격: 체크 안 하고 주황 표시 ✓ / 성명·전자우편(인증값) 그대로 ✓ / 비상연락처·관계 입력 ✓ / 취업지원 '아니오' 유지 ✓
- 고친 것: 취업지원 '아니오'로 잠긴 보훈번호·관계 칸이 주황으로 표시됨 → '잠긴 칸(해당 없음)'으로 표시 안 함.
  투명 셀렉트(.selectbox) 위 표시가 안 보임 → 감싼 상자에 표시

## 아직 확인 못 한 것 (실제 Chrome + 확장으로)

- 사이트 등록 함수(`setLicenseItemValue`) 호출 후 행 활성화·달력이 정상인지
- 직접 넣은 값이 `임시저장`·`저장 후 다음 단계`에서 서버에 그대로 저장되는지
- 지원서 보기 페이지 구조 (최종입사지원 버튼 이름은 안내문 기준)
- 학교명 검색(`SchoolName`)은 이 기관 양식엔 없음 — 다른 기관 양식에서 확인 필요
