// A pretend backend for trying the app locally: open http://localhost:8123/?demo
// It keeps data in this browser and syncs between tabs. Never used on the live site.
const KEY = "ssn-demo";
const load = () => JSON.parse(localStorage.getItem(KEY)) ?? { ex: {}, claimed: false };
const watchers = new Set();
const ping = () => watchers.forEach((w) => w());
addEventListener("storage", (e) => { if (e.key === KEY) ping(); });

async function change(fn) {
  const data = load();
  fn(data);
  localStorage.setItem(KEY, JSON.stringify(data));
  ping();
}
function watch(pick, cb) {
  let last;
  const run = () => {
    const value = pick(load()) ?? null;
    const json = JSON.stringify(value);
    if (json !== last) { last = json; cb(value); }
  };
  watchers.add(run);
  queueMicrotask(run);
  return () => watchers.delete(run);
}
const mustBeOpen = (x) => { if (x?.status !== "open") throw Object.assign(new Error("closed"), { code: "permission-denied" }); };
const list = (map) => Object.entries(map ?? {}).map(([id, v]) => ({ id, ...v }));
const byJoin = (a, b) => a.joinedAt - b.joinedAt;

let adminCb;
const tellAdmin = () => adminCb?.(sessionStorage.demoIn
  ? { signedIn: true, role: load().claimed ? "admin" : "claimable" } : { signedIn: false });
export const onAdmin = (cb) => { adminCb = cb; queueMicrotask(tellAdmin); };
export const signIn = async () => { sessionStorage.demoIn = "1"; tellAdmin(); };
export const signOut = async () => { sessionStorage.removeItem("demoIn"); tellAdmin(); };
export const claim = () => change((d) => { d.claimed = true; });

export const watchExchanges = (cb) => watch((d) =>
  Object.entries(d.ex).map(([id, x]) => ({ id, ...x.info })).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)), cb);
export const createExchange = (id, name) => change((d) => {
  d.ex[id] = { info: { name, message: "", status: "open", names: [], drawId: null, createdAt: Date.now() }, settings: { couples: [], adminToken: null }, players: {}, matches: {} };
});
export const watchExchange = (id, cb) => watch((d) => d.ex[id]?.info, cb);
export const updateExchange = (id, patch) => change((d) => Object.assign(d.ex[id].info, patch));
export const watchSettings = (id, cb) => watch((d) => d.ex[id]?.settings, cb);
export const updateSettings = (id, patch) => change((d) => Object.assign(d.ex[id].settings, patch));
export const watchPlayers = (id, cb) => watch((d) => list(d.ex[id]?.players).sort(byJoin), cb);
export const getPlayers = async (id) => list(load().ex[id].players).sort(byJoin);
export const watchPlayer = (id, token, cb) => watch((d) => d.ex[id]?.players[token], cb);
export const addPlayer = (id, token, { name, interests }) => change((d) => {
  mustBeOpen(d.ex[id]?.info);
  d.ex[id].players[token] = { name, interests, joinedAt: Date.now() };
});
export const editPlayer = (id, token, { name, interests }) => change((d) => {
  mustBeOpen(d.ex[id]?.info);
  Object.assign(d.ex[id].players[token], { name, interests });
});
export const removePlayer = (id, token, patch) => change((d) => {
  delete d.ex[id].players[token];
  Object.assign(d.ex[id].settings, patch);
});
export const getMatch = async (id, token) => load().ex[id]?.matches[token] ?? null;
export const getMatches = async (id) => list(load().ex[id].matches);
export const saveDraw = (id, pairs, drawId) => change((d) => {
  for (const { from, name, interests } of pairs) d.ex[id].matches[from] = { name, interests };
  Object.assign(d.ex[id].info, { status: "drawn", drawId });
});
export const reopen = (id) => change((d) => {
  d.ex[id].matches = {};
  Object.assign(d.ex[id].info, { status: "open", drawId: null, names: [] });
});
