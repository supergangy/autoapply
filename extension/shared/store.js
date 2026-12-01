/**
 * 프로필 저장소 (여러 프로필 + 지금 쓰는 프로필). 팝업·프로필 편집·페이지(content)·백그라운드 공용.
 *
 * chrome.storage.local:
 *   profiles        { [id]: { name, data, updatedAt } }
 *   activeProfileId 지금 쓰는 프로필 id
 *   settings        { autoRun, autoSave } — 자동 실행·자동 저장 켜기/끄기
 *   (예전 버전의 'profile' 하나짜리는 처음 읽을 때 '기본 프로필'로 옮김)
 */
(function (g) {
  'use strict';
  const AA = (g.AutoApply = g.AutoApply || {});
  if (AA.store) return;

  const S = () => chrome.storage.local;
  const now = () => new Date().toISOString();
  const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const blank = () => (AA.emptyProfile ? AA.emptyProfile() : {});

  /** 저장된 상태 읽기 (없으면 만들고, 예전 'profile'은 옮김) → { profiles, activeId } */
  async function load() {
    const r = await S().get(['profiles', 'activeProfileId', 'profile']);
    let profiles = r.profiles && typeof r.profiles === 'object' ? r.profiles : null;
    let activeId = r.activeProfileId;
    let changed = false;
    if (!profiles || !Object.keys(profiles).length) {
      // 처음 만들 때는 정해진 id — 팝업·백그라운드·페이지가 동시에 옮겨도 같은 결과(프로필이 둘로 갈라지지 않게)
      const id = 'default';
      profiles = { [id]: { name: '기본 프로필', data: r.profile && typeof r.profile === 'object' ? r.profile : blank(), updatedAt: now() } };
      activeId = id;
      changed = true;
    }
    if (!activeId || !profiles[activeId]) { activeId = Object.keys(profiles)[0]; changed = true; }
    if (changed) {
      await S().set({ profiles, activeProfileId: activeId });
      if (r.profile) await S().remove('profile');
    }
    return { profiles, activeId };
  }

  /** 프로필 목록 [{ id, name, active, updatedAt }] (만든 순서) */
  async function list() {
    const { profiles, activeId } = await load();
    return Object.entries(profiles).map(([id, p]) => ({ id, name: p.name, active: id === activeId, updatedAt: p.updatedAt }));
  }

  /** 지금 쓰는 프로필 → { id, name, data } */
  async function active() {
    const { profiles, activeId } = await load();
    const p = profiles[activeId];
    return { id: activeId, name: p.name, data: p.data || blank() };
  }

  /** 프로필 내용 저장 (id 없으면 지금 쓰는 프로필). 다른 프로필은 건드리지 않음 */
  async function saveData(data, id) {
    const { profiles, activeId } = await load();
    const pid = id || activeId;
    if (!profiles[pid]) throw new Error('프로필을 찾을 수 없어요');
    profiles[pid] = Object.assign({}, profiles[pid], { data, updatedAt: now() });
    await S().set({ profiles });
    return pid;
  }

  async function setActive(id) {
    const { profiles } = await load();
    if (!profiles[id]) throw new Error('프로필을 찾을 수 없어요');
    await S().set({ activeProfileId: id });
    return { id, name: profiles[id].name, data: profiles[id].data || blank() };
  }

  /** 새 프로필 (data 없으면 빈 프로필) → id. makeActive면 바로 전환 */
  async function create(name, data, makeActive) {
    const { profiles } = await load();
    const id = newId();
    profiles[id] = { name: String(name || '새 프로필').trim() || '새 프로필', data: data ? JSON.parse(JSON.stringify(data)) : blank(), updatedAt: now() };
    await S().set(makeActive ? { profiles, activeProfileId: id } : { profiles });
    return id;
  }

  async function rename(id, name) {
    const { profiles } = await load();
    if (!profiles[id]) return;
    profiles[id].name = String(name || '').trim() || profiles[id].name;
    await S().set({ profiles });
  }

  /** 삭제 (마지막 하나는 못 지움). 지금 쓰던 걸 지우면 남은 첫 프로필로 */
  async function remove(id) {
    const { profiles, activeId } = await load();
    if (!profiles[id] || Object.keys(profiles).length <= 1) return false;
    delete profiles[id];
    const next = activeId === id ? Object.keys(profiles)[0] : activeId;
    await S().set({ profiles, activeProfileId: next });
    return true;
  }

  async function getSettings() {
    const { settings } = await S().get('settings');
    const def = (AA.rules && AA.rules.DEFAULT_SETTINGS) || { autoRun: true, autoSave: true };
    return Object.assign({}, def, settings || {});
  }

  async function setSettings(patch) {
    const cur = await getSettings();
    const next = Object.assign({}, cur, patch || {});
    await S().set({ settings: next });
    return next;
  }

  AA.store = { load, list, active, saveData, setActive, create, rename, remove, getSettings, setSettings };
})(typeof self !== 'undefined' ? self : globalThis);
