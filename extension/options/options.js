/* global chrome */
'use strict';

const AA = window.AutoApply;
const $ = (id) => document.getElementById(id);
const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

let profile = AA.emptyProfile();
let profileId = null; // 지금 편집 중인 프로필 (= 지원서에 쓰이는 프로필)
let lastSaved = ''; // 마지막으로 이 화면이 저장한 내용 (지원서 쪽 자동 저장과 구분)
let saveTimer = null;
let toastTimer = null;

function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1400);
}

// ───────────────────────── 저장/불러오기 ─────────────────────────
function normDate(v) {
  const s = String(v || '').trim();
  const m = s.match(/^(\d{4})\D*(\d{1,2})?\D*(\d{1,2})?/);
  if (!m) return s;
  return [m[1], (m[2] || '01').padStart(2, '0'), (m[3] || '01').padStart(2, '0')].join('-');
}

function normItem(sec, src) {
  const o = {};
  for (const f of sec.fields) {
    let v = src && src[f.key] != null ? String(src[f.key]) : '';
    if (f.type === 'date' && v) v = normDate(v);
    o[f.key] = v;
  }
  return o;
}

/** 외부 JSON을 스키마 모양으로 정리 (모르는 최상위 키는 보존) */
function normalizeProfile(p) {
  const out = Object.assign({}, p && typeof p === 'object' ? p : {});
  for (const sec of AA.schema) {
    const src = out[sec.key];
    out[sec.key] = sec.type === 'list'
      ? (Array.isArray(src) ? src.map((it) => normItem(sec, it)) : [])
      : normItem(sec, src || {});
  }
  return out;
}

async function load() {
  if (!hasChrome) return AA.emptyProfile();
  const a = await AA.store.active();
  profileId = a.id;
  const p = normalizeProfile(a.data || {});
  lastSaved = JSON.stringify(p);
  return p;
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}

async function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  lastSaved = JSON.stringify(profile);
  if (hasChrome) await AA.store.saveData(profile, profileId);
  renderToc();
  toast('저장됨');
}

// ───────────────────────── 렌더링 ─────────────────────────
function fieldControl(f, obj) {
  let input;
  if (f.type === 'select') {
    input = h('select', {}, f.options.map((o) => h('option', { value: o }, o || '선택')));
    if (obj[f.key] && !f.options.includes(obj[f.key])) input.append(h('option', { value: obj[f.key] }, obj[f.key]));
  } else if (f.type === 'textarea') {
    input = h('textarea', { rows: '3' });
  } else {
    input = h('input', { type: f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text' });
  }
  if (f.placeholder) input.placeholder = f.placeholder;
  input.value = obj[f.key] || '';
  const onChange = () => {
    obj[f.key] = input.value;
    scheduleSave();
  };
  input.addEventListener('input', onChange);
  input.addEventListener('change', onChange);
  return h('label', { class: `field${f.type === 'textarea' ? ' wide' : ''}` }, h('span', {}, f.label), input);
}

function renderList(sec, wrap) {
  const arr = profile[sec.key];
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    renderList(sec, wrap);
    saveNow();
  };
  wrap.replaceChildren(
    arr.length ? null : h('p', { class: 'empty' }, '항목이 없어요.'),
    ...arr.map((item, i) =>
      h('div', { class: 'item' },
        h('div', { class: 'item-head' },
          h('strong', {}, `${sec.itemLabel} ${i + 1}`),
          h('span', { class: 'item-tools' },
            h('button', { title: '위로', onclick: () => move(i, -1) }, '▲'),
            h('button', { title: '아래로', onclick: () => move(i, 1) }, '▼'),
            h('button', {
              onclick: () => {
                if (!confirm(`${sec.itemLabel} ${i + 1}을(를) 삭제할까요?`)) return;
                arr.splice(i, 1);
                renderList(sec, wrap);
                saveNow();
              },
            }, '삭제'))),
        h('div', { class: 'grid' }, sec.fields.map((f) => fieldControl(f, item))))),
    h('button', {
      class: 'add',
      onclick: () => {
        arr.push(normItem(sec, {}));
        renderList(sec, wrap);
        saveNow();
      },
    }, `+ ${sec.itemLabel} 추가`),
  );
}

function render() {
  const form = $('form');
  form.replaceChildren();
  for (const sec of AA.schema) {
    const card = h('section', { class: 'card', id: `sec-${sec.key}` }, h('h2', {}, sec.title));
    if (sec.type === 'list') {
      const wrap = h('div', {});
      renderList(sec, wrap);
      card.append(wrap);
    } else {
      profile[sec.key] = profile[sec.key] || {};
      card.append(h('div', { class: 'grid' }, sec.fields.map((f) => fieldControl(f, profile[sec.key]))));
    }
    form.append(card);
  }
  form.append(renderAnswers());
  renderToc();
}

// 답변 보관함: 사이트에서 직접 쓴 자기소개서(profile.essays)와 사전에 없는 칸의 답(profile.extra)
// 결과 패널의 '직접 입력한 값을 프로필에 저장'으로 쌓이고, 다른 사이트에서 기타 답은 자동, 자소서는 [넣기] 추천으로 쓰임
function renderAnswers() {
  profile.essays = profile.essays || [];
  profile.extra = profile.extra || {};
  const card = h('section', { class: 'card', id: 'sec-answers' }, h('h2', {}, '답변 보관함'),
    h('p', { class: 'note' }, '자기소개서는 다른 사이트에서 비슷한 문항이 나오면 결과 패널에 [넣기]로 추천돼요 (기관명·지원분야는 꼭 고쳐 쓰세요). 기타 답은 같은 이름의 칸에 자동으로 들어가요.'));
  const essays = h('div', {});
  const drawEssays = () => essays.replaceChildren(
    h('h3', {}, `자기소개서·경력기술서 (${profile.essays.length})`),
    profile.essays.length ? null : h('p', { class: 'empty' }, '아직 없어요.'),
    ...profile.essays.map((e, i) => {
      const ta = h('textarea', { rows: '6' });
      ta.value = e.answer || '';
      const cnt = h('span', { class: 'cnt' }, `${(e.answer || '').length}자`);
      ta.addEventListener('input', () => { e.answer = ta.value; cnt.textContent = `${ta.value.length}자`; scheduleSave(); });
      return h('div', { class: 'item' },
        h('div', { class: 'item-head' },
          h('strong', {}, e.question || '(문항 없음)'),
          h('span', { class: 'item-tools' },
            h('button', { onclick: () => { if (!confirm('이 답변을 지울까요?')) return; profile.essays.splice(i, 1); drawEssays(); saveNow(); } }, '삭제'))),
        h('p', { class: 'note' }, `${e.org || e.site || ''} · ${e.savedAt || ''}${e.limit ? ` · 제한 ${e.limit}자` : ''} · `, cnt),
        h('label', { class: 'field wide' }, ta));
    }));
  const extra = h('div', {});
  const drawExtra = () => {
    const keys = Object.keys(profile.extra);
    extra.replaceChildren(
      h('h3', {}, `기타 답 (${keys.length})`),
      keys.length ? null : h('p', { class: 'empty' }, '아직 없어요.'),
      ...keys.map((k) => {
        const x = profile.extra[k];
        const inp = h('input', { type: 'text' });
        inp.value = x.value || '';
        inp.addEventListener('input', () => { x.value = inp.value; scheduleSave(); });
        return h('div', { class: 'item' },
          h('div', { class: 'item-head' },
            h('strong', {}, x.label || k),
            h('span', { class: 'item-tools' },
              h('button', { onclick: () => { delete profile.extra[k]; drawExtra(); saveNow(); } }, '삭제'))),
          h('label', { class: 'field wide' }, inp));
      }));
  };
  drawEssays();
  drawExtra();
  card.append(essays, extra);
  return card;
}

function renderToc() {
  $('toc').replaceChildren(
    ...AA.schema.map((sec) =>
      h('a', { href: `#sec-${sec.key}` },
        h('span', {}, sec.title.replace(/\s*\(.*\)$/, '')),
        sec.type === 'list' ? h('span', { class: 'cnt' }, String((profile[sec.key] || []).length)) : null)),
    h('a', { href: '#sec-answers' }, h('span', {}, '답변 보관함'), h('span', { class: 'cnt' }, String((profile.essays || []).length + Object.keys(profile.extra || {}).length))),
  );
}

// ───────────────────────── 버튼 ─────────────────────────
function download(filename, text) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: filename });
  document.body.append(a);
  a.click();
  a.remove();
}

$('btnSample').addEventListener('click', async () => {
  if (!confirm('지금 입력된 내용을 지우고 가상의 샘플 데이터로 바꿀까요?')) return;
  profile = normalizeProfile(JSON.parse(JSON.stringify(AA.sampleProfile)));
  render();
  await saveNow();
});

$('btnReset').addEventListener('click', async () => {
  if (!confirm('프로필을 모두 지울까요? (먼저 JSON 내보내기로 백업하는 걸 권장)')) return;
  profile = AA.emptyProfile();
  render();
  await saveNow();
});

$('btnExport').addEventListener('click', () => {
  download(`autoapply-profile-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(profile, null, 2));
  toast('내보냄 — 개인정보가 들어 있으니 보관에 주의하세요');
});

$('btnImport').addEventListener('click', () => $('fileImport').click());
$('fileImport').addEventListener('change', async (ev) => {
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const data = normalizeProfile(JSON.parse(await file.text()));
    // 지금 프로필을 덮어쓰지 않고 새 프로필로 추가 → 바로 그 프로필로
    const name = file.name.replace(/\.json$/i, '').replace(/^autoapply-profile-?/, '') || '가져온 프로필';
    if (!hasChrome) { profile = data; render(); return; }
    await flushPending();
    await AA.store.create(name, data, true);
    await reloadAll();
    toast(`'${name}' 프로필로 가져왔어요`);
  } catch (e) {
    alert(`JSON을 읽지 못했어요: ${e.message}`);
  }
});

// ───────────────────────── 여러 프로필 ─────────────────────────
async function flushPending() { if (saveTimer) await saveNow(); }

async function drawProfiles() {
  if (!hasChrome) return;
  const list = await AA.store.list();
  $('profileSel').replaceChildren(...list.map((p) => {
    const o = h('option', { value: p.id }, p.name);
    if (p.id === profileId) o.selected = true;
    return o;
  }));
  $('btnDelProfile').disabled = list.length <= 1;
}

async function reloadAll() {
  profile = await load();
  render();
  await drawProfiles();
}

if (hasChrome) {
  $('profileSel').addEventListener('change', async () => {
    await flushPending();
    await AA.store.setActive($('profileSel').value);
    await reloadAll();
    toast('프로필을 바꿨어요');
  });
  $('btnNewProfile').addEventListener('click', async () => {
    const name = prompt('새 프로필 이름 (예: 공기업 전산직, 연구직)', '새 프로필');
    if (name == null) return;
    await flushPending();
    await AA.store.create(name, AA.emptyProfile(), true);
    await reloadAll();
  });
  $('btnDupProfile').addEventListener('click', async () => {
    const cur = $('profileSel').selectedOptions[0];
    const name = prompt('복제한 프로필 이름', `${cur ? cur.textContent : '프로필'} 복사본`);
    if (name == null) return;
    await flushPending();
    await AA.store.create(name, profile, true);
    await reloadAll();
  });
  $('btnRenameProfile').addEventListener('click', async () => {
    const cur = $('profileSel').selectedOptions[0];
    const name = prompt('프로필 이름', cur ? cur.textContent : '');
    if (!name) return;
    await AA.store.rename(profileId, name);
    await drawProfiles();
  });
  $('btnDelProfile').addEventListener('click', async () => {
    const cur = $('profileSel').selectedOptions[0];
    if (!confirm(`'${cur ? cur.textContent : '이 프로필'}' 프로필을 지울까요? 되돌릴 수 없어요. (필요하면 먼저 JSON 내보내기)`)) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    await AA.store.remove(profileId);
    await reloadAll();
  });

  // 지원서 화면에서 자동 저장되면 바로 반영 (입력 중이면 칸에서 벗어날 때)
  let pendingReload = false;
  const applyExternal = async () => {
    pendingReload = false;
    const a = await AA.store.active();
    if (a.id !== profileId) { await reloadAll(); return; }
    const fresh = normalizeProfile(a.data || {});
    if (JSON.stringify(fresh) === lastSaved) return;
    if (saveTimer) return; // 이 화면에서 고친 게 곧 저장됨
    const y = window.scrollY;
    profile = fresh;
    lastSaved = JSON.stringify(fresh);
    render();
    window.scrollTo(0, y);
    if (hasAnyValue(fresh)) toast('지원서에서 자동 저장된 값을 반영했어요'); // 설치 직후 빈 프로필이 만들어질 때는 조용히
  };
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !(changes.profiles || changes.activeProfileId)) return;
    const el = document.activeElement;
    if (el && el.closest && el.closest('#form') && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) { pendingReload = true; return; }
    applyExternal();
  });
  document.addEventListener('focusout', () => { if (pendingReload) setTimeout(applyExternal, 50); });
}

// 설치 직후(?welcome) 또는 프로필이 비어 있을 때: 시작 안내
async function showWelcome() {
  const box = document.getElementById('welcome');
  if (!box) return;
  const empty = !hasAnyValue(profile);
  const asked = new URLSearchParams(location.search).has('welcome');
  let dismissed = false;
  try { dismissed = !!(await chrome.storage.local.get('welcomeDismissed')).welcomeDismissed; } catch (e) { /* noop */ }
  box.hidden = !(asked || (empty && !dismissed));
  document.getElementById('btnWelcomeClose').addEventListener('click', async () => {
    box.hidden = true;
    try { await chrome.storage.local.set({ welcomeDismissed: true }); } catch (e) { /* noop */ }
  });
}
function hasAnyValue(o) {
  return !!o && Object.values(o).some((v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? hasAnyValue(v) : typeof v === 'boolean' ? v : String(v == null ? '' : v).trim() !== ''));
}

(async () => {
  profile = await load();
  render();
  await drawProfiles();
  await showWelcome();
})();
