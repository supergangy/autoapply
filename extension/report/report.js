/**
 * 신고 화면: 결과 패널·팝업의 '안 된 칸 신고'가 만든 진단 보고서(chrome.storage.session 'aa:report:<id>')를 보여 주고,
 * 사용자가 확인·수정한 뒤 GitHub 이슈(미리 채운 양식)·복사·화면 구조 파일 저장으로 직접 보낸다.
 * '최근 문제 기록'(chrome.storage.local issueLog)으로도 신고할 수 있다.
 */
const AA = self.AutoApply;
const REPO = 'https://github.com/supergangy/autoapply';
const MAX_URL = 7800; // 너무 긴 주소는 GitHub가 받지 못함 → 넘으면 보고서는 복사해서 붙여 넣게
const $ = (id) => document.getElementById(id);

let frames = []; // [{ report, snapshot }]
let cur = null; // 지금 보여 주는 보고서 (frames의 report 또는 기록에서 만든 것)
let curSnap = '';

function setStatus(t, err) {
  $('status').textContent = t || '';
  $('status').classList.toggle('err', !!err);
}

function hostOf(url) { try { return new URL(url).hostname; } catch (e) { return url || ''; } }

function show(report, snap) {
  cur = report;
  curSnap = snap || '';
  $('md').value = AA.report.toMarkdown(report);
  $('btnSnap').disabled = !curSnap;
  $('btnSnap').title = curSnap ? '' : '화면 구조 파일은 결과 패널·팝업에서 신고할 때만 만들어져요';
  $('pageBox').hidden = false;
  const c = report.counts || {};
  $('pageInfo').textContent = `${report.url} · ${report.step || report.title || ''} — 못 넣음 ${c.problems || 0} · 모르는 칸 ${c.unknown || 0} · 프로필에 값 없음 ${c.empty || 0}`;
  setStatus('');
}

/** 기록 하나 → 보고서 모양 (화면 구조는 없음) */
function fromRecord(rec) {
  return {
    tool: 'AutoApply', version: rec.version || '', at: new Date(rec.at).toISOString(), browser: '',
    url: rec.url, title: rec.title || '', top: true, platform: rec.platform || '', step: rec.step || '',
    counts: { fields: 0, filled: 0, problems: rec.problems.length, empty: 0, unknown: 0 },
    problems: rec.problems, empty: [], blocks: [], grids: [], unknown: [], buttons: [], structure: null,
  };
}

function markdownFor(report, withStructure) {
  const what = $('what').value.trim();
  const body = withStructure === false ? AA.report.toMarkdown(report, { structure: false }) : $('md').value;
  return what ? `**무엇이 안 됐나요?**\n${what}\n\n${body}` : body;
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

function issueUrl(report, bodyText) {
  const q = new URLSearchParams({
    template: 'site-report.yml',
    title: `[신고] ${hostOf(report.url)}${report.step ? ` · ${report.step}` : ''}`,
    site: report.url,
    what: $('what').value.trim(),
    report: bodyText,
  });
  return `${REPO}/issues/new?${q.toString()}`;
}

async function toGithub() {
  if (!cur) return;
  // 사용자가 고친 글을 그대로 → 길면 구조 빼고 → 그래도 길면 복사 후 붙여 넣기
  let url = issueUrl(cur, $('md').value);
  let msg = 'GitHub 신고 화면을 열었어요. 내용을 확인하고 아래쪽 \'Create\'(이슈 만들기)를 눌러 주세요.';
  if (url.length > MAX_URL) {
    const ok = await copy($('md').value);
    const short = AA.report.toMarkdown(cur, { structure: false });
    url = issueUrl(cur, `${short}\n\n(전체 보고서가 길어서 복사해 두었어요 — 여기에 Ctrl+V로 붙여 넣어 주세요)`);
    if (url.length > MAX_URL) url = issueUrl(cur, '(보고서를 복사해 두었어요 — 여기에 Ctrl+V로 붙여 넣어 주세요)');
    msg = ok ? "보고서가 길어서 클립보드에 복사했어요. GitHub 화면의 '진단 보고서' 칸에 Ctrl+V로 붙여 넣어 주세요." : "보고서가 길어요. '복사하기'를 누른 뒤 GitHub 화면에 붙여 넣어 주세요.";
  }
  window.open(url, '_blank', 'noopener');
  setStatus(curSnap ? `${msg} 화면 구조 파일도 저장해서 첨부해 주시면 더 빨리 고칠 수 있어요.` : msg);
}

function saveSnapshot() {
  if (!curSnap || !cur) return;
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  // GitHub 첨부는 .html을 받지 않아서 .txt (내용은 HTML)
  const blob = new Blob([curSnap], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `autoapply-화면구조-${hostOf(cur.url)}-${stamp}.txt`;
  document.body.append(a);
  a.click();
  a.remove();
  setStatus(`화면 구조 파일을 저장했어요 (${Math.round(curSnap.length / 1024)}KB). GitHub 이슈의 첨부 칸에 끌어다 놓아 주세요.`);
}

async function drawLog() {
  const { issueLog } = await chrome.storage.local.get('issueLog');
  const ul = $('log');
  ul.innerHTML = '';
  for (const rec of Array.isArray(issueLog) ? issueLog : []) {
    const li = document.createElement('li');
    const info = document.createElement('div');
    const t = document.createElement('div');
    t.className = 't';
    t.textContent = `${hostOf(rec.url)}${rec.step ? ` · ${rec.step}` : ''} — ${rec.problems.slice(0, 4).map((p) => p.label).filter(Boolean).join(', ')}${rec.problems.length > 4 ? ' …' : ''}`;
    const s = document.createElement('div');
    s.className = 's';
    s.textContent = `${new Date(rec.at).toLocaleString()} · 못 넣은 칸 ${rec.problems.length}개 · ${rec.platform || '범용'}`;
    info.append(t, s);
    const b = document.createElement('button');
    b.textContent = '이걸로 신고';
    b.addEventListener('click', () => {
      ul.querySelectorAll('li').forEach((x) => x.classList.remove('sel'));
      li.classList.add('sel');
      $('frameSel').hidden = true;
      show(fromRecord(rec), '');
      $('md').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    li.append(info, b);
    ul.append(li);
  }
}

async function init() {
  const id = new URLSearchParams(location.search).get('id');
  if (id) {
    const k = `aa:report:${id}`;
    const r = (await chrome.storage.session.get(k))[k];
    frames = (r && r.frames) || [];
  }
  if (frames.length) {
    // 입력칸이 가장 많은 프레임을 먼저 (지원서가 iframe 안에 있는 사이트)
    const order = frames.map((f, i) => i).sort((a, b) => (frames[b].report.counts.fields || 0) - (frames[a].report.counts.fields || 0));
    if (frames.length > 1) {
      const sel = $('frameSel');
      sel.hidden = false;
      for (const i of order) {
        const o = document.createElement('option');
        o.value = i;
        o.textContent = `${frames[i].report.top === false ? 'iframe' : '페이지'} · ${hostOf(frames[i].report.url)} · 칸 ${frames[i].report.counts.fields}`;
        sel.append(o);
      }
      sel.addEventListener('change', () => show(frames[+sel.value].report, frames[+sel.value].snapshot));
    }
    show(frames[order[0]].report, frames[order[0]].snapshot);
  } else {
    $('md').value = '';
    $('md').placeholder = "아래 '최근 문제 기록'에서 고르거나, 지원서 화면의 결과 패널·팝업에서 '안 된 칸 신고'를 눌러 주세요.";
    $('btnSnap').disabled = true;
  }
  await drawLog();
  $('btnGithub').addEventListener('click', () => { if (!cur) { setStatus('신고할 화면을 먼저 골라 주세요.', true); return; } toGithub(); });
  $('btnCopy').addEventListener('click', async () => {
    if (!cur) { setStatus('신고할 화면을 먼저 골라 주세요.', true); return; }
    setStatus((await copy(markdownFor(cur))) ? '복사했어요. 원하는 곳에 붙여 넣어 주세요.' : '복사하지 못했어요. 글을 직접 선택해서 복사해 주세요.', false);
  });
  $('btnSnap').addEventListener('click', saveSnapshot);
  $('btnClearLog').addEventListener('click', async () => { await chrome.storage.local.remove('issueLog'); await drawLog(); setStatus('문제 기록을 지웠어요.'); });
}

init();
