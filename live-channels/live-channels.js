/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "live-channels",
  "name": "24/7 Live Channels",
  "version": "2.0.0",
  "author": "JAKPLYN",
  "category": "live",
  "description": "Builds 24/7 genre, decade and TV channels from your own library, with a fixed 48-hour schedule that is rebuilt every day.",
  "permissions": { "library": true },
  "settings": [
    { "key": "minItems", "label": "Minimum Titles per Channel", "type": "int", "default": 2, "description": "Skip channels with fewer matching titles." }
  ],
  "jobs": [
    { "id": "refresh", "name": "Refresh Live Channels Schedule", "description": "Builds the next 48 hours for every channel from the current library.", "intervalMinutes": 1440, "enabled": true }
  ]
}
*/

var SCHEDULE = "schedule.json";
var HOURS = 48;

function hasGenre(m, targets) {
  var gs = m.genres || [];
  for (var i = 0; i < gs.length; i++) {
    var g = String(gs[i]).toLowerCase();
    for (var j = 0; j < targets.length; j++) if (g.indexOf(targets[j]) >= 0) return true;
  }
  return false;
}

function isKidRated(m) {
  var r = String(m.contentRating || "").trim().toUpperCase();
  return ["G", "PG", "TV-Y", "TV-Y7", "TV-G", "TV-PG"].indexOf(r) >= 0 || hasGenre(m, ["family", "kids"]);
}

function movie(genres) {
  return function (m) { return m.kind === "movie" && hasGenre(m, genres); };
}

function decade(from) {
  return function (m) { return m.kind === "movie" && m.year >= from && m.year <= from + 9; };
}

var SPECS = [
  { number: 101, id: "action", name: "Action", category: "Movies", match: movie(["action"]) },
  { number: 102, id: "comedy", name: "Comedy", category: "Movies", match: movie(["comedy"]) },
  { number: 103, id: "scifi", name: "Sci-Fi", category: "Movies", match: movie(["sci-fi", "science fiction"]) },
  { number: 104, id: "horror", name: "Horror", category: "Movies", match: movie(["horror"]) },
  { number: 105, id: "thriller", name: "Thriller & Crime", category: "Movies", match: movie(["thriller", "crime"]) },
  { number: 106, id: "drama", name: "Drama", category: "Movies", match: movie(["drama"]) },
  { number: 107, id: "family", name: "Family & Kids", category: "Movies", kidSafe: true, match: function (m) { return m.kind === "movie" && isKidRated(m); } },
  { number: 108, id: "docs", name: "Documentaries", category: "Movies", match: movie(["documentary"]) },
  { number: 201, id: "80s", name: "80s Movies", category: "Decades", match: decade(1980) },
  { number: 202, id: "90s", name: "90s Movies", category: "Decades", match: decade(1990) },
  { number: 203, id: "2000s", name: "2000s Movies", category: "Decades", match: decade(2000) },
  { number: 301, id: "tv-all", name: "24/7 TV Classics", category: "TV", match: function (m) { return m.kind === "episode"; } }
];

// A small seeded generator, so a seed always gives the same order.
function rng(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, seed) {
  var r = rng(seed);
  for (var i = list.length - 1; i > 0; i--) {
    var j = Math.floor(r() * (i + 1));
    var t = list[i]; list[i] = list[j]; list[j] = t;
  }
}

function loadMedia() {
  var out = [];
  var kinds = ["movie", "episode"];
  for (var k = 0; k < kinds.length; k++) {
    for (var offset = 0; ; ) {
      var page = jakplyn.library.items({ kind: kinds[k], limit: 200, offset: offset });
      if (page.items.length === 0) break;
      for (var i = 0; i < page.items.length; i++) {
        var it = page.items[i];
        if (it.filePath) out.push(it);
      }
      offset += page.items.length;
    }
  }
  return out;
}

function readSchedule() {
  if (!jakplyn.files.exists(SCHEDULE)) return null;
  try {
    return JSON.parse(jakplyn.files.readText(SCHEDULE));
  } catch (e) {
    return null;
  }
}

function build(reshuffle) {
  var media = loadMedia();
  var old = readSchedule();
  var seed = old && old.seed && !reshuffle ? old.seed : Math.floor(Math.random() * 2147483647) + 1;
  var minItems = Math.max(1, Math.floor(Number(jakplyn.settings().minItems)) || 2);
  var now = new Date();
  var dayStart = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 1000);
  var horizon = dayStart + HOURS * 3600;
  var channels = [];
  for (var s = 0; s < SPECS.length; s++) {
    var sp = SPECS[s];
    var pool = media.filter(sp.match);
    if (pool.length < minItems) continue;
    shuffle(pool, seed + sp.number * 7919);
    var slots = [];
    for (var cursor = dayStart, i = 0; cursor < horizon; i++) {
      var m = pool[i % pool.length];
      var dur = m.runtimeSec;
      if (!(dur >= 300)) dur = m.kind === "episode" ? 42 * 60 : 105 * 60;
      slots.push({
        itemId: m.id, title: m.title, year: m.year || 0, kind: m.kind,
        startUnix: cursor, endUnix: cursor + dur, durationSec: dur,
        hasBackdrop: !!m.hasBackdrop, hasPoster: !!m.hasPoster
      });
      cursor += dur;
    }
    channels.push({ number: sp.number, id: sp.id, name: sp.name, category: sp.category, kidSafe: !!sp.kidSafe, titleCount: pool.length, slots: slots });
  }
  var sched = { seed: seed, builtAt: new Date().toISOString(), horizonUnix: horizon, channels: channels };
  jakplyn.files.writeText(SCHEDULE, JSON.stringify(sched));
  return sched;
}

// The daily job keeps the schedule ahead; if it was off, the guide rebuilds with the same seed.
function current() {
  var sched = readSchedule();
  var now = Math.floor(Date.now() / 1000);
  if (!sched || !sched.horizonUnix || now > sched.horizonUnix - 3600) sched = build(false);
  return sched;
}

function channelSettings() {
  var cs = jakplyn.store.get("channelSettings") || {};
  return {
    channelsEnabled: cs.channelsEnabled !== false,
    newsEnabled: cs.newsEnabled !== false,
    hiddenChannels: cs.hiddenChannels || []
  };
}

function guide(kidOnly) {
  var cs = channelSettings();
  if (!cs.channelsEnabled) return { builtAt: "", channels: [] };
  var sched = current();
  var now = Math.floor(Date.now() / 1000);
  var out = [];
  for (var c = 0; c < sched.channels.length; c++) {
    var ch = sched.channels[c];
    if (cs.hiddenChannels.indexOf(ch.number) >= 0 || (kidOnly && !ch.kidSafe)) continue;
    var e = { number: ch.number, id: ch.id, name: ch.name, category: ch.category, kidSafe: ch.kidSafe, titleCount: ch.titleCount, nowPlaying: null, offsetSec: 0, remainingSec: 0 };
    for (var i = 0; i < ch.slots.length; i++) {
      var sl = ch.slots[i];
      if (now >= sl.startUnix && now < sl.endUnix) {
        e.nowPlaying = sl;
        e.offsetSec = now - sl.startUnix;
        e.remainingSec = sl.endUnix - now;
        if (i + 1 < ch.slots.length) e.upNext = ch.slots[i + 1];
        break;
      }
    }
    out.push(e);
  }
  return { builtAt: sched.builtAt, channels: out };
}

jakplyn.route("GET /guide", function (req) {
  return { json: guide(req.query.kidSafe === "1") };
});

jakplyn.route("GET /channel/{num}", function (req) {
  var num = parseInt(req.params.num, 10);
  if (!(num > 0)) return { status: 400, json: { error: "invalid channel number" } };
  var g = guide(false).channels;
  for (var i = 0; i < g.length; i++) if (g[i].number === num) return { json: g[i] };
  return { status: 404, json: { error: "channel not found" } };
});

jakplyn.route("POST /refresh", function () {
  var s = build(false);
  return { json: { channels: s.channels.length, builtAt: s.builtAt } };
}, { admin: true });

jakplyn.route("POST /reshuffle", function () {
  var s = build(true);
  return { json: { channels: s.channels.length, builtAt: s.builtAt } };
}, { admin: true });

// Every channel, hidden ones included, for the admin's channel manager.
jakplyn.route("GET /admin/channels", function () {
  var cs = channelSettings();
  var sched = current();
  var out = [];
  for (var i = 0; i < sched.channels.length; i++) {
    var ch = sched.channels[i];
    out.push({ number: ch.number, id: ch.id, name: ch.name, category: ch.category, kidSafe: ch.kidSafe, titleCount: ch.titleCount, hidden: cs.hiddenChannels.indexOf(ch.number) >= 0 });
  }
  return { json: { channels: out } };
}, { admin: true });

jakplyn.route("GET /admin/settings", function () {
  return { json: channelSettings() };
}, { admin: true });

jakplyn.route("PUT /admin/settings", function (req) {
  var b;
  try {
    b = JSON.parse(req.body || "{}") || {};
  } catch (e) {
    return { status: 400, json: { error: "invalid JSON" } };
  }
  var hidden = [];
  var list = Array.isArray(b.hiddenChannels) ? b.hiddenChannels : [];
  for (var i = 0; i < list.length && i < 500; i++) {
    var n = parseInt(list[i], 10);
    if (n > 0 && hidden.indexOf(n) < 0) hidden.push(n);
  }
  var cs = { channelsEnabled: b.channelsEnabled !== false, newsEnabled: b.newsEnabled !== false, hiddenChannels: hidden };
  jakplyn.store.set("channelSettings", cs);
  return { json: { saved: true, settings: cs } };
}, { admin: true });

jakplyn.job("refresh", function () {
  return "Scheduled " + build(false).channels.length + " channels";
});
