/**
 * 채용대행 플랫폼 어댑터 등록소.
 *
 * 범용 엔진(사전 + 라벨 탐색)으로 대부분 채우고, 플랫폼마다 특이한 부분만 사이트별 파일에서 보정한다.
 *   extension/content/sites/<플랫폼>.js  → AA.registerAdapter({...})
 *   sites/<플랫폼>/                      → 구조 메모·수집 자료 (사람이 읽는 문서)
 *
 * 어댑터에 넣을 수 있는 훅 (필요한 것만):
 *   id, name, host: /정규식/       플랫폼 식별 (호스트 이름으로 자동 선택)
 *   rules: [{ key, kind, label }]  단일 항목 규칙 추가 (기본 사전보다 우선)
 *   ignore: 'CSS 선택자'            분석/채우기에서 제외할 영역
 *   ignoreControl(el)              제외할 입력칸
 *   picker(el)                     검색 팝업으로 골라야 하는 칸이면 true
 *   pick(el, value, ctx)           picker 칸을 채우는 방법 (없으면 페이지 안 대화상자 방식)
 *   consentControl(el)             본인이 직접 확인할 칸이면 {label, all} — 절대 채우지 않고, 비어 있으면 자동 진행 멈춤
 *   groupControl(el)               여러 칸을 질문 하나로 묶을 때 {key, label, required} (예: 추가질문 체크박스들)
 *   forceVisible(el)               접힌 메뉴 안 칸처럼 숨어 있어도 채울 칸이면 true
 *   required(el)                   표시(*)는 없지만 필수인 칸 (예: 자기소개서)
 *   adjustProfile(profile)         사이트 규정에 맞게 프로필 조정 → { profile, notes:[{label, note}] } (예: 180일 미만 경력 제외)
 *   ignoreCaption / serverValues   표 caption 무시 / 서버가 그린 기본 선택값을 저장값으로 보고 유지
 *   keyColumns: { 목록: 칸 }        블록에서 먼저 골라야 하는 칸 (바꾸면 같은 블록이 초기화됨). 비어 있고 값을 모르면 블록을 미룸
 *   phoneFormat: 'digits'          전화번호를 숫자만으로
 *   mapControl(el)                 칸 이름으로 항목을 정함 → {key, kind} 또는 {list, col, kind, index, fixedIndex, region}
 *   skipGrid(table)                이 표는 표(행·열) 분석을 하지 않음 — mapControl로 칸마다 정할 때
 *   ignoreHeading(el)              소제목으로 보지 않을 요소 (칸 옆 작은 라벨이 소제목처럼 생긴 사이트)
 *   labelFallback(el)              라벨을 못 찾은 칸의 라벨 후보 [{el, text}] (항목 제목이 멀리 있는 화면)
 *   customLists: ['languages', …]  customFill이 블록 추가까지 직접 하는 목록 — 일반 '추가'·행 부족 안내에서 뺌
 *   customFill(doc, profile, H)    입력칸이 아닌 위젯(버튼형 선택·자체 드롭다운·주소 검색 창)을 직접 채움 (async)
 *                                  → [{ label, section, target, status, value, note, before, after, controls }]
 */
(function (g) {
  'use strict';
  const AA = (g.AutoApply = g.AutoApply || {});
  if (AA.adapters) return;

  AA.adapters = [];

  /** 사이트별 파일이 자기 어댑터를 등록한다. 같은 id면 교체(다시 주입돼도 안전). */
  AA.registerAdapter = function (adapter) {
    const i = AA.adapters.findIndex((a) => a.id === adapter.id);
    if (i >= 0) AA.adapters[i] = adapter;
    else AA.adapters.push(adapter);
    return adapter;
  };

  // 아직 구조 자료가 없는 플랫폼: 호스트만 등록 (범용 엔진으로 동작). 자료를 받으면 sites/<id>.js로 옮긴다.
  [
    { id: 'saramin', name: '사람인', host: /(^|\.)saramin\.co\.kr$/i },
    { id: 'jinhak', name: '진학어플라이', host: /(^|\.)jinhakapply\.com$/i },
    { id: 'jobkorea', name: '잡코리아', host: /(^|\.)jobkorea\.co\.kr$/i },
    // 2026-11-28 잡알리오 진행 공고 접수 링크에서 찾은 플랫폼 (sites/sites.json 참고)
    { id: 'career', name: '커리어(career.co.kr)', host: /(^|\.)career\.co\.kr$/i },
    { id: 'plusrecruit', name: '플러스리크루트(plusrecruit.co.kr)', host: /(^|\.)plusrecruit\.co\.kr$/i },
    { id: 'applyin', name: 'applyin.co.kr', host: /(^|\.)applyin\.co\.kr$/i },
    { id: 'recruitlab', name: '리크루트랩(recruitlab.co.kr)', host: /(^|\.)recruitlab\.co\.kr$/i },
    { id: 'careerlink', name: '커리어링크(careerlink.kr)', host: /(^|\.)careerlink\.kr$/i },
    { id: 'cairos', name: 'cairos.co.kr', host: /(^|\.)cairos\.co\.kr$/i },
  ].forEach(AA.registerAdapter);

  const GENERIC = { id: 'generic', name: '범용' };

  AA.detectAdapter = function (doc) {
    // 테스트용 모의 페이지: <meta name="autoapply-adapter" content="fairy">
    const forced = doc.querySelector('meta[name="autoapply-adapter"]');
    if (forced) {
      const a = AA.adapters.find((x) => x.id === forced.getAttribute('content'));
      if (a) return a;
    }
    let host = '';
    try { host = doc.defaultView.location.hostname || ''; } catch (e) { /* noop */ }
    return AA.adapters.find((a) => a.host && a.host.test(host)) || GENERIC;
  };
})(typeof window !== 'undefined' ? window : globalThis);
