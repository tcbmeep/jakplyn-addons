/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "live-channels",
  "name": "24/7 Live Channels",
  "version": "2.4.0",
  "author": "JAKPLYN",
  "category": "live",
  "description": "Builds 24/7 genre, decade, TV genre, science and nature channels from your own library, with a fixed 48-hour schedule that is rebuilt every day.",
  "permissions": { "library": true },
  "settings": [
    { "key": "minItems", "label": "Minimum Titles per Channel", "type": "int", "default": 2, "description": "Skip channels with fewer matching titles." }
  ],
  "jobs": [
    { "id": "refresh", "name": "Refresh Live Channels Schedule", "description": "Builds the next 48 hours for every channel from the current library.", "intervalMinutes": 1440, "enabled": true }
  ]
}
*/

var INDEX = "channels.json";
// Before 2.1.1 the whole schedule was one file; a new name leaves an older version nothing to misread.
var LEGACY = "schedule.json";
var SLOTS = "slots";
var HOURS = 48;
var loaded = null;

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

function genreSet(m) {
  var out = {};
  var gs = m.genres || [];
  for (var i = 0; i < gs.length; i++) out[String(gs[i]).toLowerCase()] = true;
  return out;
}

var KID_LOW = ["", "G", "PG", "TV-Y", "TV-Y7", "TV-G", "TV-PG"];
var NOT_FOR_KIDS = ["crime", "horror", "thriller", "reality", "game show", "documentary", "talk show", "news", "soap", "food"];

// A rating of TV-PG says a show is fine for families to watch, not that it is made for children:
// Perry Mason is TV-PG. A show is for kids when it is rated for them, labelled for them, or is a
// family show rated G or animated, and is not one of the grown-up genres.
function isKidsShow(m) {
  var r = String(m.contentRating || "").trim().toUpperCase();
  if (r === "TV-Y" || r === "TV-Y7") return true;
  if (KID_LOW.indexOf(r) < 0) return false;
  var g = genreSet(m);
  if (g.children || g.kids) return true;
  for (var i = 0; i < NOT_FOR_KIDS.length; i++) if (g[NOT_FOR_KIDS[i]]) return false;
  return !!g.family && (r === "TV-G" || r === "G" || !!g.animation);
}

// Keywords are whole phrases ("nature documentary"), so they are compared whole: a part would let
// "nature versus nurture" into a wildlife channel.
function hasKeyword(m, words) {
  var ks = m.keywords || [];
  for (var i = 0; i < ks.length; i++) if (words.indexOf(String(ks[i]).toLowerCase()) >= 0) return true;
  return false;
}

function documentary(m, excluded) {
  if (m.kind !== "movie" && m.kind !== "episode") return false;
  var g = genreSet(m);
  if (!g.documentary) return false;
  for (var i = 0; i < excluded.length; i++) if (g[excluded[i]]) return false;
  return true;
}

var SCIENCE_KEYWORDS = ["science and technology documentary", "science documentary", "science", "technology", "space exploration", "astronomy", "astrophysics", "physics", "chemistry", "biology", "engineering", "invention", "mars the planet", "outer space", "nasa"];
var SCIENCE_WORDS = ["science", "scientific", "engineer", "technolog", "physics", "astronom", "manufactur", "invention", "nasa"];
var NATURE_KEYWORDS = ["nature documentary", "wildlife documentary", "wildlife", "animal", "animals", "animal behavior", "zoology", "dinosaur", "marine life", "natural history", "safari"];
var NATURE_WORDS = ["wildlife", "animal", "species", "dinosaur", "natural world"];

function isScience(m) {
  return documentary(m, ["crime", "horror", "talk show", "game show", "fantasy"]) && (hasKeyword(m, SCIENCE_KEYWORDS) || mentions(m, SCIENCE_WORDS));
}

function isNature(m) {
  return documentary(m, ["crime", "horror", "talk show", "game show", "fantasy", "science fiction"]) && (hasKeyword(m, NATURE_KEYWORDS) || mentions(m, NATURE_WORDS));
}

function movie(genres) {
  return function (m) { return m.kind === "movie" && hasGenre(m, genres); };
}

function tv(genres) {
  return function (m) { return m.kind === "episode" && hasGenre(m, genres); };
}

function decade(from) {
  return function (m) { return m.kind === "movie" && m.year >= from && m.year <= from + 9; };
}

// An episode is read with its series' plot, which says what the show is about.
function mentions(m, words) {
  var text = (String(m.title || "") + " " + String(m.overview || "")).toLowerCase();
  if (m.art) text += " " + String(m.art.overview || "").toLowerCase();
  for (var i = 0; i < words.length; i++) if (text.indexOf(words[i]) >= 0) return true;
  return false;
}

function inMonths(months) {
  return function () { return months.indexOf(new Date().getMonth() + 1) >= 0; };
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
  { number: 109, id: "adventure", name: "Adventure", category: "Movies", match: movie(["adventure"]) },
  { number: 110, id: "animation", name: "Animated Movies", category: "Movies", kidSafe: true, match: function (m) { return m.kind === "movie" && hasGenre(m, ["animation"]) && isKidRated(m); } },
  { number: 111, id: "romance", name: "Romance", category: "Movies", match: movie(["romance"]) },
  { number: 112, id: "fantasy", name: "Fantasy", category: "Movies", match: movie(["fantasy"]) },
  { number: 113, id: "mystery", name: "Mystery", category: "Movies", match: movie(["mystery"]) },
  { number: 114, id: "war-western", name: "War & Westerns", category: "Movies", match: movie(["war", "western"]) },
  { number: 115, id: "music", name: "Music & Musicals", category: "Movies", match: movie(["music"]) },
  { number: 116, id: "history", name: "History", category: "Movies", match: movie(["history"]) },
  { number: 117, id: "date-night", name: "Date Night", category: "Movies", match: function (m) { return m.kind === "movie" && hasGenre(m, ["romance"]) && hasGenre(m, ["comedy"]); } },
  { number: 118, id: "quick", name: "Under 90 Minutes", category: "Movies", match: function (m) { return m.kind === "movie" && m.runtimeSec >= 3600 && m.runtimeSec <= 5400; } },
  { number: 119, id: "epics", name: "Epics", category: "Movies", match: function (m) { return m.kind === "movie" && m.runtimeSec >= 9000; } },
  { number: 120, id: "christmas", name: "Christmas Movies", category: "Movies", when: inMonths([11, 12]), match: function (m) { return m.kind === "movie" && mentions(m, ["christmas", "santa claus", "xmas"]); } },
  { number: 121, id: "halloween", name: "Halloween Frights", category: "Movies", when: inMonths([10]), match: function (m) { return m.kind === "movie" && (hasGenre(m, ["horror"]) || mentions(m, ["halloween"])); } },
  { number: 200, id: "classics", name: "Classics (before 1970)", category: "Decades", match: function (m) { return m.kind === "movie" && m.year > 0 && m.year < 1970; } },
  { number: 201, id: "80s", name: "80s Movies", category: "Decades", match: decade(1980) },
  { number: 202, id: "90s", name: "90s Movies", category: "Decades", match: decade(1990) },
  { number: 203, id: "2000s", name: "2000s Movies", category: "Decades", match: decade(2000) },
  { number: 204, id: "2010s", name: "2010s Movies", category: "Decades", match: decade(2010) },
  { number: 205, id: "2020s", name: "2020s Movies", category: "Decades", match: decade(2020) },
  { number: 206, id: "70s", name: "70s Movies", category: "Decades", match: decade(1970) },
  { number: 301, id: "tv-all", name: "24/7 TV Classics", category: "TV", match: function (m) { return m.kind === "episode"; } },
  { number: 302, id: "tv-comedy", name: "Sitcoms", category: "TV", match: tv(["comedy"]) },
  { number: 303, id: "tv-drama", name: "TV Drama", category: "TV", match: tv(["drama"]) },
  { number: 304, id: "tv-crime", name: "Crime & Mystery TV", category: "TV", match: tv(["crime", "mystery"]) },
  { number: 305, id: "tv-scifi", name: "Sci-Fi & Fantasy TV", category: "TV", match: tv(["sci-fi", "science fiction", "fantasy"]) },
  { number: 306, id: "tv-animation", name: "Cartoons", category: "TV", match: tv(["animation"]) },
  { number: 307, id: "tv-kids", name: "Kids TV", category: "TV", kidSafe: true, minSeries: 3, match: function (m) { return m.kind === "episode" && isKidsShow(m); } },
  { number: 308, id: "tv-reality", name: "Reality & Documentary TV", category: "TV", match: tv(["reality", "documentary"]) },
  { number: 309, id: "tv-action", name: "Action & Adventure TV", category: "TV", match: tv(["action", "adventure"]) },
  { number: 310, id: "tv-reality-only", name: "Reality TV", category: "TV", match: tv(["reality"]) },
  { number: 311, id: "tv-docuseries", name: "Docuseries", category: "TV", match: tv(["documentary"]) },
  { number: 312, id: "tv-thriller", name: "Thriller & Suspense TV", category: "TV", match: tv(["thriller", "suspense"]) },
  { number: 313, id: "tv-horror", name: "Horror & Paranormal TV", category: "TV", match: tv(["horror", "paranormal"]) },
  { number: 314, id: "tv-history", name: "History TV", category: "TV", match: tv(["history"]) },
  { number: 315, id: "tv-game-shows", name: "Game Shows & Competitions", category: "TV", match: tv(["game show", "competition"]) },
  { number: 316, id: "tv-adult-animation", name: "Animation for Grown-Ups", category: "TV", match: function (m) { return m.kind === "episode" && hasGenre(m, ["animation"]) && !isKidRated(m); } },
  { number: 317, id: "tv-lifestyle", name: "Food, Travel & Home", category: "TV", match: tv(["food", "travel", "home and garden", "cooking"]) },
  { number: 318, id: "tv-western-war", name: "Westerns & War TV", category: "TV", match: tv(["western", "war"]) },
  { number: 401, id: "science", name: "Science & Tech", category: "Science & Nature", match: isScience },
  { number: 402, id: "nature", name: "Animals & Nature", category: "Science & Nature", match: isNature }
];

// A TV channel needs this many different series (films count one each), so a small library never
// gets a channel of one show. Kids TV asks fewer: few libraries hold many children's shows.
var MIN_SERIES = 5;

function seriesCount(pool) {
  var seen = {}, n = 0;
  for (var i = 0; i < pool.length; i++) {
    var id = pool[i].seriesId || pool[i].id;
    if (!seen[id]) { seen[id] = true; n++; }
  }
  return n;
}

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

function loadKind(kind, each) {
  for (var offset = 0; ; ) {
    var page = jakplyn.library.items({ kind: kind, limit: 200, offset: offset });
    if (page.items.length === 0) break;
    for (var i = 0; i < page.items.length; i++) each(page.items[i]);
    offset += page.items.length;
  }
}

// Only documentaries need keywords, and a whole library's would be slow to read. Servers before
// library.keywords give none, and the science and nature channels then go by the plot alone.
function attachKeywords(items) {
  if (typeof jakplyn.library.keywords !== "function") return;
  var want = items.filter(function (m) { return genreSet(m).documentary; });
  for (var i = 0; i < want.length; i += 500) {
    var part = want.slice(i, i + 500);
    var found = jakplyn.library.keywords(part.map(function (m) { return m.id; }));
    for (var j = 0; j < part.length; j++) part[j].keywords = found[part[j].id] || [];
  }
}

// Episodes rarely carry genres, a rating or keywords of their own, so they take their series'.
function loadMedia() {
  var series = {};
  var seriesList = [];
  loadKind("series", function (s) { series[s.id] = s; seriesList.push(s); });
  var out = [];
  loadKind("movie", function (m) { if (m.filePath) out.push(m); });
  attachKeywords(seriesList.concat(out));
  loadKind("episode", function (e) {
    if (!e.filePath) return;
    var s = series[e.seriesId];
    if (s) {
      e.seriesTitle = s.title;
      if (!e.genres || e.genres.length === 0) e.genres = s.genres;
      if (!e.contentRating) e.contentRating = s.contentRating;
      if (s.keywords) e.keywords = s.keywords;
      e.art = s;
    }
    out.push(e);
  });
  return out;
}

function slotFor(m, cursor, dur) {
  var sl = {
    itemId: m.id, title: m.title, year: m.year || 0, kind: m.kind,
    startUnix: cursor, endUnix: cursor + dur, durationSec: dur,
    hasBackdrop: !!m.hasBackdrop, hasPoster: !!m.hasPoster
  };
  // A guide reads "Series" with the episode beneath it, not a bare episode title.
  if (m.kind === "episode" && m.seriesTitle) {
    sl.title = m.seriesTitle;
    sl.episodeTitle = m.title;
    sl.seasonNum = m.seasonNum || 0;
    sl.episodeNum = m.episodeNum || 0;
  }
  // The series' own backdrop, for a guide that shows the programme rather than one episode's still.
  if (m.art && (m.art.hasBackdrop || m.art.hasPoster)) {
    sl.artId = m.art.id;
    sl.hasBackdrop = !!m.art.hasBackdrop;
    sl.hasPoster = !!m.art.hasPoster;
  }
  return sl;
}

function fill(list, start, horizon, first) {
  var slots = [];
  for (var cursor = start, i = first; cursor < horizon; i++) {
    var m = list[i % list.length];
    var dur = m.runtimeSec;
    if (!(dur >= 300)) dur = m.kind === "episode" ? 42 * 60 : 105 * 60;
    slots.push(slotFor(m, cursor, dur));
    cursor += dur;
  }
  return slots;
}

function readJSON(rel) {
  if (!jakplyn.files.exists(rel)) return null;
  try {
    return JSON.parse(jakplyn.files.readText(rel));
  } catch (e) {
    return null;
  }
}

function readIndex() {
  return readJSON(INDEX);
}

// The saved schedule with every channel's slots, or null when it is missing, from an older
// version, or not all there. Each script copy keeps the last one it read until a rebuild.
function readSchedule() {
  var idx = readIndex();
  if (!idx || idx.format !== 2 || !idx.gen) return null;
  if (loaded && loaded.gen === idx.gen) return loaded;
  var channels = [];
  try {
    for (var i = 0; i < idx.channels.length; i++) {
      var ch = idx.channels[i];
      var copy = {};
      for (var k in ch) copy[k] = ch[k];
      copy.slots = JSON.parse(jakplyn.files.readText(SLOTS + "/" + idx.gen + "/" + ch.number + ".json"));
      channels.push(copy);
    }
  } catch (e) {
    return null;
  }
  loaded = { seed: idx.seed, builtAt: idx.builtAt, horizonUnix: idx.horizonUnix, gen: idx.gen, channels: channels };
  return loaded;
}

// Each channel gets its own file: all of them in one outgrew the 1 MB an add-on file may hold.
// A rebuild writes a new folder and then swaps the index in one step, so a guide never reads half
// of one schedule and half of another.
function save(sched) {
  var gen = Date.now() + "-" + Math.floor(Math.random() * 1000000);
  var index = [];
  for (var i = 0; i < sched.channels.length; i++) {
    var ch = sched.channels[i];
    jakplyn.files.writeText(SLOTS + "/" + gen + "/" + ch.number + ".json", JSON.stringify(ch.slots));
    var meta = {};
    for (var k in ch) if (k !== "slots") meta[k] = ch[k];
    index.push(meta);
  }
  var tmp = SLOTS + "/" + gen + "/index.tmp";
  jakplyn.files.writeText(tmp, JSON.stringify({ format: 2, gen: gen, seed: sched.seed, builtAt: sched.builtAt, horizonUnix: sched.horizonUnix, channels: index }));
  jakplyn.files.move(tmp, INDEX);
  sched.gen = gen;
  loaded = sched;
  prune(gen);
  if (jakplyn.files.exists(LEGACY)) jakplyn.files.remove(LEGACY);
}

// Older folders go once no guide could still be reading them; another build running at the same
// moment may be writing a fresh one.
function prune(keep) {
  var cutoff = Date.now() - 10 * 60 * 1000;
  var entries = jakplyn.files.list(SLOTS);
  for (var i = 0; i < entries.length; i++) {
    var name = entries[i].name;
    if (name !== keep && parseInt(name, 10) < cutoff) jakplyn.files.remove(SLOTS + "/" + name);
  }
}

function build(reshuffle) {
  var media = loadMedia();
  var old = readIndex() || readJSON(LEGACY);
  var seed = old && old.seed && !reshuffle ? old.seed : Math.floor(Math.random() * 2147483647) + 1;
  var minItems = Math.max(1, Math.floor(Number(jakplyn.settings().minItems)) || 2);
  var now = new Date();
  var dayStart = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 1000);
  var horizon = dayStart + HOURS * 3600;
  var channels = [];
  for (var s = 0; s < SPECS.length; s++) {
    var sp = SPECS[s];
    if (sp.when && !sp.when()) continue;
    var pool = media.filter(sp.match);
    if (pool.length < minItems) continue;
    if (pool.some(function (m) { return m.kind === "episode"; }) && seriesCount(pool) < (sp.minSeries || MIN_SERIES)) continue;
    shuffle(pool, seed + sp.number * 7919);
    channels.push({ number: sp.number, id: sp.id, name: sp.name, category: sp.category, kidSafe: !!sp.kidSafe, titleCount: pool.length, slots: fill(pool, dayStart, horizon, 0) });
  }
  channels.sort(function (a, b) { return a.number - b.number; });
  var sched = { seed: seed, builtAt: new Date().toISOString(), horizonUnix: horizon, channels: channels };
  save(sched);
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
