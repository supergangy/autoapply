/* global chrome */
'use strict';

const AA = window.AutoApply;
const CONTENT_FILES = [
  'shared/schema.js',
  'shared/rules.js',
  'shared/store.js',
  'content/util.js',
  'content/dictionary.js',
  'content/adapters.js',
  'content/sites/fairy.js',
  'content/sites/jobnlab.js',
  'content/sites/airecruit.js',
  'content/sites/recruiter.js',
  'content/sites/yonsei.js',
  'content/sites/incruit.js',
  'content/scanner.js',
  'content/filler.js',
  'content/panel.js',
  'content/autopilot.js',
  'content/report.js',
  'content/auto.js',
  'content/main.js',
];

const $ = (id) => document.getElementById(id);

const STATUS_TEXT = {
  filled: '입력함',
  kept: '기존 값 유지',
  novalue: '프로필에 값 없음',
  nomatch: '선택지 불일치',
  unmatched: '무슨 항목인지 모름',
  disabled: '비활성 칸',
  unsupported: '미지원 형태',
  error: '오류',
  rowsShort: '행 부족',
  consent: '동의 항목 — 직접 선택',
  blind: '블라인드 — 학교명 포함',
  inactive: '잠긴 칸 (해당 없음)',
  pending: '구분 먼저 선택',
  info: '안내',
};
const ATTENTION = new Set(['unmatched', 'consent', 'nomatch', 'disabled', 'unsupported', 'error', 'rowsShort', 'blind', 'pending']);
const OPTION_IDS = { optOverwrite: 'overwrite', optAddRows: 'addRows', optBlindSchool: 'blindSchool' };

function readOptions() {
  const o = {};
  for (const [id, key] of Object.entries(OPTION_IDS)) o[key] = $(id).checked;
  return o;
}

/** 안전한 DOM 생성 (페이지에서 온 글자는 항상 textContent로) */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function setStatus(text, isError) {
  const s = $('status');
  s.textContent = text || '';
  s.classList.toggle('error', !!isError);
}

function busy(on) {
  for (const id of ['btnAuto', 'btnFill', 'btnScan', 'btnClear', 'btnExport', 'btnReport']) $(id).disabled = on;
}

/** 지금 쓰는 프로필 + 팝업 옵션 → { profile, profileId, profileName, profiles, popupOptions } */
async function getStore() {
  const [a, profiles, o] = await Promise.all([AA.store.active(), AA.store.list(), chrome.storage.local.get('popupOptions')]);
  return { profile: a.data, profileId: a.id, profileName: a.name, profiles, popupOptions: o.popupOptions };
}
const profileInfo = (st) => ({ profileId: st.profileId, profileName: st.profileName, profiles: st.profiles });

function profileIsEmpty(p) {
  if (!p) return true;
  return !Object.values(p).some((v) =>
    Array.isArray(v) ? v.length > 0 : v && Object.values(v).some((x) => String(x || '').trim()),
  );
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

/** 탭의 모든 프레임(topOnly면 메인 프레임만)에 엔진을 주입하고 동작 실행 → 프레임별 결과 배열 */
async function runInTab(action, payload, topOnly) {
  const tab = await activeTab();
  if (!tab || !/^(https?|file):/.test(tab.url || '')) {
    throw new Error('일반 웹페이지에서만 동작해요. (chrome:// 페이지, 웹스토어 등은 불가)');
  }
  if (topOnly) {
    const target = { tabId: tab.id, frameIds: [0] };
    await chrome.scripting.executeScript({ target, files: CONTENT_FILES });
    const [res] = await chrome.scripting.executeScript({
      target,
      func: (a, p) => (self.AutoApply && self.AutoApply.run ? self.AutoApply.run(a, p) : null),
      args: [action, payload || null],
    });
    const r = res && res.result;
    if (r && r.error) throw new Error(r.error);
    return { tab, frames: r ? [r] : [] };
  }
  const exec = async (target) => {
    await chrome.scripting.executeScript({ target, files: CONTENT_FILES });
    return chrome.scripting.executeScript({
      target,
      func: (a, p) => (self.AutoApply && self.AutoApply.run ? self.AutoApply.run(a, p) : null),
      args: [action, payload || null],
    });
  };
  let results;
  try {
    results = await exec({ tabId: tab.id, allFrames: true });
  } catch (e) {
    // 광고·채팅 위젯 등 일부 프레임에 주입이 막히면 메인 프레임만으로 다시 시도
    results = await exec({ tabId: tab.id, frameIds: [0] });
  }
  const frames = results.map((r) => r.result).filter(Boolean);
  const errors = frames.filter((f) => f.error);
  if (errors.length && errors.length === frames.length) throw new Error(errors[0].error);
  return { tab, frames: frames.filter((f) => !f.error) };
}

// ───────────────────────── 렌더링 ─────────────────────────
function itemRow(it, tagClass) {
  let change = '';
  if (it.status === 'filled') {
    change = (it.before || '') === (it.after || '') ? `"${it.after}" (같은 값)` : `${it.before ? `"${it.before}" → ` : ''}"${it.after || it.value}"`;
  }
  const sub = [it.target && `→ ${it.target}`, change || (it.value && `"${it.value}"`), it.note].filter(Boolean).join(' · ');
  return h('li', {},
    h('div', {}, h('span', { class: 'it-label' }, it.label || '(라벨 없음)'),
      it.section ? h('span', { class: 'it-sub' }, `  ${it.section}`) : null,
      h('span', { class: `tag ${tagClass}` }, STATUS_TEXT[it.status] || it.status)),
    sub ? h('div', { class: 'it-sub' }, sub) : null);
}

function essayList(essays) {
  if (!essays.length) return null;
  return [
    h('h3', {}, `자기소개서 문항 (${essays.length}) — 2단계에서 자동 작성 예정`),
    h('ul', { class: 'items' }, essays.map((e) =>
      h('li', {}, h('div', {}, e.question || '(문항 글자 못 찾음)'),
        h('div', { class: 'it-sub' }, e.limit ? `${e.limit.toLocaleString()}${e.unit === 'byte' ? ' byte' : '자'} 제한` : '글자수 제한 표시 없음')))),
  ];
}

function renderFill(frames) {
  const items = frames.flatMap((f) => f.items || []);
  const essays = frames.flatMap((f) => f.essays || []);
  const sum = (k) => frames.reduce((s, f) => s + ((f.counts && f.counts[k]) || 0), 0);
  const attention = items.filter((i) => ATTENTION.has(i.status) || (i.status === 'novalue' && !i.repeat));
  const filled = items.filter((i) => i.status === 'filled');
  const other = items.filter((i) => !filled.includes(i) && !attention.includes(i));

  const box = $('result');
  box.replaceChildren(
    h('div', { class: 'summary' },
      h('span', { class: 'pill green' }, `입력 ${sum('filled')}`),
      h('span', { class: 'pill amber' }, `확인 필요 ${attention.length}`),
      h('span', { class: 'pill blue' }, `자소서 ${essays.length}`),
      sum('kept') ? h('span', { class: 'pill gray' }, `유지 ${sum('kept')}`) : null),
    attention.length ? h('h3', {}, '직접 확인할 칸') : null,
    attention.length ? h('ul', { class: 'items' }, attention.map((i) => itemRow(i, 'amber'))) : null,
    ...(essayList(essays) || []),
    filled.length
      ? h('details', {}, h('summary', {}, `입력한 항목 ${filled.length}개 보기`),
        h('ul', { class: 'items' }, filled.map((i) => itemRow(i, 'green'))))
      : null,
    other.length
      ? h('details', {}, h('summary', {}, `기타 ${other.length}개 (유지·값 없음·안내)`),
        h('ul', { class: 'items' }, other.map((i) => itemRow(i, 'gray'))))
      : null,
  );
}

function renderScan(frames) {
  const groups = frames.flatMap((f) => f.groups || []);
  const grids = frames.flatMap((f) => f.grids || []);
  const essays = frames.flatMap((f) => f.essays || []);
  const known = groups.filter((g) => g.key);
  const unknown = groups.filter((g) => !g.key);

  $('result').replaceChildren(
    h('div', { class: 'summary' },
      h('span', { class: 'pill green' }, `인식 ${known.length}`),
      h('span', { class: 'pill amber' }, `모름 ${unknown.length}`),
      h('span', { class: 'pill gray' }, `표 ${grids.length}`),
      h('span', { class: 'pill blue' }, `자소서 ${essays.length}`)),
    grids.length ? h('h3', {}, '반복 항목 표') : null,
    grids.length ? h('ul', { class: 'items' }, grids.map((g) =>
      h('li', {}, h('div', {}, h('span', { class: 'it-label' }, g.target), h('span', { class: 'it-sub' }, `  ${g.rows}행${g.addButton ? ' · 추가 버튼 있음' : ''}`)),
        h('div', { class: 'it-sub' }, g.headers.map((hd, i) => `${hd}${g.columns[i] ? '' : '(?)'}`).join(' | '))))) : null,
    unknown.length ? h('h3', {}, '인식 못 한 칸 (주황색 표시)') : null,
    unknown.length ? h('ul', { class: 'items' }, unknown.map((g) =>
      h('li', {}, h('span', { class: 'it-label' }, g.label), h('span', { class: 'it-sub' }, `  ${g.section || ''}`)))) : null,
    ...(essayList(essays) || []),
    known.length ? h('details', {}, h('summary', {}, `인식한 칸 ${known.length}개 보기`),
      h('ul', { class: 'items' }, known.map((g) =>
        h('li', {}, h('span', { class: 'it-label' }, g.label), h('div', { class: 'it-sub' }, `→ ${g.target}`))))) : null,
  );
}

// ───────────────────────── 동작 ─────────────────────────
async function doFill() {
  const st = await getStore();
  const { profile } = st;
  if (profileIsEmpty(profile)) {
    setStatus('프로필이 비어 있어요. 먼저 프로필을 입력하세요.', true);
    return;
  }
  busy(true);
  setStatus('채우는 중…');
  try {
    const { frames } = await runInTab('fill', Object.assign({ profile, options: readOptions() }, profileInfo(st)));
    if (!frames.length) setStatus('이 페이지에서 입력칸을 찾지 못했어요.');
    else {
      setStatus('완료 — 페이지의 색 표시를 확인하세요.');
      renderFill(frames);
    }
  } catch (e) {
    setStatus(String(e.message || e), true);
  } finally {
    busy(false);
  }
}

// ───────────────────────── 자동 진행 (채우고 다음 단계로) ─────────────────────────
const ACTION_TEXT = { filling: '입력 중', next: '다음 ▶', blocked: '멈춤', stuck: '안 넘어감', last: '마지막 단계' };
let pollTimer = null;

function renderAuto(st) {
  const steps = st.steps || [];
  const last = steps[steps.length - 1];
  $('result').replaceChildren(
    h('ul', { class: 'items' }, steps.map((s, i) =>
      h('li', {},
        h('div', {}, h('span', { class: 'it-label' }, `${i + 1}. ${s.name || '현재 페이지'}`),
          h('span', { class: `tag ${s.action === 'next' || s.action === 'last' ? 'green' : s.action === 'filling' ? 'gray' : 'amber'}` }, ACTION_TEXT[s.action] || s.action)),
        s.counts ? h('div', { class: 'it-sub' }, `입력 ${s.counts.filled} · 유지 ${s.counts.kept} · 확인 필요 ${(s.blockers || []).length}`) : null))),
    last && last.blockers && last.blockers.length ? h('h3', {}, '직접 확인할 칸 (페이지 오른쪽 패널에서 누르면 이동)') : null,
    last && last.blockers && last.blockers.length
      ? h('ul', { class: 'items' }, last.blockers.map((b) => h('li', {}, h('div', { class: 'it-label' }, b.label), h('div', { class: 'it-sub' }, b.reason))))
      : null,
  );
}

async function pollAuto() {
  clearTimeout(pollTimer);
  try {
    const { frames } = await runInTab('autopilotStatus', null, true);
    const st = frames[0];
    if (!st) return;
    renderAuto(st);
    setStatus(st.message || '', st.tone === 'warn');
    $('btnStop').classList.toggle('hidden', !st.running);
    busy(!!st.running);
    if (st.running) pollTimer = setTimeout(pollAuto, 700);
  } catch (e) {
    // 페이지가 새로 로드되는 중이면 잠시 후 다시
    pollTimer = setTimeout(pollAuto, 1200);
  }
}

async function doAuto() {
  const st = await getStore();
  const { profile } = st;
  if (profileIsEmpty(profile)) {
    setStatus('프로필이 비어 있어요. 먼저 프로필을 입력하세요.', true);
    return;
  }
  const ok = confirm(
    "각 단계의 빈 칸을 채우고 '다음'을 눌러 진행합니다.\n" +
    "('다음'을 누르면 사이트에 저장될 수 있어요)\n\n" +
    '• 동의 항목이나 비어 있는 필수 칸이 있으면 멈춥니다.\n' +
    "• 마지막 '제출하기'는 누르지 않습니다.\n\n시작할까요?",
  );
  if (!ok) return;
  busy(true);
  setStatus('자동 진행 시작…');
  try {
    await runInTab('autopilotStart', Object.assign({ profile, options: readOptions() }, profileInfo(st)), true);
    $('btnStop').classList.remove('hidden');
    pollTimer = setTimeout(pollAuto, 500);
  } catch (e) {
    setStatus(String(e.message || e), true);
    busy(false);
  }
}

async function doStop() {
  try {
    await runInTab('autopilotStop', null, true);
    setStatus('중지 요청함 — 지금 하던 칸까지만 하고 멈춰요.');
  } catch (e) {
    setStatus(String(e.message || e), true);
  }
}

async function doScan() {
  busy(true);
  setStatus('분석 중…');
  try {
    const { frames } = await runInTab('scan');
    if (!frames.length) setStatus('이 페이지에서 입력칸을 찾지 못했어요.');
    else {
      setStatus('분석 완료 (값은 넣지 않음)');
      renderScan(frames);
    }
  } catch (e) {
    setStatus(String(e.message || e), true);
  } finally {
    busy(false);
  }
}

async function doClear() {
  try {
    await runInTab('clear');
    $('result').replaceChildren();
    setStatus('표시를 지웠어요.');
  } catch (e) {
    setStatus(String(e.message || e), true);
  }
}

/** 개인 값 없이 페이지 구조만 JSON으로 저장 — 새 사이트 대응(어댑터 작성)용 */
/** '안 된 칸 신고': 프레임마다 진단 보고서(값 없음)를 만들어 신고 화면(새 탭)으로 */
async function doReport() {
  busy(true);
  setStatus('보고서 만드는 중…');
  try {
    let frames = [];
    try { frames = (await runInTab('report')).frames.filter((f) => f && f.report); } catch (e) { /* 지원서가 아닌 탭: 기록만 보기 */ }
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    if (frames.length) await chrome.storage.session.set({ [`aa:report:${id}`]: { frames, at: Date.now() } });
    await chrome.tabs.create({ url: chrome.runtime.getURL(`report/report.html${frames.length ? `?id=${id}` : ''}`) });
    window.close();
  } catch (e) {
    setStatus(String(e.message || e), true);
  } finally {
    busy(false);
  }
}

async function doExport() {
  busy(true);
  setStatus('구조 수집 중…');
  try {
    const { tab, frames } = await runInTab('scan');
    let host = 'page';
    try { host = new URL(tab.url).hostname; } catch (e) { /* noop */ }
    const data = { tool: 'AutoApply', version: chrome.runtime.getManifest().version, exportedAt: new Date().toISOString(), title: tab.title, frames };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `autoapply-structure-${host}-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setStatus('구조 파일을 저장했어요. (입력값은 포함되지 않음)');
  } catch (e) {
    setStatus(String(e.message || e), true);
  } finally {
    busy(false);
  }
}

// ───────────────────────── 프로필 · 자동 실행 설정 ─────────────────────────
async function drawProfiles() {
  const st = await getStore();
  const sel = $('profileSel');
  sel.replaceChildren(...st.profiles.map((p) => {
    const o = h('option', { value: p.id }, p.name);
    if (p.active) o.selected = true;
    return o;
  }));
  $('profileWarn').classList.toggle('hidden', !profileIsEmpty(st.profile));
  return st;
}

/** 자동 실행 스위치 + 이 화면에서 지금 자동 입력 중인지 */
async function drawSite() {
  const settings = await AA.store.getSettings();
  $('setAutoRun').checked = settings.autoRun !== false;
  $('setAutoSave').checked = settings.autoSave !== false;
  $('setAutoSave').disabled = settings.autoRun === false;
  let text = '';
  if (settings.autoRun === false) text = '꺼져 있어요 — 이 페이지만 채우기 버튼으로 쓸 수 있어요';
  else {
    try {
      const tab = await activeTab();
      if (/^https?:/.test(tab.url || '')) {
        const res = await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          func: () => {
            const A = self.AutoApply;
            const st = A && A.auto && A.auto.state(document);
            if (st && !st.stopped && st.runs) return { on: true, name: st.payload.profileName || '' };
            const n = document.querySelectorAll('input,select,textarea').length;
            const why = (st && st.why) || (self.__aaProbe && self.__aaProbe.why) || '';
            return { on: false, why, n, probed: !!self.__aaProbe, engine: !!st };
          },
        });
        const rs = res.map((r) => r && r.result).filter(Boolean);
        const on = rs.find((r) => r.on);
        // 입력칸이 가장 많은 프레임의 이유를 보여 줌
        const main = rs.slice().sort((a, b) => (b.n || 0) - (a.n || 0))[0];
        if (on) text = `이 화면: 자동 입력 중 ('${on.name}' 프로필)`;
        else if (main && main.why) text = `쉬는 중 — ${main.why}`;
        else if (main && !main.probed && !main.engine) text = '아직 검사 전이에요 — 페이지를 새로고침해 보세요 (확장을 새로고침한 뒤 열려 있던 페이지)';
        else text = '이 화면은 지원서로 보이지 않아 쉬고 있어요';
      }
    } catch (e) { /* 크롬 설정 화면 등 */ }
  }
  $('siteState').textContent = text;
  await drawLastSave();
}

/** 마지막으로 '다음'·'제출'을 눌렀을 때 무엇을 저장했는지 (백그라운드가 브라우저 메모리에 보관) */
async function drawLastSave() {
  const el = $('lastSave');
  el.replaceChildren();
  let rec = null;
  try { rec = (await chrome.storage.session.get('aa:lastSave'))['aa:lastSave']; } catch (e) { return; }
  if (!rec) return;
  const t = new Date(rec.at);
  const hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  const ok = rec.saved && rec.saved.length;
  el.className = `lastsave${ok ? '' : ' warn'}`;
  el.append(
    `마지막 저장 (${hhmm}, ${rec.host} '${rec.button}'): `,
    h('b', {}, ok ? `'${rec.profileName || '프로필'}'에 ${rec.saved.join(', ')}` : `저장 안 함 — ${rec.reason || ''}`),
  );
}

async function init() {
  const { popupOptions } = await drawProfiles();
  await drawSite();
  $('profileSel').addEventListener('change', async () => {
    const a = await AA.store.setActive($('profileSel').value);
    await drawProfiles();
    setStatus(`프로필을 '${a.name}'(으)로 바꿨어요.`);
  });
  $('setAutoRun').addEventListener('change', async () => {
    await AA.store.setSettings({ autoRun: $('setAutoRun').checked });
    await drawSite();
    setStatus($('setAutoRun').checked ? '켰어요 — 지원서 화면을 새로고침하면 시작돼요.' : '껐어요 — 지금 열린 화면은 그대로, 새로 여는 화면부터 적용돼요.');
  });
  $('setAutoSave').addEventListener('change', () => AA.store.setSettings({ autoSave: $('setAutoSave').checked }));
  if (popupOptions) {
    $('optOverwrite').checked = !!popupOptions.overwrite;
    $('optAddRows').checked = popupOptions.addRows !== false;
    $('optBlindSchool').checked = !!popupOptions.blindSchool;
  }
  for (const id of Object.keys(OPTION_IDS)) {
    $(id).addEventListener('change', () => chrome.storage.local.set({ popupOptions: readOptions() }));
  }
  try {
    const tab = await activeTab();
    const host = new URL(tab.url).hostname;
    const ad = AA.rules.BUILTIN.find((r) => r.host.test(host)) || AA.adapters.find((a) => a.host && a.host.test(host));
    $('platform').textContent = ad ? ad.name : '';
  } catch (e) { /* noop */ }

  $('btnAuto').addEventListener('click', doAuto);
  $('btnStop').addEventListener('click', doStop);
  $('btnFill').addEventListener('click', doFill);
  $('btnScan').addEventListener('click', doScan);
  $('btnClear').addEventListener('click', doClear);
  $('btnExport').addEventListener('click', doExport);
  $('btnReport').addEventListener('click', doReport);
  chrome.storage.local.get('issueLog').then(({ issueLog }) => {
    const n = Array.isArray(issueLog) ? issueLog.length : 0;
    if (n) $('btnReport').textContent = `안 된 칸 신고 (문제 기록 ${n})`;
  }).catch(() => {});
  $('openOptions').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('warnLink').addEventListener('click', () => chrome.runtime.openOptionsPage());

  // 팝업을 다시 열었을 때 자동 진행 중이면 진행 상황 이어서 표시 (엔진이 이미 주입된 탭만)
  try {
    const tab = await activeTab();
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [0] },
      func: () => (self.AutoApply && self.AutoApply.autopilot ? true : null),
    });
    if (res && res.result) pollAuto();
  } catch (e) { /* noop */ }
}

init();
