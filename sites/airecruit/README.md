# AI-Recruit — `*.ai-recruit.kr`

기관마다 하위 도메인 (예: 한국보건의료정보원 `khis.ai-recruit.kr`). API는 `api.ai-recruit.kr` (로그인 토큰 필요).

| 항목 | 내용 |
|---|---|
| 어댑터 | `extension/content/sites/airecruit.js` |
| 모의 지원서 | `test/fixtures/airecruit-khis.html` (`?step=0~2`) — 입사지원 68개 + 1·3단계 8개 + 자동 진행 13개 검증 |
| 기관별 메모 | [khis-6af16dab.md](khis-6af16dab.md) (한국보건의료정보원 2026년 6차 직원채용) |
| 확인 방법 | 2026-11-23 공고 페이지·지원서 화면(사용자 로그인 후)을 읽기 전용으로 조회 |

## 기술 구조

- **Angular 17.2** (`<app-root ng-version>`) + **Angular Material (MDC)** + Tailwind. 페이지 제목은 `Vendor`
- 라우트: `/recruits/:id`(공고) → `지원하기` → `/applicant/:id`(지원서) / `preview` / `result`, `/signin`, `/my`
- 지원서 = **mat-stepper 3단계** (기본정보 → 입사지원 → 자기소개서). 모든 단계가 DOM에 있고 안 보이는 단계는
  `visibility:hidden; height:0`. 각 단계 하단 `다음으로`, 상단에 항상 `저장하기`·`제출하기` + 저장일시·제출마감
- **동적 양식**: 칸 이름이 없고 `formcontrolname`이 종류만 나타냄 (`inputCtrl`, `selectCtrl`, `dateCtrl`, `radioCtrl`,
  `autoCompleteCtrl`, `textareaCtrl`, 기간은 `from`/`to`). 라벨은 칸 바깥 `div.custom-form-label`("출생월일 *")
- 칸 묶음은 커스텀 요소: `form-date-element`, `form-language-test-element` 등. 소제목은 `form-header-element > div`(18px 굵게)

### 입력칸 모양

| 종류 | DOM | 엔진 처리 |
|---|---|---|
| 드롭다운 | `mat-select[role=combobox][aria-haspopup=listbox]` — 누르면 `.cdk-overlay-container`에 `[role=listbox]` > `mat-option[role=option]` | **커스텀 드롭다운**: 트리거 클릭 → 목록에서 같은 글자 클릭 → 닫힘 확인. 없으면 배경 클릭/Esc로 닫고 '확인 필요' |
| 날짜 | `input.mat-datepicker-input` (형식 `YYYY-MM-DD`). **출생월일은 `MM-DD`** (예 `09-22`, 연도 없음) | 글자로 입력. 라벨이 "…월일"(년 없음)이면 월-일만 |
| 기간 | `mat-date-range-input` 안 `from`/`to` 두 칸 | 시작~종료 |
| 라디오 | `mat-radio-group` > `mat-radio-button` > 실제 `input[type=radio]` + `label[for]` | 해당/비해당 |
| 자동완성 | `input[role=combobox][aria-autocomplete=list]` (자격증명). 입력 0.5초 뒤 서버 검색(`qualificationApi.list`), 결과 없으면 입력 글자 자체가 항목(creatable). **고른 값만 인정 — 칸을 벗어날 때(blur, `leave()`) 고른 값과 다르면 되돌림(안 골랐으면 빈칸)** | 띄어쓰기 뺀 이름 → 원래 이름 → 등급 뺀 이름으로 검색, 최대 6초 대기 후 같은 이름 클릭. 값이 있는 칸은 덮어쓰지 않음. 못 고르면 글자 지우고 '직접 선택' |
| 반복 블록 | 소제목 아래 블록들 + `추가입력` 버튼 | 프로필 항목 수만큼 `추가입력` |
| 자소서 | `textarea` + 바로 뒤 `<div>/700</div>` | 문항·700자 인식, 비워 둠 |

## 어댑터 동작

1. 1단계 `지원자격`(`formcontrolname=qualification`, 지원할 직렬·직급 선택) → **직접 선택** (동의 항목처럼 멈춤)
2. 이름·전화번호·이메일(계정 정보, disabled) → 해당 없음
3. `공통자격 요건에 모두 충족하십니까?` → 동의 항목 (자동 선택 안 함)
4. 우대사항 라디오: 긴 법령 질문 대신 **바로 위 소제목**(장애인, 취업지원 대상자(보훈), 저소득층, 비수도권 지역인재, 북한이탈주민·다문화가족)으로 인식.
   자립준비 청년·기간제 근로자(법인 근무 이력)는 프로필에 없어 직접
5. 사이버국가고시센터 사전등록 여부 → 프로필의 어학 "사전등록" 값 (없으면 직접)
6. **자격증 `구분(가산점 해당 자격증)`을 블록에서 가장 먼저** 고름 — 바꾸면 같은 블록의 자격증명·발급기관 등이 초기화됨.
   페이지에 "N점 | 자격증 목록" 가산점 표가 보이면 그 표에 있는 자격증은 `해당`, 없으면 `미해당`. 표를 못 찾으면 구분은 직접,
   그 블록의 나머지 칸은 미뤘다가 구분을 고른 뒤 다시 실행하면 채움. 구분이 이미 골라진 블록은 덮어쓰기를 켜도 구분을 안 바꿈(빈칸만)
7. 자동 진행: `다음으로`만 누름. `저장하기`·`제출하기`는 절대 안 누름

## 직접 하는 것

회원가입·로그인, 공고의 `지원하기`, 지원자격(직렬·직급) 선택, 동의·확인 항목, 제출하기

## 실제 사이트 확인

- 2026-11-23 사용자의 기존 지원서(예전에 직접 입력·저장한 값이 있음)로 구조 확인
- 2026-11-23 실제 Chrome(덮어쓰기 켬): 67칸 입력, 자격증 블록 추가 ✓. **자격증명 2칸 빈칸** — 원인: 서버 검색이 1.5초 대기보다 늦어 못 고름 +
  저장돼 있던 '정보처리기사'를 다시 입력 → 고른 값이 아니라서 사이트가 비움. → 위 규칙으로 수정 (모의 페이지도 실제 동작으로 바꿔 검증)
- 경험사항·수상내역은 실제 화면에 블록이 0개라 칸 구성을 못 봄 → 모의 페이지는 추정 칸

## 아직 확인 못 한 것 (실제 Chrome + 확장으로)

- mat-select 목록 열기/고르기, 자동완성 선택이 실제 Angular 폼 값(form control)에 반영되는지
- `다음으로`가 저장까지 하는지, 단계 검증 방식
- 경험사항·수상내역 블록의 실제 칸
