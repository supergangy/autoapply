/**
 * 인크루트 지원서 (recruit.incruit.com/<기관>/resumeinfoapply/<공고>, 기관마다 같은 틀) — 부산관광공사 등.
 * 2026-12-01 부산관광공사 2611250004 지원서(로그인 후, 저장 안 함)에서 확인. 칸 name이 고정(DGnnn_…)이라 이름으로 항목을 정함.
 *
 * - 자격사항(DG006): 블록 .dv_RsmDG006, 자격증명 input[name=DG006_License_Cd]는 readonly →
 *   칸을 누르면(#certificateId에 칸 id 기록) #certificate 대화상자 → #inputcertificate 입력 + #searchcertificate →
 *   #certificatelist li[onclick=inputCertificate(id, 이름)] 클릭. 목록에 없으면 li.empty "[이름]을 자격증명으로 선택"
 *   발급기관 DG006_Publish_Place, 취득일자 DG006_Obtain_Dt (readonly 달력, YYYY-MM-DD), 블록 추가 .dv_DG006AddBt
 * - 어학사항(DG005): 언어 select DG005_Exam_Lang_Cd(영어·일어…) → 바꾸면 시험 select DG005_FrgnExam_Cd를 새로 그림(AJAX) →
 *   시험을 고르면 결과 칸(.dv_ObtainRst)을 새로 그림: 점수 input DG005_Obtain_Rst_Point 또는 등급 select DG005_Obtain_Rst_Grd(OPIc 등)
 *   등록번호 DG005_Reg_No, 취득일자 DG005_Obtain_Dt. 블록 추가 .dv_DG005AddBt_2
 * - 경험 혹은 경력사항(DG018): 구분(경험/경력) select + 소속조직·역할·활동기간·활동내용 — 프로필 경력·경험을 차례로 (fillTownAct)
 *   → 칸이 차례로 새로 그려져서 일반 채우기(한 번 분석 후 채움) 대신 customFill에서 순서대로 채움
 */
(function (g) {
  'use strict';
  const AA = g.AutoApply;
  const U = AA.util;

  const LANG_OF_TEST = [
    [/toeic|toefl|teps|g-?telp|opic|ielts|tosel|flex.*영|영어/i, '영어'],
    [/jlpt|jpt|일본|일어/i, '일어'],
    [/hsk|tocfl|bct|중국|중어/i, '중어'],
    [/delf|dalf|tcf|불어|프랑스/i, '불어'],
    [/testdaf|goethe|독어|독일/i, '독어'],
    [/dele|스페인/i, '스페인어'],
    [/torfl|러시아/i, '러시아어'],
  ];
  const langOf = (item) => {
    if (U.clean(item.language)) return U.clean(item.language);
    const hit = LANG_OF_TEST.find(([re]) => re.test(`${item.test || ''}`));
    return hit ? hit[1] : '';
  };

  // ───────────────────────── 자격증명 검색 대화상자 ─────────────────────────
  const isCertName = (el) => el.tagName === 'INPUT' && el.name === 'DG006_License_Cd';

  async function pickCert(el, value, ctx, H) {
    const doc = el.ownerDocument;
    const q = String(value).trim();
    if (!q) return H.fail('novalue');
    const wants = [q, ...(ctx.alts || [])].map(H.looseNorm).filter(Boolean);
    if (el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    el.click(); // 사이트가 #certificateId에 이 칸 id를 적고 대화상자를 엶
    const box = doc.getElementById('inputcertificate');
    const list = doc.getElementById('certificatelist');
    if (!box || !list) return H.fail('unsupported', '자격증 검색 창을 못 찾음');
    const tries = [...new Set([q, q.replace(/\s+/g, ''), q.replace(/\s*\d+\s*급$/, '')])].filter(Boolean);
    let chosen = null;
    let seen = [];
    for (const t of tries) {
      list.innerHTML = '';
      U.setText(box, t);
      const btn = doc.querySelector('#certificate #searchcertificate') || doc.getElementById('searchcertificate');
      if (btn) btn.click();
      const lis = await H.waitFor(() => { const l = Array.from(list.querySelectorAll('li[onclick]')); return l.length ? l : null; }, 4000, 100);
      if (!lis) continue;
      const real = lis.filter((li) => !li.classList.contains('empty'));
      seen = real.map((li) => U.clean(li.textContent));
      chosen = real.find((li) => wants.includes(H.looseNorm(li.textContent)));
      if (chosen) break;
    }
    let note = '';
    if (!chosen) {
      // 목록에 같은 이름이 없음 → 사이트의 "[이름]을 자격증명으로 선택"으로 원래 이름 그대로
      list.innerHTML = '';
      U.setText(box, q);
      const btn = doc.querySelector('#certificate #searchcertificate') || doc.getElementById('searchcertificate');
      if (btn) btn.click();
      chosen = await H.waitFor(() => list.querySelector('li.empty[onclick]'), 4000, 100);
      note = `검색 목록에 '${q}' 없음 — 입력한 이름 그대로 선택${seen.length ? ` (목록: ${seen.slice(0, 3).join(', ')})` : ''}, 확인 필요`;
    }
    if (!chosen) {
      const close = doc.getElementById('btncertificate');
      if (close) close.click();
      return H.fail('nomatch', `자격증 검색이 안 됨 — 직접 검색해 선택`);
    }
    chosen.click(); // inputCertificate(칸 id, 이름) → 칸에 이름, 대화상자 닫힘
    const got = await H.waitFor(() => (el.value ? el.value : null), 2000, 50);
    if (!got) {
      const close = doc.getElementById('btncertificate');
      if (close) close.click();
      return H.fail('error', '자격증을 골랐지만 칸에 들어가지 않음 — 직접 검색해 선택');
    }
    ctx.mark(el);
    return H.ok(got, note);
  }

  // ───────────────────────── 칸 이름 → 프로필 ─────────────────────────
  const CERT_COLS = { DG006_License_Cd: ['name', 'text'], DG006_Publish_Place: ['issuer', 'text'], DG006_Obtain_Dt: ['date', 'date'], DG006_Reg_No: ['number', 'text'] };
  function mapControl(el) {
    const c = CERT_COLS[el.name];
    if (!c) return null;
    const same = Array.from(el.ownerDocument.querySelectorAll(`[name="${el.name}"]`)).filter((x) => x.type !== 'hidden');
    return { list: 'certificates', col: c[0], kind: c[1], index: Math.max(0, same.indexOf(el)), fixedIndex: true };
  }

  // ───────────────────────── 어학 (차례로 새로 그려지는 칸) ─────────────────────────
  // OPIc·TOEIC Speaking 등급 줄임말 → 사이트 표기
  const GRADE_LONG = { AL: 'Advanced Low', IH: 'Intermediate HIGH', IM3: 'Intermediate MID-3', IM2: 'Intermediate MID-2', IM1: 'Intermediate MID-1', IM: 'Intermediate MID', IL: 'Intermediate LOW', NH: 'Novice High', NM: 'Novice Mid', NL: 'Novice Low' };
  function chooseOption(sel, wanted, H) {
    const raw = U.clean(wanted);
    const w = H.looseNorm(GRADE_LONG[raw.toUpperCase()] || raw);
    if (!w) return null;
    const opts = Array.from(sel.options).filter((o) => o.value && !/^-+$/.test(o.text.trim()));
    const hit = opts.find((o) => H.looseNorm(o.text) === w) || opts.find((o) => H.looseNorm(o.text).startsWith(w) && opts.filter((x) => H.looseNorm(x.text).startsWith(w)).length === 1);
    if (!hit) return null;
    sel.value = hit.value;
    sel.dispatchEvent(new (sel.ownerDocument.defaultView.Event)('change', { bubbles: true }));
    return hit.text.trim();
  }

  async function fillLanguages(doc, profile, H) {
    const out = [];
    const items = (profile.languages || []).filter((it) => U.clean(it.test) || U.clean(it.language));
    const langSels = () => Array.from(doc.querySelectorAll('select[name="DG005_Exam_Lang_Cd"]'));
    if (!langSels().length) return out;
    const section = '어학사항';
    // 블록이 모자라면 '추가'
    for (let guard = 0; langSels().length < items.length && guard < 10; guard++) {
      const btns = Array.from(doc.querySelectorAll('.dv_DG005AddBt_2')).filter((b) => U.isVisible(b));
      const add = btns[btns.length - 1];
      if (!add) break;
      const before = langSels().length;
      add.click();
      if (!(await H.waitFor(() => (langSels().length > before ? true : null), 2500, 100))) break;
    }
    const blocks = langSels();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const langSel = blocks[i];
      const label = `어학 ${i + 1}`;
      if (!langSel) { out.push({ label, section, target: '어학사항', status: 'rowsShort', note: '어학 블록이 모자라 못 넣음' }); continue; }
      const root = langSel.closest('table') || langSel.closest('.foreignLang') || langSel.parentElement;
      const q = (sel) => root.querySelector(sel);
      const examSel = () => q('select[name="DG005_FrgnExam_Cd"]');
      const entry = (lbl, target, controls, extra) => Object.assign({ label: `${label} · ${lbl}`, section, target: `어학 · ${target}`, controls, repeat: true, note: '' }, extra);

      // 1) 언어
      const lang = langOf(it);
      const curLang = langSel.value ? U.clean(langSel.options[langSel.selectedIndex].text) : '';
      let langChanged = false;
      if (curLang && !H.overwrite) out.push(entry('언어', '언어', [langSel], { status: 'kept', note: '이미 골라져 있어 유지', after: curLang }));
      else if (!lang) out.push(entry('언어', '언어', [langSel], { status: 'novalue', note: '프로필에 언어·시험명 없음' }));
      else {
        const before = examSel();
        const got = chooseOption(langSel, lang, H);
        if (!got) out.push(entry('언어', '언어', [langSel], { status: 'nomatch', note: `'${lang}' 선택지 없음` }));
        else {
          langChanged = true;
          H.mark(langSel);
          out.push(entry('언어', '언어', [langSel], { status: 'filled', value: got, after: got, note: U.clean(it.language) ? '' : `시험명(${it.test})으로 언어를 정함` }));
          // 시험 목록이 새로 그려질 때까지
          await H.waitFor(() => { const s = examSel(); return s && (s !== before || s.options.length > 3) ? true : null; }, 4000, 100);
          await H.sleep(150);
        }
      }

      // 2) 시험명
      const ex = examSel();
      const curExam = ex && ex.value ? U.clean(ex.options[ex.selectedIndex].text) : '';
      let examChanged = false;
      if (!ex) out.push(entry('시험명', '시험명', [], { status: 'unsupported', note: '시험 선택 칸을 못 찾음' }));
      else if (curExam && !langChanged && !H.overwrite) out.push(entry('시험명', '시험명', [ex], { status: 'kept', note: '이미 골라져 있어 유지', after: curExam }));
      else if (!U.clean(it.test)) out.push(entry('시험명', '시험명', [ex], { status: 'novalue', note: '프로필에 시험명 없음' }));
      else {
        const rstBefore = q('.dv_ObtainRst') && q('.dv_ObtainRst').innerHTML;
        const got = chooseOption(ex, it.test, H);
        if (!got) out.push(entry('시험명', '시험명', [ex], { status: 'nomatch', note: `'${it.test}' 선택지 없음 (${Array.from(ex.options).slice(1, 6).map((o) => o.text.trim()).join(', ')}…) — 직접 선택` }));
        else {
          examChanged = true;
          H.mark(ex);
          out.push(entry('시험명', '시험명', [ex], { status: 'filled', value: got, after: got }));
          await H.waitFor(() => (q('.dv_ObtainRst') && q('.dv_ObtainRst').innerHTML !== rstBefore ? true : null), 2500, 100);
          await H.sleep(150);
        }
      }

      // 3) 결과: 점수 칸 또는 등급 선택 (시험에 따라 사이트가 바꿔 그림)
      const grd = q('select[name="DG005_Obtain_Rst_Grd"]');
      const pt = Array.from(root.querySelectorAll('input[name="DG005_Obtain_Rst_Point"]')).find((x) => x.type !== 'hidden');
      if (grd) {
        const cur = grd.value ? U.clean(grd.options[grd.selectedIndex].text) : '';
        if (cur && !examChanged && !H.overwrite) out.push(entry('등급', '등급', [grd], { status: 'kept', note: '이미 골라져 있어 유지', after: cur }));
        else if (!U.clean(it.grade || it.score)) out.push(entry('등급', '등급', [grd], { status: 'novalue', note: '프로필에 등급 없음' }));
        else {
          const got = chooseOption(grd, it.grade || it.score, H);
          if (got) { H.mark(grd); out.push(entry('등급', '등급', [grd], { status: 'filled', value: got, after: got })); }
          else out.push(entry('등급', '등급', [grd], { status: 'nomatch', note: `'${it.grade || it.score}' 선택지 없음 — 직접 선택` }));
        }
      } else if (pt) {
        out.push(textEntry(entry('점수', '점수', [pt]), pt, it.score || it.grade, H, examChanged));
      }

      // 4) 등록번호 · 취득일자
      const reg = q('input[name="DG005_Reg_No"]');
      if (reg && reg.type !== 'hidden') out.push(textEntry(entry('등록번호', '등록번호', [reg]), reg, it.number || it.examNumber, H, false));
      const dt = q('input[name="DG005_Obtain_Dt"]');
      if (dt) {
        const p = H.parseDate(it.date);
        out.push(textEntry(entry('취득일자', '취득일자', [dt]), dt, p && p.y && p.m ? [p.y, p.m, p.d || '01'].join('-') : '', H, false));
      }
    }
    return out;
  }

  // ───────────────────────── 경험 혹은 경력사항 (DG018) ─────────────────────────
  // 블록 .dv_RsmDG018: 구분 select DG018_Town_Act_Ty_Cd(경험/경력) · 소속조직 DG018_Town_Nm · 역할 DG018_Rspn_Office ·
  // 활동기간 DG018_Term_Start ~ DG018_Term_End (readonly 달력) · 활동내용 DG018_Act_Cont. 추가 .dv_DG018AddBt
  // 프로필 경력 → '경력'(소속조직 = 근무부서, 없으면 회사명 / 역할 = 직위 / 활동내용 = 담당업무), 경험 → '경험'(기관·역할·내용)
  async function fillTownAct(doc, profile, H) {
    const out = [];
    const sels = () => Array.from(doc.querySelectorAll('select[name="DG018_Town_Act_Ty_Cd"]'));
    if (!sels().length) return out;
    const iso = (v) => { const p = H.parseDate(v); return p && p.y && p.m ? [p.y, p.m, p.d || '01'].join('-') : ''; };
    const items = [
      ...(profile.careers || []).filter((c) => U.clean(c.company) || U.clean(c.dept)).map((c) => ({
        kind: '경력', title: c.company || c.dept, org: U.clean(c.dept) || U.clean(c.company), role: c.position, start: c.startDate, end: c.endDate, content: c.duty,
        orgNote: U.clean(c.dept) ? '' : '근무부서가 없어 회사명으로',
      })),
      ...(profile.experiences || []).filter((x) => U.clean(x.org) || U.clean(x.content)).map((x) => ({
        kind: '경험', title: x.org || x.type, org: x.org, role: x.role, start: x.startDate, end: x.endDate, content: x.content, orgNote: '',
      })),
    ];
    if (!items.length) return out;
    const section = '경험 혹은 경력사항';
    for (let guard = 0; sels().length < items.length && guard < 10; guard++) {
      const btns = Array.from(doc.querySelectorAll('.dv_DG018AddBt')).filter((b) => U.isVisible(b));
      const add = btns[btns.length - 1];
      if (!add) break;
      const before = sels().length;
      add.click();
      if (!(await H.waitFor(() => (sels().length > before ? true : null), 2500, 100))) break;
    }
    const blocks = sels();
    items.forEach((it, i) => {
      const sel = blocks[i];
      const label = `${it.kind} ${i + 1}${it.title ? ` (${U.clean(it.title).slice(0, 16)})` : ''}`;
      if (!sel) { out.push({ label, section, target: '경험·경력', status: 'rowsShort', repeat: true, note: '블록이 모자라 못 넣음' }); return; }
      const root = sel.closest('.dv_RsmDG018') || sel.closest('table') || sel.parentElement;
      const q = (n) => root.querySelector(`[name="${n}"]`);
      const entry = (lbl, target, controls, extra) => Object.assign({ label: `${label} · ${lbl}`, section, target: `경험·경력 · ${target}`, controls, repeat: true, note: '' }, extra);
      // 구분
      const cur = sel.value ? U.clean(sel.options[sel.selectedIndex].text) : '';
      if (cur && !H.overwrite) out.push(entry('구분', '구분', [sel], { status: 'kept', note: '이미 골라져 있어 유지', after: cur }));
      else {
        const got = chooseOption(sel, it.kind, H);
        if (got) { H.mark(sel); out.push(entry('구분', '구분', [sel], { status: 'filled', value: got, after: got })); }
        else out.push(entry('구분', '구분', [sel], { status: 'nomatch', note: `'${it.kind}' 선택지 없음` }));
      }
      const org = q('DG018_Town_Nm');
      if (org) { const e = textEntry(entry('소속조직', '소속조직', [org]), org, it.org, H, false); if (e.status === 'filled' && it.orgNote) e.note = it.orgNote; out.push(e); }
      const role = q('DG018_Rspn_Office');
      if (role) out.push(textEntry(entry(it.kind === '경력' ? '역할(직위)' : '역할', '역할', [role]), role, it.role, H, false));
      const st = q('DG018_Term_Start');
      if (st) out.push(textEntry(entry('시작일', '활동기간', [st]), st, iso(it.start), H, false));
      const en = q('DG018_Term_End');
      if (en) out.push(textEntry(entry('종료일', '활동기간', [en]), en, iso(it.end), H, false));
      const ct = q('DG018_Act_Cont');
      if (ct) out.push(textEntry(entry(it.kind === '경력' ? '활동내용(담당업무)' : '활동내용', '활동내용', [ct]), ct, it.content, H, false));
    });
    return out;
  }

  function textEntry(e, el, value, H, force) {
    const v = U.clean(value);
    e.before = el.value;
    if (el.value && !force && !H.overwrite) Object.assign(e, { status: 'kept', note: '이미 입력돼 있어 유지' });
    else if (!v) Object.assign(e, { status: 'novalue', note: '프로필에 값 없음' });
    else { U.setText(el, v); H.mark(el); Object.assign(e, { status: 'filled', value: v }); }
    e.after = el.value;
    return e;
  }

  AA.registerAdapter({
    id: 'incruit',
    name: '인크루트',
    host: /(^|\.)incruit\.com$/i,
    picker: isCertName,
    pick: (el, value, ctx, H) => pickCert(el, value, ctx, H),
    mapControl,
    // 칸 옆 라벨(span.inline-text-tit '발급기관')·바깥 제목 상자는 소제목이 아님 → '자격사항' 하나로 묶여야 '추가' 버튼이 그 섹션 것이 됨
    ignoreHeading: (el) => el.classList.contains('inline-text-tit') || el.classList.contains('my-profile-cont-title'),
    // 어학 칸은 customFill이 차례로 채움 (언어 → 시험 목록 → 점수/등급 칸이 새로 그려짐)
    // 경험·경력(DG018)도 경력/경험 두 목록을 한 블록 줄에 이어 넣어야 해서 customFill에서
    ignoreControl: (el) => /^DG005_|^DG018_/.test(el.name || ''),
    customLists: ['languages', 'careers', 'experiences'],
    customFill: async (doc, profile, H) => [...(await fillLanguages(doc, profile, H)), ...(await fillTownAct(doc, profile, H))],
  });
})(typeof window !== 'undefined' ? window : globalThis);
