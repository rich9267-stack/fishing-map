// test253: v272 — 🐟 friend-catch alerts (setup/132): Settings tick box (on by default, saved as friend_catches), a tapped alert
// (?go=feed&catch=ID) opens the Feed on that catch, fetches it when this phone hasn't loaded it, and says so when it's no longer shared.
process.env.TZ = "America/New_York";
const { JSDOM } = require("jsdom");
const fs = require("fs"), path = require("path");
const sun = fs.readFileSync(require.resolve("suncalc"), "utf8");
const leaf = fs.readFileSync(require.resolve("leaflet/dist/leaflet.js"), "utf8");
const html = require("./load")();
const ME = "u-sam";
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

const SPOTS = [{ id: "s1", name: "Hillsboro Inlet", spot_type: "inlet", water_type: "saltwater", lat: 26.257, lng: -80.081, created_by: ME, visibility: "friends", added_by: "Sam" },
  { id: "s5", name: "Zed Reef", spot_type: "reef", water_type: "saltwater", lat: 26.40, lng: -80.00, created_by: "u3", visibility: "public", added_by: "Zed" }];
const STARTED = Date.now() - 2 * 3600000, LATER = Date.now() + 5 * 3600000;
let PLANS = [], RSVPS = [], SESSIONS = [], SUMS = [];
const ck = (id, sp, by) => ({ id, spot_id: sp, created_by: by, species: "Snook", how_many: 1, caught_at: new Date(Date.now() - 86400000).toISOString(), moon_phase: "full", tide_stage: "rising", pressure_trend: "steady", visibility: "friends" });
const CATCHES = [ck("c1", "s1", ME), ck("c2", "s1", ME), ck("c3", "s1", ME), ck("c4", "s5", "u3"), ck("c5", "s5", "u3"), ck("c6", "s5", "u3")];
const START = { member: { email: "sam@x.com", display_name: "Sam", is_admin: false, is_owner: false, status: "approved", terms_version: 1 }, me_extras: null, home_waters: null, get app_prefs() { return PREFS; },
  tutorials: [], unread: 0, blocks: [], follows: [], get notif_welcomed() { return WELCOMED; }, hidden_spots: [], licenses: [], shares: [], picks: [],
  friendships: [{ user_a: ME, user_b: "u3", status: "accepted", requested_by: ME }], friends_accepted: [{ user_a: ME, user_b: "u3" }], float_plans: [], tackle: [], tournaments: [], tournament_members: [], hall_of_fame: [],
  notifications: [], get trip_plans() { return PLANS; }, get trip_plan_rsvps() { return RSVPS; }, rules_ver: "v1" };

let PREFS = null, WELCOMED = { welcomed_at: "2026-01-01" };
async function open(withShare, localSeen) {
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.org/fishing-map/", beforeParse(w) {
    w.eval(sun); w.Element.prototype.scrollIntoView = () => {};
    const rows = t => t === "spots_visible" || t === "spots" ? SPOTS : t === "trip_plans" ? PLANS : t === "trip_plan_rsvps" ? RSVPS : t === "catches" ? CATCHES : t === "sessions" ? SESSIONS : [];
    const chain = t => { const p = () => Promise.resolve({ data: rows(t), error: null, count: 0 });
      const o = {}; ["eq", "is", "in", "or", "ilike", "gte", "lte", "gt", "lt", "neq", "order", "select", "not", "contains", "match", "filter", "overlaps", "limit"].forEach(k => { o[k] = () => o; });
      o.range = () => p(); o.single = () => Promise.resolve({ data: null, error: null }); o.maybeSingle = () => Promise.resolve({ data: t === "members" ? START.member : t === "trip_plans" ? PLANS[0] : null, error: null });
      o.then = (a, b) => p().then(a, b); return o; };
    w.supabase = { createClient: () => ({
      auth: { getSession: async () => ({ data: { session: { user: { id: ME, email: "sam@x.com", user_metadata: {} } } } }), onAuthStateChange: () => {}, signOut: async () => {} },
      rpc: async (fn, args) => { w.__rpc.push({ fn, args }); return fn === "past_trip_summaries" ? { data: SUMS, error: null } : fn === "trip_still_out" ? { data: { ...PLANS[0], back_by: new Date(Date.now() + 3600000).toISOString(), ended_at: args.p_answer === "done" ? new Date().toISOString() : null }, error: null } : fn === "ensure_profile" ? { data: { user_id: ME, handle: "sam", display_name: "Sam" }, error: null } : fn === "app_start" ? { data: JSON.parse(JSON.stringify(START)), error: null } : { data: null, error: null }; },
      channel: () => { const c = { on: () => c, subscribe: () => c }; return c; }, removeChannel: () => {},
      storage: { from: () => ({ createSignedUrls: async () => ({ data: [] }), createSignedUrl: async () => ({ data: null }), list: async () => ({ data: [] }) }) },
      from: t => ({ select: () => chain(t), delete: () => chain(t), insert: row => { w.__ins.push({ t, row }); const c = chain(t); c.select = () => c; c.single = () => Promise.resolve({ data: { id: "new1", ...row }, error: null }); return c; }, upsert: row => { w.__ups.push({ t, row: JSON.parse(JSON.stringify(row)) }); return Promise.resolve({ error: null }); }, update: () => chain(t) }) }) };
    w.fetch = async () => ({ ok: true, json: async () => ({ properties: {}, features: [], elements: [], results: [], items: [] }) });
    if (localSeen) w.localStorage.setItem("fm-wn", localSeen);
    w.__ups = []; w.__rpc = []; w.__ins = []; w.__shared = null; w.__copied = null;
    if (withShare) w.navigator.share = async o => { w.__shared = o; };
    Object.defineProperty(w.navigator, "clipboard", { value: { writeText: async s => { w.__copied = s; } }, configurable: true });
  }});
  const w = dom.window; w.scrollTo = () => {}; w.SVGSVGElement.prototype.createSVGRect = () => ({}); w.eval(leaf);
  await wait(4000);
  return w;
}
const vis = w => !w.document.getElementById("whatsnew").hidden;
const titles = w => [...w.document.querySelectorAll("#wn-body h3")].map(h => h.textContent);
const wnUps = w => w.__ups.filter(u => u.t === "app_prefs" && u.row.wn_seen);
(async () => {
  const w = await open(false, "9999"), $ = id => w.document.getElementById(id);
  // Settings switch
  ok($("push-p-fc") && /friend posts a fish/.test($("push-p-fc").closest("label").textContent), "Phone alerts has 🐟 Friends' catches");
  w.Notification = { permission: "granted" }; w.PushManager = function () {};
  const reg = { pushManager: { getSubscription: async () => ({ endpoint: "x" }) } };
  Object.defineProperty(w.navigator, "serviceWorker", { value: { ready: Promise.resolve(reg), getRegistration: async () => reg, addEventListener() {} }, configurable: true });
  await w.eval("pushRefresh()"); await wait(100);
  ok($("push-p-fc").checked, "on unless switched off");
  $("push-p-fc").checked = false; await w.eval("pushSavePrefs()");
  let u = w.__ups.filter(x => x.t === "notif_prefs" && "friend_catches" in x.row).pop();
  ok(u && u.row.friend_catches === false && u.row.social === true, "switching it off saves only that switch as off");
  // tap an alert for a catch already loaded
  w.eval('handleGo("?go=feed&catch=c5")'); await wait(400);
  let hit = w.document.querySelector("#feed-list .feed-hit");
  ok(!$("view-feed").hidden && hit && hit.dataset.catch === "c5", "tapped alert opens the Feed on that catch");
  // a catch posted after this phone loaded
  CATCHES.push({ ...ck("c9", "s5", "u3"), species: "Tarpon", caught_at: new Date().toISOString() });
  w.eval('showView("list"); handleGo("./?go=feed&catch=c9")'); await wait(1200);
  hit = w.document.querySelector("#feed-list .feed-hit");
  ok(hit && hit.dataset.catch === "c9" && /Tarpon/.test(hit.textContent), "a brand-new catch is fetched, then shown");
  // far down the list: Show more isn't needed
  for (let k = 0; k < 40; k++) CATCHES.push({ ...ck("m" + k, "s1", ME), caught_at: new Date(Date.now() - k * 60000).toISOString() });
  await w.eval("loadCatches()"); await wait(300);
  w.eval('handleGo("?go=feed&catch=c4")'); await wait(400);
  hit = w.document.querySelector("#feed-list .feed-hit");
  ok(hit && hit.dataset.catch === "c4", "a catch past the first 30 is shown too");
  // no longer shared
  w.eval('handleGo("?go=feed&catch=gone")'); await wait(1200);
  ok(/isn't shared any more/.test(w.document.body.textContent) && !$("view-feed").hidden, "made private / deleted: says so, Feed stays open");
  console.log(bad ? `${bad} FAILED` : "ALL OK"); process.exit(bad ? 1 : 0);
})();
