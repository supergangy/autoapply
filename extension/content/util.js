/**
 * 공통 유틸: 텍스트 정규화, 라벨/섹션 탐색, 값 설정(프레임워크 호환 이벤트 포함), 하이라이트.
 * 모든 함수는 전달받은 element의 ownerDocument 기준으로 동작한다(iframe/테스트 하네스 호환).
 */
(function (g) {
  'use strict';
  const AA = (g.AutoApply = g.AutoApply || {});
  if (AA.util) return;

  const U = {};
  const SKIP_INPUT_TYPES = new Set(['hidden', 'submit', 'button', 'image', 'reset', 'file', 'password']);
  const INLINE_LABEL_TAGS = /^(SPAN|LABEL|EM|STRONG|B|I|SMALL|FONT)$/;
  const FOLLOWING = 4; // Node.DOCUMENT_POSITION_FOLLOWING

  // ───────────────────────── 텍스트 ─────────────────────────
  U.clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

  /** 비교용 정규화: 공백·기호·'필수' 표시 제거, 소문자화 */
  U.norm = (s) =>
    U.clean(s)
      .toLowerCase()
      .replace(/[\[(（]\s*(필수|선택)\s*[\])）]/g, '')
      .replace(/필수(입력|항목)?/g, '')
      .replace(/[\s*:：※★☆•·ㆍ,]/g, '');

  U.digits = (s) => String(s == null ? '' : s).replace(/\D/g, '');
  U.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  U.cssEscape = (s) => (g.CSS && g.CSS.escape ? g.CSS.escape(s) : String(s).replace(/["\\\]]/g, '\\$&'));

  /** 요소의 보이는 텍스트(입력칸/옵션/버튼/스크립트 제외) */
  U.textOf = (el) => {
    if (!el) return '';
    let out = '';
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) out += c.textContent;
        else if (c.nodeType === 1) {
          if (/^(SCRIPT|STYLE|SELECT|TEXTAREA|OPTION|BUTTON|NOSCRIPT)$/.test(c.tagName)) continue;
          if (U.isCombo(c)) continue; // 커스텀 드롭다운의 선택값은 라벨 글자가 아님
          walk(c);
          out += ' ';
        }
      }
    };
    walk(el);
    return U.clean(out);
  };

  // ───────────────────────── 컨트롤 판별 ─────────────────────────
  U.type = (el) => (el.tagName === 'INPUT' ? (el.getAttribute('type') || 'text').toLowerCase() : U.isCombo(el) ? 'combo' : el.tagName.toLowerCase());

  /**
   * 커스텀 드롭다운 (ARIA combobox + listbox): Angular Material mat-select, MUI Select 등.
   * 실제 <select>가 없고, 누르면 페이지 위에 목록(role=listbox / option)이 뜬다.
   */
  U.isCombo = (el) =>
    !!(el && el.nodeType === 1 && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(el.tagName) &&
      ((el.getAttribute('role') === 'combobox' && (el.getAttribute('aria-haspopup') || 'listbox') === 'listbox') ||
        (el.getAttribute('role') === 'button' && el.getAttribute('aria-haspopup') === 'listbox')));
  // 입력칸 찾기용 선택자 (커스텀 드롭다운 포함)
  U.CONTROL_SEL = 'input,select,textarea,[role="combobox"]:not(input),[role="button"][aria-haspopup="listbox"]';
  U.FIELD_SEL = 'input:not([type=hidden]),select,textarea,[role="combobox"]:not(input),[role="button"][aria-haspopup="listbox"]';

  /** 커스텀 드롭다운에 지금 골라져 있는 글자 ('' = 안 고름) */
  U.comboValue = (el) => {
    const vt = el.querySelector('.mat-mdc-select-value-text, .mat-select-value-text, [class*="select-value-text" i]');
    if (vt) return U.textOf(vt);
    if (el.querySelector('[class*="placeholder" i]')) return '';
    return U.clean(el.textContent).replace(/^​$/, ''); // MUI는 빈 선택을 폭 없는 공백으로 표시
  };
  U.isDisabled = (el) => !!(el.disabled || el.getAttribute('aria-disabled') === 'true');

  U.isControl = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const t = el.tagName;
    if (t === 'SELECT' || t === 'TEXTAREA') return true;
    if (U.isCombo(el)) return true;
    if (t !== 'INPUT') return false;
    return !SKIP_INPUT_TYPES.has(U.type(el));
  };
  U.isChoice = (el) => el.tagName === 'INPUT' && (U.type(el) === 'radio' || U.type(el) === 'checkbox');
  U.isRadio = (el) => el.tagName === 'INPUT' && U.type(el) === 'radio';
  U.isCheckbox = (el) => el.tagName === 'INPUT' && U.type(el) === 'checkbox';
  U.isTextLike = (el) => el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !U.isChoice(el));

  U.containsControl = (n) =>
    !!(n && n.nodeType === 1 && (U.isControl(n) || n.querySelector(U.FIELD_SEL)));

  U.isButtonish = (n) =>
    !!(n && n.nodeType === 1 &&
      (n.tagName === 'BUTTON' || n.tagName === 'A' || n.getAttribute('role') === 'button' ||
        (n.tagName === 'INPUT' && /^(button|submit|image|reset)$/.test(U.type(n)))));

  function rendered(n) {
    if (!n || !n.isConnected) return false;
    if (n.getClientRects().length === 0) return false;
    return n.ownerDocument.defaultView.getComputedStyle(n).visibility !== 'hidden';
  }

  /** 화면에 보이는지. 커스텀 라디오/체크박스(실제 input은 숨김)는 연결된 label이 보이면 보이는 것으로 본다. */
  U.isVisible = (el) => {
    if (rendered(el)) return true;
    if (U.isChoice(el)) {
      const lb = U.ownLabelEl(el);
      return !!(lb && rendered(lb));
    }
    return false;
  };

  // ───────────────────────── 라벨 탐색 ─────────────────────────
  U.ownLabelEl = (el) => {
    if (el.id) {
      const l = el.ownerDocument.querySelector(`label[for="${U.cssEscape(el.id)}"]`);
      if (l) return l;
    }
    return el.closest('label');
  };

  /** 라디오/체크박스 옵션 자체의 글자 (예: "남", "해당") */
  U.optionText = (el) => {
    const lb = U.ownLabelEl(el);
    if (lb) {
      const t = U.textOf(lb);
      if (t) return t;
    }
    let t = '';
    // 글자 없는 label이 칸만 감싼 경우(<label class="checkbox"><input></label> 동의 문구) → label 뒤 글자
    const start = lb && lb.contains(el) && !U.textOf(lb) ? lb : el;
    for (let n = start.nextSibling, steps = 0; n && steps < 3; n = n.nextSibling, steps++) {
      if (n.nodeType === 3) t += n.textContent;
      else if (n.nodeType === 1) {
        if (U.containsControl(n)) break;
        if (INLINE_LABEL_TAGS.test(n.tagName)) t += U.textOf(n);
        else break;
      }
      if (U.clean(t)) break;
    }
    return U.clean(t) || el.value || '';
  };

  /** 컨트롤 바로 앞의 짧은 인라인 글자 (예: "한글 [  ] 영문 [  ]" 의 "영문") */
  U.inlineBefore = (el) => {
    let txt = '';
    for (let n = el.previousSibling, steps = 0; n && steps < 4; n = n.previousSibling, steps++) {
      if (n.nodeType === 3) { txt = n.textContent + txt; continue; }
      if (n.nodeType !== 1) continue;
      if (U.containsControl(n) || U.isButtonish(n) || n.tagName === 'BR') break;
      if (INLINE_LABEL_TAGS.test(n.tagName)) txt = U.textOf(n) + ' ' + txt;
      else break;
    }
    txt = U.clean(txt);
    if (txt.length > 20) txt = txt.slice(-20);
    return /[가-힣a-z]/i.test(txt) ? txt : '';
  };

  /** 컨트롤 바로 뒤의 짧은 글자 (예: "[  ] 년") — 날짜 분리칸 역할 추정용 */
  U.inlineAfter = (el) => {
    let txt = '';
    for (let n = el.nextSibling, steps = 0; n && steps < 2; n = n.nextSibling, steps++) {
      if (n.nodeType === 3) { txt += n.textContent; continue; }
      if (n.nodeType !== 1 || U.containsControl(n)) break;
      if (INLINE_LABEL_TAGS.test(n.tagName)) txt += U.textOf(n);
      else break;
    }
    return U.clean(txt).slice(0, 6);
  };

  const LABEL_CELL_CLASS = /(^|[\s_-])(th|tit|title|label|lbl|head)/i;

  /**
   * "행 라벨" — 표의 TH, dl의 DT, 또는 앞쪽 형제/조상의 짧은 글자.
   * 같은 행 라벨을 공유하는 컨트롤들(예: 휴대폰 010 / 1234 / 5678)은 하나의 항목으로 묶인다.
   */
  U.primaryLabel = (el) => U.labelList(el)[0] || { el: null, text: '' };

  /** 행 라벨 후보 목록 (가까운 것부터) */
  U.labelList = (el) => {
    // 1) 표: 같은 행에서 앞쪽 TH
    const cell = el.closest('td,th');
    if (cell && cell.parentElement && cell.parentElement.tagName === 'TR') {
      for (let p = cell.previousElementSibling; p; p = p.previousElementSibling) {
        if ((p.tagName === 'TH' || LABEL_CELL_CLASS.test(p.className || '')) && !U.containsControl(p)) {
          const t = U.textOf(p);
          if (t) return [{ el: p, text: t }];
        }
      }
    }
    // 2) dl > dt/dd
    const dd = el.closest('dd');
    if (dd) {
      for (let p = dd.previousElementSibling; p; p = p.previousElementSibling) {
        if (p.tagName === 'DT') {
          const t = U.textOf(p);
          if (t) return [{ el: p, text: t }];
          break;
        }
      }
    }
    // 3) 앞쪽 형제 → 조상으로 올라가며 짧은 라벨 글자 찾기
    return U.labelCandidates(el);
  };

  /**
   * 앞쪽 형제/조상에서 찾은 라벨 후보들 (가까운 것부터, 최대 3개).
   * 라벨과 칸 사이에 설명 문구가 끼어 있는 경우(예: "생월일" / "본인 확인용으로만 활용" / [월][일])
   * 설명 문구만 보고 실패하지 않도록 같은 높이의 후보를 더 모은다.
   */
  U.labelCandidates = (el) => {
    const out = [];
    const own = U.ownLabelEl(el);
    let node = el;
    for (let depth = 0; depth < 6 && node && node.parentElement; depth++) {
      let hops = 0;
      for (let s = node.previousElementSibling; s && hops < 8; s = s.previousElementSibling, hops++) {
        if (U.isControl(s) || U.isButtonish(s) || s.tagName === 'BR') continue; // 같은 항목의 다른 칸
        if (s === own || (s.tagName === 'LABEL' && el.id && s.htmlFor === el.id)) continue; // 칸 자체의 라벨(MUI "월")은 보조 라벨
        if (U.containsControl(s)) break; // 다른 항목 컨테이너 → 한 단계 위로
        const t = U.textOf(s);
        if (t && t.length <= 40 && /[가-힣a-z]/i.test(t)) out.push({ el: s, text: t });
        if (out.length >= 3) return out;
      }
      if (out.length) return out; // 후보를 찾은 높이까지만
      node = node.parentElement;
      if (!node || /^(FORM|TABLE|TBODY|FIELDSET|BODY|TR|UL|OL|DL)$/.test(node.tagName)) break;
    }
    return out;
  };

  /** "보조 라벨" — aria-label, label[for], 감싸는 label, 인라인 글자 */
  U.subLabel = (el) => {
    const doc = el.ownerDocument;
    const al = el.getAttribute('aria-label');
    if (al) return { el, text: U.clean(al) };
    const lb = el.getAttribute('aria-labelledby');
    if (lb) {
      const els = lb.split(/\s+/).map((id) => doc.getElementById(id)).filter(Boolean);
      const t = els.map(U.textOf).join(' ');
      if (t) return { el: els[0], text: U.clean(t) };
    }
    if (U.isCheckbox(el)) {
      return { el: U.ownLabelEl(el), text: U.optionText(el) };
    }
    if (!U.isRadio(el)) {
      const own = U.ownLabelEl(el);
      if (own) {
        const t = U.textOf(own);
        if (t) return { el: own, text: t };
      }
      const inl = U.inlineBefore(el);
      if (inl) return { el: null, text: inl };
    }
    return { el: null, text: '' };
  };

  /** 자소서 문항 텍스트 (긴 글 허용) */
  U.questionText = (el) => {
    const doc = el.ownerDocument;
    if (el.id) {
      const l = doc.querySelector(`label[for="${U.cssEscape(el.id)}"]`);
      if (l && U.textOf(l).length > 3) return U.textOf(l).slice(0, 600);
    }
    const cell = el.closest('td,th');
    if (cell && cell.parentElement && cell.parentElement.tagName === 'TR') {
      for (let p = cell.previousElementSibling; p; p = p.previousElementSibling) {
        if (!U.containsControl(p) && U.textOf(p)) return U.textOf(p).slice(0, 600);
      }
      const prevRow = cell.parentElement.previousElementSibling;
      if (prevRow && !U.containsControl(prevRow) && U.textOf(prevRow)) return U.textOf(prevRow).slice(0, 600);
    }
    const blocks = U.questionBlocks(el);
    if (blocks.length) {
      // 문항(…하시오/주십시오/?) + 부가 설명. 글자수 안내 줄은 뺀다.
      const isMeta = (t) => /^글자\s*수|^\d[\d,]*\s*\/\s*\d/.test(t);
      const body = blocks.filter((t) => !isMeta(t));
      const qi = body.findIndex((t) => /시오|십시오|하세요|기술|서술|작성|\?/.test(t));
      const ordered = qi > 0 ? [body[qi], ...body.filter((_, i) => i !== qi)] : body;
      if (ordered.length) return U.clean(ordered.join(' ')).slice(0, 600);
    }
    return U.clean(el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('title') || '');
  };

  /** textarea 위쪽의 글 덩어리들 (문서 순서). 같은 높이에서 최대 3개 */
  U.questionBlocks = (el) => {
    let node = el;
    for (let depth = 0; depth < 5 && node && node.parentElement; depth++) {
      const found = [];
      for (let s = node.previousElementSibling, hops = 0; s && hops < 4; s = s.previousElementSibling, hops++) {
        if (U.containsControl(s)) break;
        if (U.isButtonish(s)) continue; // '작성안내보기' 같은 링크·버튼 글자는 문항이 아님
        const t = U.textOf(s);
        if (t && t.length >= 2) found.unshift(t.slice(0, 400));
        if (found.length >= 3) break;
      }
      if (found.length) return found;
      node = node.parentElement;
    }
    return [];
  };

  // ───────────────────────── 섹션(소제목) ─────────────────────────
  const HEADING_SEL = [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'legend', '[role="heading"]',
    '[class*="tit" i]', '[class*="heading" i]', '[class*="subject" i]',
  ].join(',');

  const NOT_HEADING_TAG = /^(th|td|label|dt|dd|option|button|a|input|select|textarea|table|tr|tbody|thead|script|style|svg|path|noscript|br|img)$/i;

  /**
   * 문서 순서대로 소제목 후보 수집.
   *  - 태그/클래스: h1~h6, legend, [class*=tit] …
   *  - 글자 크기: SPA(MUI 등)처럼 제목 태그가 없는 사이트 — 본문보다 확실히 큰 글자
   */
  U.collectHeadings = (doc, sectionKeyFn) => {
    const out = [];
    if (!doc.body) return out;
    const W = doc.defaultView;
    const base = parseFloat(W.getComputedStyle(doc.body).fontSize) || 16;
    for (const h of doc.body.getElementsByTagName('*')) {
      if (NOT_HEADING_TAG.test(h.tagName)) continue;
      if (!h.matches(HEADING_SEL)) {
        let own = '';
        for (const c of h.childNodes) if (c.nodeType === 3) own += c.textContent;
        own = own.trim();
        if (!own || own.length > 40) continue;
        const cs = W.getComputedStyle(h);
        const fs = parseFloat(cs.fontSize);
        const fw = parseInt(cs.fontWeight, 10) || 400;
        if (!(fs >= 17 && ((fs >= base * 1.15 && fw >= 600) || fs >= base * 1.4))) continue;
      }
      if (h.closest('th,label,dt,button,a,option,header,nav,footer,[role="dialog"]')) continue;
      if (!h.getClientRects().length) continue; // 숨겨진 단계(display:none)의 소제목은 제외
      if (U.containsControl(h)) continue;
      const text = U.textOf(h);
      if (text.length < 2 || text.length > 40) continue;
      out.push({ el: h, text, key: sectionKeyFn(text) });
    }
    return out;
  };

  /**
   * el이 속한 섹션 — fieldset legend / table caption·summary / 직전 소제목 순.
   *  { text, key }           : 섹션 키가 있는 가장 가까운 소제목
   *  { near, nearText, nearKey } : 바로 위 소제목(영역). 반복 블록 번호는 이 영역 단위로 센다.
   */
  U.sectionOf = (el, heads, sectionKeyFn, opts) => {
    const fs = el.closest('fieldset');
    if (fs) {
      const lg = fs.querySelector(':scope > legend');
      if (lg) {
        const t = U.textOf(lg);
        const k = sectionKeyFn(t);
        if (k) return { text: t, key: k, near: fs, nearText: t, nearKey: k };
      }
    }
    const tb = el.tagName === 'TABLE' ? el : el.closest('table');
    // 숨은 caption이 화면 제목과 다르게 복사돼 있는 사이트(잡앤랩 '경험 사항' 표 caption = '교육사항')는 어댑터가 끔
    if (tb && !(opts && opts.ignoreCaption)) {
      const t = U.clean((tb.caption && U.textOf(tb.caption)) || tb.getAttribute('summary') || tb.getAttribute('aria-label') || '');
      const k = t && sectionKeyFn(t);
      if (k) return { text: t, key: k, near: tb, nearText: t, nearKey: k };
    }
    // 문서 순서상 el 직전의 소제목 (이진 탐색)
    let lo = 0, hi = heads.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (heads[mid].el.compareDocumentPosition(el) & FOLLOWING) { idx = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    if (idx < 0) return { text: '', key: null, near: null, nearText: '', nearKey: null };
    const near = heads[idx];
    const base = { near: near.el, nearText: near.text, nearKey: near.key };
    for (let i = idx, n = 0; i >= 0 && n < 4; i--, n++) {
      // 같은 급의 제목(h3 '기타사항' 앞의 h3 '자격증 사항')은 다른 섹션 → 그 키를 빌려 오지 않음
      if (i !== idx && /^H[1-6]$/.test(near.el.tagName) && heads[i].el.tagName === near.el.tagName) break;
      if (heads[i].key) return Object.assign({ text: heads[i].text, key: heads[i].key }, base);
    }
    return Object.assign({ text: near.text, key: null }, base);
  };

  // ───────────────────────── 값 설정 ─────────────────────────
  function fire(el, type, Ctor) {
    const W = el.ownerDocument.defaultView;
    const C = (Ctor && W[Ctor]) || W.Event;
    el.dispatchEvent(new C(type, { bubbles: type !== 'blur' }));
  }

  /** 입력만 (change/blur 없이) — 자동완성 목록을 띄울 때 */
  U.typeText = (el, v) => {
    if (el.focus) el.focus();
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    if (desc && desc.set) desc.set.call(el, v);
    else el.value = v;
    fire(el, 'input', 'InputEvent');
    fire(el, 'keyup', 'KeyboardEvent');
  };

  /** React/Vue 등에서도 인식되도록 네이티브 setter로 값을 넣고 이벤트를 발생 */
  U.setText = (el, v) => {
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    if (desc && desc.set) desc.set.call(el, v);
    else el.value = v;
    fire(el, 'input');
    fire(el, 'change');
    fire(el, 'keyup', 'KeyboardEvent'); // 구형 사이트의 글자수 카운터/검증은 keyup에 걸려 있는 경우가 많음
    fire(el, 'blur', 'FocusEvent');
    fire(el, 'focusout', 'FocusEvent');
  };

  U.setSelectIndex = (sel, index) => {
    sel.selectedIndex = index;
    fire(sel, 'input');
    fire(sel, 'change');
    fire(sel, 'blur', 'FocusEvent');
  };

  U.setChecked = (el, checked) => {
    if (el.checked === checked) return;
    el.click(); // click은 checked 토글 + click/input/change 이벤트를 모두 발생시킴
    if (el.checked !== checked) { // 사이트가 click을 막은 경우 직접 설정
      el.checked = checked;
      fire(el, 'change');
    }
  };

  // ───────────────────────── 하이라이트 ─────────────────────────
  const MARK_STYLE = {
    filled: '2px solid #16a34a',
    matched: '2px dashed #16a34a',
    attention: '2px dashed #f59e0b',
    essay: '2px dashed #3b82f6',
  };

  U.mark = (el, kind) => {
    let target = U.isChoice(el) && !rendered(el) ? U.ownLabelEl(el) || el : el;
    // 투명하게 덮인 셀렉트(잡앤랩 .selectbox 등)는 테두리가 안 보임 → 보이는 감싼 상자에 표시
    if (target === el && el.tagName === 'SELECT' && el.parentElement) {
      const op = parseFloat(el.ownerDocument.defaultView.getComputedStyle(el).opacity);
      if (op < 0.05) target = el.parentElement;
    }
    if (!target.hasAttribute('data-aa-mark')) {
      target.setAttribute('data-aa-prev-outline', target.style.getPropertyValue('outline') || '');
      target.setAttribute('data-aa-prev-offset', target.style.getPropertyValue('outline-offset') || '');
    }
    target.setAttribute('data-aa-mark', kind);
    target.style.setProperty('outline', MARK_STYLE[kind] || MARK_STYLE.attention, 'important');
    target.style.setProperty('outline-offset', '1px', 'important');
  };

  U.clearMarks = (doc) => {
    for (const n of doc.querySelectorAll('[data-aa-mark]')) {
      const po = n.getAttribute('data-aa-prev-outline');
      const pf = n.getAttribute('data-aa-prev-offset');
      if (po) n.style.setProperty('outline', po); else n.style.removeProperty('outline');
      if (pf) n.style.setProperty('outline-offset', pf); else n.style.removeProperty('outline-offset');
      n.removeAttribute('data-aa-mark');
      n.removeAttribute('data-aa-prev-outline');
      n.removeAttribute('data-aa-prev-offset');
    }
  };

  AA.util = U;
})(typeof window !== 'undefined' ? window : globalThis);
