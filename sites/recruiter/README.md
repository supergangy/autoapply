# 리크루터 (마이다스아이티, MRS2) — `*.recruiter.co.kr`

기관마다 하위 도메인 (예: 한국고용정보원 `keis.recruiter.co.kr`). 주소에 `systemKindCode=MRS2`.

| 항목 | 내용 |
|---|---|
| 어댑터 | `extension/content/sites/recruiter.js` |
| 모의 지원서 | `test/fixtures/recruiter-keis.html` (`?step=1~4`) — 기본정보 22 + 자격/시험 19 + 2·4단계·자동 진행 18개 검증 |
| 모의 지원서 (새 화면) | `test/fixtures/recruiter-v1.html` — v1 기본정보(병역·주소·한문이름·생년월일·성별) 32개 검증 |
| 기관별 메모 | [keis-272185.md](keis-272185.md) (한국고용정보원 2026년도 2차 계약직(대체인력)) |
| 확인 방법 | 2026-11-24 지원서 시작 화면 + 지원서 1단계(로그인 후) + 공개 템플릿 `writeResumeTemplate.js`·`writeResume.js` 읽기 전용 조회 |

## 기술 구조

- jQuery 2.1 + 마이다스 자체 스크립트 (`jquery.midas.linkedForm.js`, `midas.customUI.js`, `_Form.min.js`, `applicantCommon.js`), 주소검색 postcodify
- **reCAPTCHA v3**(보이지 않는 봇 검사)가 시작 화면에 있음 → 이 화면은 사용자가 직접
- 칸 라벨: `div.subject > label.h2` + `div.row` 안의 입력칸, 안내는 `div.wrapGuide > div.guide`

## 1단계: 지원서 시작 (`/app/applicant/registResume?jobnoticeSn=…&systemKindCode=MRS2`, `form#frm` → `writeResume`)

| 라벨 | 칸 | 확장 동작 |
|---|---|---|
| 개인정보 수집ㆍ이용 동의 | `내용확인` 버튼 → 동의 | **직접** |
| 성명 | `#name` | 프로필 이름 |
| 휴대전화 | `#mobile1`(3) `#mobile2`(4) `#mobile3`(4) → `#mobileCombined` | 프로필 휴대폰 |
| 이메일 / 확인 | `#email`, `#emailConfirm` | 프로필 이메일 |
| 비밀번호 / 확인 | `#password`, `#passwordConfirm` | **직접** |
| 본인확인 | `이메일 인증` 버튼 + 인증번호 `#certificated` | **직접** |
| | `지원서 작성` 버튼 | **직접** |

## 2단계 이후: 지원서 작성 (`/mrs2/applicant/resume/writeResume`)

- 로그인: `/app/applicant/modifyResume` (공고명 선택 + 성명 + 이메일 + 비밀번호) — **옆에 '지원서 삭제' 버튼 주의**
- 단계 탭: 기본정보 / 경험/경력/교육사항 / 자격/시험 / 자기소개서 / **최종제출**. 탭·`다음`은 `type=submit` → **누르면 저장 후 새로고침**. 하단 `임시저장`
- 화면은 공통 템플릿(`WriteResumeTemplate`의 applicant, recruitField, contact, handicap, patriot, military, highschool, college,
  career, ncsAcademyEdu, ncsJobEdu, ncsCareer, ncsActivity, ncsLicense, foreignExam, license, education, activity, award …)으로 공고마다 필요한 것만 그림
- 칸: `div.subject > h2.h2` 섹션, `label.span.title` 라벨, 반복은 `div.row.loop[data-loop=…]` + 아이콘 버튼(`data-button=add/remove/reset`, 글자 없음)
- 검색칸: `div.search input[type=search][data-type=license|college|highschool|major|foreignExam|address]` + **Enter** → 동기 AJAX(`/com/code/retrieveLicenseList` 등)
  → `ul.searchResultList button[data-code][title]` / 없으면 `button.registKeyword` "…(으)로 등록하기"(외국어시험은 없음). 고르면 숨은 `…Name`/`…Code` 채움 + 잠긴 칸 열림
- 날짜: `input.date[data-dates="…:YMD"]`, 형식 `2024.05.12` (사이트 `D.date`)
- 추가질문: 자격요건 해당(체크박스 드롭다운), 임용조건 확인·블라인드 서약(select '확인'), 사회형평·선택 우대 13개(select '대상(n점)/비대상(0점)')

## 어댑터 동작

1. 지원분야(분야·직무), 추가질문(자격요건·확인·서약) → **직접** (자동 진행이 멈춤)
2. 우대 select: 보훈·장애인·기초수급·북한이탈·다문화·비수도권 → 프로필로 대상/비대상. 한부모·자립준비·경력보유여성·고졸·청년인턴·청년·**이전지역인재(지역인재와 별개)** → 직접
3. 긴급연락처 [번호] [지원자와의 관계] — 같은 라벨 아래 두 칸을 placeholder로 구분
4. 자격증·외국어시험 검색: 띄어쓰기 뺀 이름 → 원래 이름 → 등급 뺀 이름으로 Enter 검색, 같은 이름(또는 괄호 표기만 다른 것 하나) 클릭.
   목록에 없으면 자격증은 "직접 등록", 외국어시험은 '직접 선택'. 이미 고른 칸은 그대로
5. 반복 항목은 아이콘 '추가' 버튼으로 늘림, 날짜는 `YYYY.MM.DD`
6. 자동 진행: `다음`만 누름 (= 저장 후 새로고침 → 백그라운드가 새 화면에서 이어서 진행). `최종제출`·`임시저장`은 안 누름
7. **반복 칸은 칸 이름으로 항목 지정** (`career[1].entranceDate` → 경력 2번째 입사일 등, `mapControl`) — 근무기간 날짜 2칸이 글자 없는 `<label>`에 싸여 있어
   라벨 추측이 '직장경력' 제목을 잡던 문제(2026-11-24 실제 화면: 시작일에 회사명, '+' 안 누름) 해결. 근무기간 `[재직중/퇴사]` 라디오 → '퇴사'를 골라야 종료일 칸이 열림

## 아직 확인 못 한 것

- 이 공고의 2~4단계 실제 칸 (1단계만 화면으로 확인, 나머지는 공통 템플릿 기준 추정)
- 실제 Chrome에서 검색 선택·아이콘 추가 버튼 동작

## 추가질문 (writeResumeTemplate.js 빌더 타입)

- `SINGLE`: `<select name="additionalInfo[n].selectedItem">` + `.title` 질문
- `MULTI`: `.title`에 "질문 (최소 1개, 최대 1개 선택가능)" + `[data-dropdown]` 안 `.dropdown-menu` 체크박스(`name=additionalInfo[n].selectedItem`).
  선택지 글자가 26자 이하면 드롭다운(버튼 눌러야 보임), 길면 펼쳐서 표시. 고른 답은 옆에 `label.selectedCheckbox input[data-name]` 칩(복사본)으로 표시
- `TEXT`: `<textarea name="additionalInfo[n].textInput">` (경험 및 경력기술서는 `experienceBuilder.textInput`)
- 어댑터: 질문 글자에 확인·동의·서약·자격요건·결격 등이 있으면 동의 항목(직접), 아니면 일반 칸 →
  `groupControl`로 체크박스들을 질문 하나로 묶고 `forceVisible`로 접힌 메뉴 안 체크박스도 채움, 칩은 `ignoreControl`.
  사전에 없으니 '답변 보관함'의 기타 답으로 기억·재사용 (예: 한국사능력검정시험 1급(10점))

## 새 화면 (v1, React) — `/v1/applicant/resume-form/<공고번호>?step=1`

2026-11-30 `kumc.recruiter.co.kr` 공고 270212(고려대 의과대학 연구교수, 로그인 후 1단계)에서 확인. 같은 `*.recruiter.co.kr`이라도
공고에 따라 이 새 화면이 나옴. 로그인: `/v1/applicant/modify-resume/login?jobnoticeSn=…` (옆에 '지원서 삭제' 버튼 주의).
단계: 기본정보 / 학력 및 연구/경력 / 어학/자격/기타 / 자기소개서/역량기술서 / 최종 점검. 하단 `임시저장`·`이전`·`다음`, 상단 `저장 후 나가기`.

| 항목 | 화면 | 확장 동작 (`customFill`, `labelFallback`) |
|---|---|---|
| 칸 이름 | react-hook-form 경로 `basicInfoGroupAnswers.chineseName`, `addressGroupResumeItemAnswers.currentAddress.zipCode` 등 | — |
| 라벨 | 항목 묶음 맨 위 `div > p` (칸보다 6단계 이상 위) | 라벨을 못 찾은 칸(생년월일 날짜칸·성별 라디오)은 이 제목으로 |
| 한문이름 | 글자칸 | 사전에 '한문' 추가 |
| 생년월일·입대일·제대일 | name 없는 날짜칸 (`YYYY.MM.DD`, 병역은 `YYYY.MM`으로 표시) | 글자 입력 + focusout으로 반영됨 (Enter도 됨) |
| 병역구분 | `li > button` 묶음 비대상/군필/미필/면제/복무중, **첫 버튼이 기본값**, 고른 버튼은 inline style(color·흰 배경) | 프로필 값 버튼 클릭 (기본값 '비대상'이면 바꿈, 다른 값이 골라져 있으면 그대로) |
| 계급·제대구분·군별 | 자체 드롭다운: `.ats-group > button`(글자 '…을 선택해주세요.') → `#dropdown-body li button[value]` (첫 항목 `선택안함_옵션`) | 열고 글자로 골라 클릭. 이미 고른 칸은 열어서 종류 판별 |
| 면제사유 | '면제'일 때만 보이는 글자칸 | 프로필 면제사유 |
| 주소 | 우편번호·주소·상세 칸이 **잠김**. `주소입력` → 창(`[role=document]`)에서 도로명주소 검색(사이트가 business.juso.go.kr 호출) → 결과 `li` 클릭 → 상세주소 → `확인`. 두 번째 주소(주민등록지)엔 `상동` | 현주소: 검색해서 같은 도로명(괄호·시도 표기 무시)을 고름. 같은 게 없으면 취소하고 '직접'. 주민등록지: `상동`. 등록기준지·본가: 프로필에 없어 직접 |

선택지 (2026-11-30): 계급 이병~원수·기타(01~20, 99), 제대구분 만기제대·소집해제·의가사제대·의병제대·불명예제대·상이제대,
군별 육군·해군·공군·해병·전경·의경·해경·공익·병역특례·카투사·의무소방·기타. 복무기간 옆 `18/21/24 개월` 버튼은 입대일 기준 제대일 계산.

아직 확인 못 함: 2~5단계 화면, 이 화면에서 자동 진행('다음' 뒤 저장 확인 창 등).
