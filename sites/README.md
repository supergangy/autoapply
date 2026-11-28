# 사이트별 정보

채용 플랫폼마다 폴더를 따로 두고, 그 플랫폼의 구조 메모·수집 자료를 모읍니다.
확장 코드도 플랫폼마다 파일이 따로 있어서(`extension/content/sites/<id>.js`) 한 사이트를 고쳐도 다른 사이트에 영향이 없습니다.
나중에 통합 자동화를 할 때는 [sites.json](sites.json) 목록을 기준으로 삼습니다.

| 플랫폼 | 폴더 | 확장 코드 | 기관 | 상태 |
|---|---|---|---|---|
| 페어리 (fairy.im·fairyhr.com) | [fairy/](fairy/README.md) | `sites/fairy.js` | KAIST, 세종학당재단 등 | 모의 페이지 검증 완료 (fairyhr.com은 같은 플랫폼, 지원서 화면 미확인) |
| 잡앤피플랩 (jobnlab.co.kr) | [jobnlab/](jobnlab/README.md) | `sites/jobnlab.js` | 국립한국문학관 | 모의 페이지 검증 완료 (실제 구조 기준) |
| AI-Recruit (ai-recruit.kr) | [airecruit/](airecruit/README.md) | `sites/airecruit.js` | 한국보건의료정보원 | 모의 페이지 검증 완료 (실제 구조 기준) |
| 사람인 | saramin/ | — | | 자료 필요 |
| 인크루트 | incruit/ | — | | 자료 필요 |
| 리크루터(마이다스 MRS2) | [recruiter/](recruiter/README.md) | `sites/recruiter.js` | 한국고용정보원 | 모의 페이지 검증 (1단계 실제, 2~4단계 템플릿 기준) |
| 커리어 · 플러스리크루트 · applyin · 리크루트랩 · 커리어링크 · cairos | — | — | 한국교통안전공단, 우체국물류지원단 등 | 호스트만 등록 (2026-11-28 잡알리오 조사, 자료 필요) |
| 그 외 | etc/ | — | | |

## 폴더 규칙

```
sites/<플랫폼>/
  README.md            플랫폼 공통 구조 (입력칸 모양, 반복 항목, 검색 팝업, 단계 이동, 직접 해야 하는 것)
  <기관>-<공고번호>.md   공고별 메모 (주소, 단계별 칸, 주의사항)
  *.json / *.png       페이지 구조 내보내기 결과, 스크린샷
private/<플랫폼>/       내가 실제로 입력한 값 등 개인정보 (공유·커밋 금지, .gitignore)
```

공통 프로필(모든 사이트에 같은 값)은 확장의 **프로필 편집**에 저장되고, 사이트마다 다른 것(지원분야 등)은 직접 고릅니다.

## 새 플랫폼 자료 모으는 법

1. 지원서 화면에서 팝업 → **페이지 분석** (숨은 칸이 열리도록 먼저 **이 페이지만 채우기**를 한 번 눌러도 좋음)
2. 팝업 → **페이지 구조 내보내기 (JSON)** → 받은 파일을 `sites/<플랫폼>/`에 넣기 (입력값은 안 들어감)
3. 단계가 여러 개면 단계마다 반복. 파일 이름: `<기관>_<단계번호><단계이름>.json`
4. 또는 Claude 내장 브라우저에서 직접 로그인 → Claude가 화면 구조를 읽기 전용으로 수집

## 새 플랫폼 어댑터 만드는 순서

1. `sites/<id>/README.md`에 구조 정리
2. `extension/content/sites/<id>.js`에서 `AA.registerAdapter({ id, name, host, ... })`
3. `extension/popup/popup.js`의 `CONTENT_FILES`, `test/harness.html`의 스크립트 목록에 추가
4. `test/fixtures/<id>-<기관>.html` 모의 지원서 + `test/harness.js` 기대값 추가 → 자동 테스트
5. `sites.json` 상태 갱신
