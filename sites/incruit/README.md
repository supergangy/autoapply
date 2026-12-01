# 인크루트 (recruit.incruit.com) — 기관별 채용 사이트

주소: `https://recruit.incruit.com/<기관코드>/…` (예: 부산관광공사 `bto`). 기관마다 같은 틀.

| 항목 | 내용 |
|---|---|
| 어댑터 | `extension/content/sites/incruit.js` |
| 모의 지원서 | `test/fixtures/incruit-bto.html` — 자격증 검색 대화상자·어학 연결 선택 25개 검증 |
| 확인 방법 | 2026-12-01 부산관광공사 공고 2611250004, 로그인 후 지원서 화면 구조 읽기 (임시저장·제출 안 누름) |
| 자동 실행 주소 | `/<기관>/resumeinfoapply/<공고>` (지원서 작성·수정) — `extension/shared/rules.js` |

## 들어가는 길

`/<기관>/applymng/<공고>` (지원서 내역 조회: 지원정보 수정 · **지원취소** · 지원서 작성) → **지원서 작성** 버튼 →
사이트가 `/api/ svc=applypstn-s` 확인 후 `/<기관>/resumeinfoapply/<공고>`로 `app` 값을 POST해 **팝업 창**(`popresumeupdate`, 1310×860)으로 엶.
주소를 바로 열면 "비정상적인 접근입니다.[E01]". 팝업 창에는 툴바가 없어 확장 아이콘이 안 보임 → 자동 입력은 그대로, 아이콘이 필요하면 '탭으로 표시'.

## 지원서 칸 (이름이 고정: `DGnnn_…`)

| 섹션 | 칸 | 확장 동작 |
|---|---|---|
| 기본인적사항 | 성명 한 줄에 한글/한자/영문 3칸 (placeholder로 구분) | 범용 엔진 (placeholder) |
| 자격사항 DG006 | 블록 `.dv_RsmDG006`, 자격증명 `DG006_License_Cd`(readonly) · 발급기관 `DG006_Publish_Place` · 취득일자 `DG006_Obtain_Dt`(readonly 달력, YYYY-MM-DD) | 칸 이름으로 항목·순번 (`mapControl`) |
| └ 자격증명 | 칸을 누르면 `#certificateId`에 칸 id → `#certificate` 대화상자 → `#inputcertificate` + `#searchcertificate`(AJAX `svc=searchcertificate`) → `#certificatelist li[onclick=inputCertificate(id, 이름)]`. 없으면 `li.empty` "[이름]을 자격증명으로 선택" | 같은 이름 고르기, 없으면 입력한 이름 그대로 선택 (확인 필요 표시) |
| └ 블록 추가 | `.dv_DG006AddBt` '추가' → 새 블록 id `DG006_License_Cd1`… / 삭제 `.dv_DG006DelBt` | 프로필 자격증 수만큼 |
| 어학사항 DG005 | 언어 `DG005_Exam_Lang_Cd`(영어·일어·중어·불어·독어·스페인어·베트남어·러시아어·인도네시아어·이탈리아어·직접입력) → 바꾸면 시험 `DG005_FrgnExam_Cd`를 새로 그림(`#spanExamNm_N`) → 시험을 고르면 결과 칸 `.dv_ObtainRst`를 새로 그림: 점수 `DG005_Obtain_Rst_Point` 또는 등급 `DG005_Obtain_Rst_Grd`(OPIc 등) · 등록번호 `DG005_Reg_No` · 취득일자 `DG005_Obtain_Dt` | 칸이 차례로 새로 그려져 `customFill`에서 순서대로 (언어 → 목록 기다림 → 시험 → 결과 칸 기다림 → 점수/등급). 프로필에 언어가 없으면 시험명으로 (TOEIC → 영어). 등급 줄임말 IH → Intermediate HIGH |
| └ 블록 추가 | `.dv_DG005AddBt_2` / 삭제 `.dv_DG005DelBt_2` | 프로필 어학 수만큼 |
| 경험 혹은 경력사항 DG018 | 블록 `.dv_RsmDG018`: 구분 `DG018_Town_Act_Ty_Cd`(경험/경력, 골라도 칸은 그대로) · 소속조직 `DG018_Town_Nm` · 역할 `DG018_Rspn_Office` · 활동기간 `DG018_Term_Start`~`DG018_Term_End`(readonly 달력) · 활동내용 `DG018_Act_Cont`. 추가 `.dv_DG018AddBt` / 삭제 `.dv_DG018DelBt` | 프로필 경력 → '경력' (소속조직 = **근무부서**, 없으면 회사명 · 역할 = **직위** · 활동내용 = 담당업무), 이어서 경험 → '경험' (기관·역할·내용). 사용자가 정한 대응 (2026-12-01) |
| 섹션마다 | `임시저장`(`.dv_AutoSave`), 아래 고정 바 `임시저장` · `최종제출` | 누르면 프로필 저장 (자동 입력 켠 경우) — 확장이 누르지는 않음 |

영어 시험 목록 (2026-12-01): TOEIC, TOEFL(CBT/PBT/IBT), TEPS, NEW TEPS, G-Telp, G-Telp Speaking, TOEIC Speaking, TOSEL, TEPS-Speaking, TEPS-Writing, OPIc, IELTS.
OPIc 등급: Advanced Low, Intermediate HIGH, Intermediate MID-3/2/1, Intermediate LOW, Novice High/Mid/Low.

아직 못 본 것: 학교교육·직업교육·경험/경력 칸의 실제 동작 (범용 엔진으로 동작), 제출서류 업로드.
