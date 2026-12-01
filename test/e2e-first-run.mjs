// 처음 쓰는 사람 흐름 E2E: 새 Chrome 프로필에 확장 설치(빈 프로필) → 목록에 없는 사이트의 지원서(모의) 열기 →
// 자동 실행 확인 → 진짜 키보드·마우스로 직접 입력 → '임시저장' 클릭 → 확장 저장소에 저장됐는지 확인.
// 실행 (저장소 루트, 서버 켠 뒤: python -m http.server 8765 --bind 127.0.0.1):  node test/e2e-first-run.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = process.env.SHOTS || '';
const PORT = 9333 + Math.floor(Math.random() * 500);
const EXT = resolve('extension');
const profileDir = join(tmpdir(), `aa-e2e-${Date.now()}`);
// Chrome 137+는 --load-extension을 막음 → DevTools 파이프의 Extensions.loadUnpacked로 설치 (--enable-unsafe-extension-debugging)
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profileDir}`, '--no-first-run', '--no-default-browser-check', '--window-size=1280,900', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let pipeBuf = '';
const pipeWait = new Map();
chrome.stdio[4].on('data', (chunk) => {
  pipeBuf += chunk.toString('utf8');
  let i;
  while ((i = pipeBuf.indexOf('\0')) >= 0) {
    const m = JSON.parse(pipeBuf.slice(0, i));
    pipeBuf = pipeBuf.slice(i + 1);
    if (m.id && pipeWait.has(m.id)) { pipeWait.get(m.id)(m); pipeWait.delete(m.id); }
  }
});
let pipeSeq = 1000;
const pipeSend = (method, params) => new Promise((r) => { const id = ++pipeSeq; pipeWait.set(id, r); chrome.stdio[3].write(`${JSON.stringify({ id, method, params: params || {} })}\0`); });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); results.push({ ok, name, got, want }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  → ${JSON.stringify(got)} (기대 ${JSON.stringify(want)})`}`); };

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params) => new Promise((r) => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  return { ws, send, evaluate };
}

try {
  let ver = null;
  for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch (e) { await sleep(200); } }
  if (!ver) throw new Error('Chrome 디버깅 포트에 연결 못 함');
  console.log(ver.Browser);

  const inst = await pipeSend('Extensions.loadUnpacked', { path: EXT });
  if (!inst.result || !inst.result.id) throw new Error(`확장 설치 실패: ${JSON.stringify(inst.error || inst)}`);
  // 확장 서비스 워커 찾기
  let sw = null;
  for (let i = 0; i < 40 && !sw; i++) {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    sw = list.find((t) => t.type === 'service_worker' && t.url.startsWith(`chrome-extension://${inst.result.id}/`));
    if (!sw) await sleep(250);
  }
  if (!sw) throw new Error('확장 서비스 워커를 못 찾음');
  const extId = new URL(sw.url).host;
  const bg = await connect(sw.webSocketDebuggerUrl);
  const storage = () => bg.evaluate('chrome.storage.local.get(null)');
  check('설치 직후: 저장된 프로필 없음 (처음 쓰는 사람)', Object.keys((await storage()) || {}).filter((k) => k === 'profiles').length, 0);

  // 설치 직후 열린 탭 (환영 화면)
  await sleep(800);
  const tabs0 = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const welcome = tabs0.find((t) => t.type === 'page' && t.url.startsWith(`chrome-extension://${extId}/`));
  check('설치하면 시작 안내(프로필 화면) 탭이 열림', welcome ? welcome.url.replace(`chrome-extension://${extId}`, '') : '(없음)', '/options/options.html?welcome=1');
  if (welcome && SHOTS) {
    const w = await connect(welcome.webSocketDebuggerUrl);
    await w.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await sleep(400);
    const s = await w.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, 'e2e-0-welcome.png'), Buffer.from(s.result.data, 'base64'));
    w.ws.close();
  }

  // 지원서(모의) 열기 — 목록에 없는 사이트 → 가벼운 검사 → 자동 실행
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const pg = await connect(target.webSocketDebuggerUrl);
  await pg.send('Page.enable');
  await pg.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await pg.send('Page.navigate', { url: `${BASE}/test/fixtures/ncs-standard.html` });
  let host = false;
  for (let i = 0; i < 60 && !host; i++) { await sleep(250); host = await pg.evaluate('!!document.getElementById("autoapply-panel-host")'); }
  check('빈 프로필이어도 지원서 화면에서 자동 실행 (결과 패널)', host, true);
  await sleep(500);
  const panelMsg = await pg.evaluate('(() => { const h = document.getElementById("autoapply-panel-host"); const m = h && h.shadowRoot.querySelector(".msg"); return m ? m.textContent : ""; })()');
  check('빈 프로필 안내: 직접 입력 → 다음 때 저장', /프로필이 아직 비어 있어요/.test(panelMsg), true);
  if (SHOTS) { const s = await pg.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, 'e2e-1-panel.png'), Buffer.from(s.result.data, 'base64')); }

  // 진짜 입력 (isTrusted): 칸에 초점 → 키보드로 글자 넣기 / 마우스 클릭
  const center = async (sel) => pg.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })()`);
  const click = async (sel) => {
    const [x, y] = await center(sel);
    for (const type of ['mousePressed', 'mouseReleased']) await pg.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  };
  const type = async (sel, text) => { await click(sel); await pg.send('Input.insertText', { text }); };
  const pickOption = async (sel, n) => { await pg.evaluate(`document.querySelector(${JSON.stringify(sel)}).focus()`); for (let i = 0; i < n; i++) await pg.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }); };

  await type('#name_kr', '김지원');
  await type('#name_en', 'KIM JIWON');
  await type('#hp2', '1234');
  await type('#hp3', '5678');
  await type('#email1', 'jiwon.kim');
  await type('#email2', 'example.com');
  await click('#g_f');
  await pickOption('#mil_status', 4); // 해당없음
  await click('#vet_n');
  await type('#eduTable tbody tr:nth-child(2) input[name="edu_school[]"]', '한국대학교');
  await type('#eduTable tbody tr:nth-child(2) input[name="edu_major[]"]', '경영학');
  await type('input[name="cert_name[]"]', '정보처리기사');
  await type('input[name="cert_org[]"]', '한국산업인력공단');
  await type('input[name="cert_date[]"]', '20230915');
  await type('input[name="car_org[]"]', '가나다주식회사');
  await type('input[name="car_pos[]"]', '사원');
  // 우편번호 검색 창이 넣어 준 주소 (사이트 스크립트가 값만 넣음 — 입력 이벤트 없음) + 상세주소는 직접
  await pg.evaluate('document.getElementById("zip").value = "06236"; document.getElementById("addr1").value = "서울특별시 강남구 테헤란로 152"');
  await type('#addr2', '10층');
  await type('#essay1', '저는 공공의 가치를 실현하는 일에 보람을 느끼며, 데이터로 현장의 문제를 풀어 온 경험을 바탕으로 기여하겠습니다.');
  await sleep(1500);
  const before = await storage();
  const p0 = before.profiles && before.profiles[before.activeProfileId];
  check("입력하는 동안에는 저장 안 함 (이름 그대로 빈칸)", (p0 && p0.data && p0.data.basic && p0.data.basic.nameKo) || '', '');

  // '임시저장' 클릭 (사용자가 확인하고 누름)
  await click('#btnTempSave');
  await sleep(1200);
  const after = await storage();
  const prof = after.profiles && after.profiles[after.activeProfileId];
  const d = (prof && prof.data) || {};
  const b = d.basic || {};
  console.log('저장된 프로필:', JSON.stringify(d).slice(0, 1500));
  check("'임시저장' 클릭 → 성명 저장", b.nameKo, '김지원');
  check('영문 성명', b.nameEn, 'KIM JIWON');
  check('휴대전화', String(b.phone || '').replace(/\D/g, ''), '01012345678');
  check('이메일', b.email, 'jiwon.kim@example.com');
  check('성별', b.gender, '여');
  check('주소 (검색 창이 넣은 값도)', `${b.zipcode}|${b.address1}|${b.address2}`, '06236|서울특별시 강남구 테헤란로 152|10층');
  check('병역', (d.military || {}).status, '비대상');
  check('보훈 (비대상)', (d.preference || {}).veteran, '해당없음');
  check('학력 (대학교 학교명·전공)', ((d.education || []).find((e) => /대학교/.test(e.level || '')) || {}).school, '한국대학교');
  check('자격증', ((d.certificates || [])[0] || {}).name, '정보처리기사');
  check('자격증 취득일', ((d.certificates || [])[0] || {}).date, '2023-09-15');
  check('경력', ((d.careers || [])[0] || {}).company, '가나다주식회사');
  check('자기소개서 보관', (d.essays || []).length, 1);
  check('학력 구분 = 대학교(4년)', ((d.education || [])[0] || {}).level, '대학교(4년)');
  // '임시저장'을 한 번 더 → 같은 항목이 두 번 들어가지 않음
  await click('#btnTempSave');
  await sleep(1000);
  const again = (await storage()).profiles[after.activeProfileId].data;
  check("'임시저장' 두 번 → 중복 없음 (학력·자격증·경력·자소서)", [again.education.length, again.certificates.length, again.careers.length, again.essays.length], [1, 1, 1, 1]);
  // '안 된 칸 신고': 결과 패널 버튼 → 신고 화면(새 탭) — 직접 입력한 값·개인정보는 없어야 함
  const before2 = new Set((await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).map((t) => t.id));
  await pg.evaluate('document.getElementById("autoapply-panel-host").shadowRoot.querySelector("button.rep").click()');
  let repTab = null;
  for (let i = 0; i < 40 && !repTab; i++) {
    await sleep(250);
    repTab = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => !before2.has(t.id) && /report\/report\.html\?id=/.test(t.url));
  }
  check('[신고] 결과 패널 버튼 → 신고 화면 열림', !!repTab, true);
  if (repTab) {
    const rp = await connect(repTab.webSocketDebuggerUrl);
    let md = '';
    for (let i = 0; i < 20 && !md; i++) { await sleep(250); md = await rp.evaluate('document.getElementById("md").value'); }
    check('[신고] 보고서에 사이트·칸 정보', /\*\*사이트\*\* http:\/\/127\.0\.0\.1:8765\/test\/fixtures\/ncs-standard\.html/.test(md) && /\*\*칸\*\* 전체 \d+/.test(md), true);
    const leaked = ['김지원', 'KIM JIWON', 'jiwon.kim', '1234-5678', '테헤란로', '한국대학교', '정보처리기사 ', '가나다주식회사', '공공의 가치'].filter((x) => md.includes(x));
    check('[신고] 직접 입력한 값·개인정보 없음', leaked.join(', '), '');
    const snapLen = await rp.evaluate('document.getElementById("btnSnap").disabled ? 0 : 1');
    check('[신고] 화면 구조 파일 저장 가능', snapLen, 1);
    // GitHub 버튼: 실제로 열지 않고 주소만 확인
    const url = await rp.evaluate('(() => { let u = null; window.open = (x) => { u = x; }; document.getElementById("btnGithub").click(); return new Promise((r) => setTimeout(() => r(u), 300)); })()');
    check('[신고] GitHub 이슈 양식 주소 (사이트 신고 양식 + 사이트 주소)', /^https:\/\/github\.com\/supergangy\/autoapply\/issues\/new\?template=site-report\.yml&title=/.test(url || '') && (url || '').includes(encodeURIComponent('http://127.0.0.1:8765/test/fixtures/ncs-standard.html')), true);
    const logN = await rp.evaluate('document.querySelectorAll("#log li").length');
    check('[문제 기록] 못 넣은 칸 기록이 남음 (지원분야 등)', logN >= 1, true);
    if (SHOTS) { await rp.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1100, deviceScaleFactor: 1, mobile: false }); await sleep(300); const s = await rp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, 'e2e-5-report.png'), Buffer.from(s.result.data, 'base64')); }
    rp.ws.close();
    await fetch(`http://127.0.0.1:${PORT}/json/close/${repTab.id}`);
    await fetch(`http://127.0.0.1:${PORT}/json/activate/${target.id}`); // 지원서 탭을 다시 앞으로 (키보드 입력이 가도록)
  }
  const last = (await bg.evaluate('chrome.storage.session.get("aa:lastSave")'))['aa:lastSave'];
  console.log('마지막 저장 기록:', JSON.stringify(last));
  if (SHOTS) { const s = await pg.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, 'e2e-2-saved.png'), Buffer.from(s.result.data, 'base64')); }

  // 새로고침(다음 지원서) → 저장한 값으로 자동 입력
  await pg.send('Page.navigate', { url: `${BASE}/test/fixtures/ncs-standard.html?again=1` });
  let filled = '';
  for (let i = 0; i < 60 && !filled; i++) { await sleep(250); filled = await pg.evaluate('document.getElementById("name_kr") && document.getElementById("name_kr").value'); }
  check('다음 지원서: 저장한 이름이 자동으로', filled, '김지원');
  check('다음 지원서: 자격증도', await pg.evaluate('document.querySelector(\'input[name="cert_name[]"]\').value'), '정보처리기사');
  // 두 번째 지원서에서 새 자격증 하나 더 직접 입력 → 저장 (있던 항목은 그대로, 중복 없이 추가)
  await sleep(1500);
  await pg.evaluate('document.querySelector(\'button[onclick*="certTable"]\').click()'); // 사이트의 행 추가 (오른쪽 끝 버튼이라 결과 패널에 가려질 수 있어 직접 누름)
  for (let i = 0; i < 20 && !(await pg.evaluate('document.querySelectorAll(\'#certTable tbody tr\').length >= 2')); i++) await sleep(150);
  await sleep(1200);
  await type('#certTable tbody tr:nth-child(2) input[name="cert_name[]"]', '컴퓨터활용능력 1급');
  await click('#btnTempSave');
  await sleep(1000);
  const third = (await storage()).profiles[after.activeProfileId].data;
  check('두 번째 지원서: 새 자격증 추가 (기존 + 새것)', third.certificates.map((c) => c.name), ['정보처리기사', '컴퓨터활용능력 1급']);
  check('두 번째 지원서: 학력·경력은 그대로 1개', [third.education.length, third.careers.length], [1, 1]);

  // 팝업·프로필 편집 화면 (빈 프로필로 처음 열 때)
  if (SHOTS) {
    for (const [path, name, h] of [['popup/popup.html', 'e2e-3-popup.png', 600], ['options/options.html', 'e2e-4-options.png', 900]]) {
      await pg.send('Emulation.setDeviceMetricsOverride', { width: path.startsWith('popup') ? 380 : 1280, height: h, deviceScaleFactor: 1, mobile: false });
      await pg.send('Page.navigate', { url: `chrome-extension://${extId}/${path}` });
      await sleep(1200);
      const s = await pg.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(SHOTS, name), Buffer.from(s.result.data, 'base64'));
    }
  }
  pg.ws.close();
  bg.ws.close();
} catch (e) {
  console.log('ERROR', e.message);
  results.push({ ok: false, name: e.message });
} finally {
  chrome.kill();
  await sleep(600);
  try { rmSync(profileDir, { recursive: true, force: true }); } catch (e) { /* noop */ }
}
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - bad}/${results.length} 통과`);
process.exit(bad ? 1 : 0);
