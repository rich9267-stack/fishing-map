// test254: v273 — 🖼 several photos → several catches (js/83): order, spots, joining photos of one fish, Fish ID for all, one spot/bait/audience for all,
// uploads through the phone's waiting list (js/06) with nothing doubled or lost when the signal drops, 30-photo limit, offline.
process.env.TZ = "America/New_York";
const { JSDOM } = require("jsdom");
require("fake-indexeddb/auto");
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
    w.eval(sun); w.indexedDB = indexedDB; w.structuredClone = structuredClone; w.URL.createObjectURL = () => "blob:x"; w.URL.revokeObjectURL = () => {}; w.requestAnimationFrame = f => setTimeout(f, 0); w.requestAnimationFrame.x = 1; w.Element.prototype.scrollIntoView = () => {};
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
  const w = await open(false, "9999"), $ = id => w.document.getElementById(id), ev = s => w.eval(s);
  const day = new Date(Date.now() - 3 * 3600000), at = m => new Date(+day + m * 60000);
  // photos: b is older than a; c has no details at all; d is a second photo of a's fish; e was taken far from any spot
  w.__info = { a: { when: at(30), lat: 26.2571, lng: -80.0811 }, b: { when: at(0), lat: 26.2571, lng: -80.0811 }, c: {}, d: { when: at(31), lat: 26.2571, lng: -80.0811 }, e: { when: at(60), lat: 26.6, lng: -80.04 } };
  ev(`photoInfo = async f => window.__info[f.name] || {}; compressImage = async f => { if (f.name === "broken") throw new Error("bad"); return "pic-" + f.name; };
    window.__up = []; window.__failPic = 0; uploadPhoto = async (f, spot, id, info, quiet) => { if (window.__failPic-- > 0) throw new Error("Failed to fetch"); window.__up.push({ spot, id }); };
    conditionsFor = async () => ({}); File = function (p, n) { this.p = p; };`);
  ev('db.functions = { invoke: async (n, o) => { (window.__ids = window.__ids || []).push(o.body); return window.__ids.length > 2 ? { data: null, error: { message: "Daily limit reached" } } : { data: { fish_visible: true, suggestions: [{ name: "Tarpon", confidence: "high" }] }, error: null }; } }; photoB64 = async b => "b64";');
  const pick = async names => { const inp = $("qc-file"); Object.defineProperty(inp, "files", { value: names.map(name => ({ name })), configurable: true }); inp.dispatchEvent(new w.Event("change")); await wait(500); };
  const cards = () => [...$("bc-list").children], set = (n, v, e) => { n.value = v; n.dispatchEvent(new w.Event(e || "input", { bubbles: true })); };
  const btn = (card, sel) => card.querySelector(sel);

  ok($("qc-file").multiple, "Gallery lets you pick several photos");
  ok(!ev("!!lazyDone.batch"), "the batch screen's code isn't loaded at start");
  ev("openQuickCatch()"); await pick(["a"]);
  ok(!$("qc-review").hidden && !$("bc"), "one photo: the usual Quick catch screen");
  ev("closeQuickCatch(); openQuickCatch()"); await pick(["a", "b", "c", "d", "e", "broken"]);
  ok($("qc").hidden && !$("bc").hidden && cards().length === 5, "several photos: one card per photo (" + cards().length + ")");
  ok(/1 photo couldn't be read/.test($("bc-note").textContent) && /no location/.test($("bc-note").textContent), "says one couldn't be read and some have no location");
  const m = () => ev("bc.rows.map(r => ({ s: r.spot, sp: r.species, n: r.parts.length, t: +r.when, no: r.noTime }))");
  let r = m();
  ok(r[0].t === +at(0) && r[1].t === +at(30), "oldest first, times from the photos");
  ok(r[0].s === "s1" && r.filter(x => x.no).length === 1 && r.find(x => x.no).s === "", "spot found from the photo; the one with no details is left to pick");
  ok(r.find(x => x.t === +at(60)).s === "__new", "far from any saved spot: a new spot there");
  // join d onto a, split it, join again
  btn(cards()[2], ".bc-join").click();
  ok(cards().length === 4 && m()[1].n === 2, "Same fish as above joins two photos");
  btn(cards()[1], ".bc-split").click(); ok(cards().length === 5, "…and can be split again"); btn(cards()[2], ".bc-join").click();
  // save with gaps
  $("bc-save").click(); await wait(50);
  ok(/4 fish still need/.test($("bc-msg").textContent) && w.document.querySelectorAll(".bc-miss").length === 4 && !w.__ins.some(x => x.t === "catches"), "won't save until every fish has a species and spot");
  // typed first, then Fish ID for the rest, stopped by the daily limit
  set(btn(cards()[0], ".bc-species"), "Snook");
  $("bc-id").click(); await wait(300);
  r = m();
  ok(r[0].sp === "Snook" && r[1].sp === "Tarpon" && r[2].sp === "Tarpon" && r[3].sp === "" && /Daily limit/.test($("bc-id-msg").textContent), "Identify all fills the rest, keeps yours, says why it stopped");
  ok(/Check it/.test(cards()[1].textContent), "…and marks each guess to check");
  // choices for all
  set($("bc-spot"), "s1", "change"); ok(m().every(x => x.s === "s1"), "one spot for all");
  const fourth = cards()[3]; [...fourth.querySelectorAll(".fchip")].find(c => c.textContent === "Tarpon").click();
  set($("bc-vis"), "private", "change"); set($("bc-bait"), "Shrimp");
  ok(m()[3].sp === "Tarpon" && !w.document.querySelector(".bc-miss"), "a species chip works and clears the outline");
  // first photo upload loses signal: nothing doubled, everything arrives on the retry
  ev("window.__failPic = 1"); $("bc-save").click(); await wait(1200);
  ok($("bc").hidden && !$("pending-bar").hidden && w.__ins.filter(x => x.t === "catches").length === 1, "signal drops mid-way: screen closes, the rest wait on the phone");
  await ev("flushQueue()"); await wait(500);
  const c = w.__ins.filter(x => x.t === "catches").map(x => x.row);
  ok(c.length === 4, "after the retry: 4 catches, none doubled (" + c.length + ")");
  ok(w.eval("__up.length") === 5 && $("pending-bar").hidden, "all 5 photos uploaded, nothing left waiting");
  ok(c.every(x => x.visibility === "private" && x.bait === "Shrimp" && x.spot_id === "s1") && c.some(x => x.caught_at === at(0).toISOString() && x.species === "Snook"), "who can see, bait, spot and time are saved");
  ok(c.every(x => !x.session_id) && !w.__ups.some(x => x.t === "sessions"), "box not ticked: no trip made");
  // 🎣 save as a trip: a and e an hour apart = one outing; f (6 h earlier) = another; c has no time
  w.__info.f = { when: at(-360), lat: 26.2571, lng: -80.0811 }; w.__info.g = { when: at(-300), lat: 26.2571, lng: -80.0811 };
  ev("weatherAt = async () => ({ windMph: 9, trend: 'rising' }); tideStageAt = async () => 'incoming'; waterTempAt = async () => ({ f: 76 });");
  ev("openQuickCatch()"); await pick(["a", "b", "c", "f", "g"]);
  ok(!$("bc-trip").hidden && !$("bc-trip-on").checked && $("bc-trip-list").hidden, "trip box offered, off at first");
  $("bc-trip-on").checked = true; $("bc-trip-on").dispatchEvent(new w.Event("change"));
  const outsN = () => $("bc-trip-list").querySelectorAll(".bc-outing").length;
  ok(outsN() === 2 && /no time aren't part/.test($("bc-trip-list").textContent), "fish hours apart = two trips; no-time fish left out");
  set($("bc-spot"), "s1", "change"); cards().forEach(k => set(btn(k, ".bc-species"), "Mullet"));
  const lv = d => ev("localInputValue")(new w.Date(+d));
  set($("bc-trip-start-1"), lv(at(10)), "change"); $("bc-save").click(); await wait(50);
  ok(!$("bc").hidden && /cover all its fish/.test($("bc-msg").textContent), "a trip that starts after its first fish is stopped");
  set($("bc-trip-start-1"), lv(at(-45)), "change"); w.__ins.length = 0; w.__ups.length = 0;
  $("bc-save").click(); await wait(2500);
  const ss = w.__ups.filter(x => x.t === "sessions").map(x => x.row), cs = w.__ins.filter(x => x.t === "catches").map(x => x.row);
  ok(ss.length === 2 && ss.every(x => x.spot_id === "s1" && x.ended_at && x.fish === 2 && x.created_by === ME), "two finished trips saved, 2 fish each (" + ss.length + ")");
  const s2 = ss.find(x => Math.abs(new Date(x.started_at) - at(-45)) < 60000);
  ok(s2 && s2.hours.length === 1 && s2.hours[0].mph === 9 && s2.hours[0].tide === "incoming", "typed start time kept, with that hour's own conditions");
  ok(cs.length === 5 && cs.filter(x => x.session_id === s2.id).length === 2 && cs.filter(x => !x.session_id).length === 1, "each fish linked to its trip, the no-time one isn't");
  // a trip that already covers the photos is reused; the choice is remembered
  w.__ups.length = 0; w.__ins.length = 0;
  ev(`sessionsBySpot = { s1: [{ id: "old", spot_id: "s1", created_by: "${ME}", started_at: "${at(-10).toISOString()}", ended_at: "${at(90).toISOString()}" }] }`);
  ev("openQuickCatch()"); await pick(["a", "b"]);
  ok($("bc-trip-on").checked && /already have a trip/.test($("bc-trip-list").textContent), "choice remembered; an existing trip is found");
  set($("bc-spot"), "s1", "change"); cards().forEach(k => set(btn(k, ".bc-species"), "Mullet")); $("bc-save").click(); await wait(1200);
  ok(!w.__ups.some(x => x.t === "sessions") && w.__ins.filter(x => x.t === "catches" && x.row.session_id === "old").length === 2, "fish join it, no second trip");
  $("bc-trip-on").checked = false; $("bc-trip-on").dispatchEvent(new w.Event("change"));
  // closing asks first
  ev("openQuickCatch()"); await pick(["a", "b"]); w.confirm = () => false; $("bc-close").click(); await wait(50);
  ok(!$("bc").hidden, "Close asks before throwing the list away"); w.confirm = () => true; $("bc-close").click(); await wait(50); ok($("bc").hidden, "…then closes");
  // over 30, offline
  Object.defineProperty(w.navigator, "onLine", { value: false, configurable: true });
  await pick(Array.from({ length: 32 }, (x, i) => "p" + i)); await wait(300);
  ok(cards().length === 30 && /first 30/.test($("bc-note").textContent), "30 at most, and says so");
  set($("bc-spot"), "s1", "change"); cards().forEach(k => set(btn(k, ".bc-species"), "Mullet"));
  const before = w.__ins.length; $("bc-save").click(); await wait(800);
  ok((await ev("queueAll()")).length === 30 && w.__ins.length === before, "no signal: all 30 kept on the phone");
  console.log(bad ? `${bad} FAILED` : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("FAIL crashed", e); process.exit(1); });
