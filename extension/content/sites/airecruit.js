/**
 * AI-Recruit (*.ai-recruit.kr) — 한국보건의료정보원 등. Angular 17 + Angular Material.
 * 구조 메모: sites/airecruit/README.md
 *
 * - 드롭다운은 기본 <select>가 아닌 mat-select → 엔진의 커스텀 드롭다운(role=combobox/listbox) 처리로 고름
 * - 자격증명은 mat-autocomplete 입력칸 → 글자 입력 후 목록에서 같은 이름을 고름 (없으면 입력한 글자 그대로)
 * - 단계: mat-stepper (기본정보 → 입사지원 → 자기소개서), 각 단계 '다음으로', 상단 '저장하기'·'제출하기'
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;

  AA.registerAdapter({
    id: 'airecruit',
    name: 'AI-Recruit',
    host: /(^|\.)ai-recruit\.kr$/i,
    // 1단계 '지원자격' = 지원할 직렬·직급(지원분야) 선택 → 사용자가 직접
    consentControl: (el) => (el.getAttribute('formcontrolname') === 'qualification' ? { label: '지원자격 (지원분야) — 직접 선택' } : null),
    // 자격증 블록: '구분(가산점 해당 자격증)'을 먼저 골라야 함 — 바꾸면 자격증명·발급기관 등이 초기화됨
    keyColumns: { certificates: 'bonus' },
    // 자동완성 입력칸 (자격증명 등)
    picker: (el) => el.tagName === 'INPUT' && el.getAttribute('aria-autocomplete') === 'list',
    pick: (el, value, ctx, H) => H.pickAutocomplete(el, value, ctx),
  });
})(typeof window !== 'undefined' ? window : globalThis);
