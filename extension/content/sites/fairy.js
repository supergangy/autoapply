/**
 * fairy.im / fairyhr.com (Hustation) — KAIST, 세종학당재단 등. Next.js + MUI.
 * 두 도메인은 같은 플랫폼 (2026-11-28 ksif.fairyhr.com 첫 화면 확인: 같은 Next.js·MUI·경로. 지원서 화면은 미확인)
 * 구조 메모: sites/fairy/README.md, sites/fairy/kaist-632.md
 *
 * - 칸 name이 react-hook-form 경로: <섹션키>_<템플릿ID>.<블록번호>.sections.<칸번호>.value
 * - 전공명·자격증명·어학시험명은 읽기전용 + 클릭하면 MUI 검색 대화상자 → 기본 pick(페이지 안 대화상자) 사용
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;

  AA.registerAdapter({
    id: 'fairy',
    name: '페어리(fairy.im·fairyhr.com)',
    host: /(^|\.)(fairy\.im|fairyhr\.com)$/i,
    phoneFormat: 'digits', // 비상연락처 등 숫자만 (01012345678)
    // 화면에 안 보이는 보조 칸: 검색 팝업으로 고른 항목의 코드, 블록 개수
    ignoreControl: (el) => /_code$/.test(el.name || '') || /^requiredCount\./.test(el.name || ''),
    // 읽기전용 + 옆에 "<이름>.xxx_code" 칸이 있으면 검색 팝업으로 골라야 하는 칸
    picker: (el) => {
      if (!el.readOnly || el.tagName !== 'INPUT' || !el.name) return false;
      const base = el.name.replace(/\.value$/, '').replace(/["\\]/g, '\\$&');
      return !!el.ownerDocument.querySelector(`input[name^="${base}."][name$="_code"]`);
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
