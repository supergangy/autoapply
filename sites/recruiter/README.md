# 리크루터 (마이다스아이티, MRS2) — `*.recruiter.co.kr`

기관마다 하위 도메인 (예: 한국고용정보원 `keis.recruiter.co.kr`). 주소에 `systemKindCode=MRS2`.

| 항목 | 내용 |
|---|---|
| 어댑터 | `extension/content/sites/recruiter.js` |
| 모의 지원서 | `test/fixtures/recruiter-keis.html` (`?step=1~4`) — 기본정보 22 + 자격/시험 19 + 2·4단계·자동 진행 18개 검증 |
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
