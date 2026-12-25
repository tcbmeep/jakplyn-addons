/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "live-channels",
  "name": "24/7 Live Channels",
  "version": "3.1.1",
  "author": "JAKPLYN",
  "category": "live",
  "description": "Builds 24/7 genre, decade, TV, mixed TV-and-movie, science and nature channels from your own library. Shows play in story order, films rotate without repeats, and family titles stay on family channels.",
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

var FAMILY_RATINGS = ["G", "PG", "TV-Y", "TV-Y7", "TV-G"];

// A film made for families: rated for them, a family, kids or animated title, and not a grown-up
// genre. Those play on the family channels, not between R-rated films on a genre channel.
function isFamilyFilm(m) {
  if (m.kind !== "movie") return false;
  var r = String(m.contentRating || "").trim().toUpperCase();
  if (FAMILY_RATINGS.indexOf(r) < 0) return false;
  var g = genreSet(m);
  if (g.horror || g.crime || g.thriller || g.war) return false;
  return !!(g.family || g.kids || g.children || g.animation);
}

function movie(genres) {
  return function (m) { return m.kind === "movie" && hasGenre(m, genres) && !isFamilyFilm(m); };
}

function tv(genres) {
  return function (m) { return m.kind === "episode" && hasGenre(m, genres) && !isKidsShow(m); };
}

// Live-action shows: cartoons have channels of their own.
function liveTV(genres) {
  var base = tv(genres);
  return function (m) { var g = genreSet(m); return base(m) && !g.animation && !g.reality; };
}

function mix(films, shows) {
  return function (m) { return m.kind === "movie" ? films(m) : m.kind === "episode" && shows(m); };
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
  { number: 107, id: "family", name: "Family & Kids", category: "Movies", kidSafe: true, match: isFamilyFilm },
  { number: 108, id: "docs", name: "Documentaries", category: "Movies", match: movie(["documentary"]) },
  { number: 109, id: "adventure", name: "Adventure", category: "Movies", match: movie(["adventure"]) },
  { number: 110, id: "animation", name: "Animated Movies", category: "Movies", kidSafe: true, match: function (m) { return isFamilyFilm(m) && hasGenre(m, ["animation"]); } },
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
  { number: 302, id: "tv-comedy", name: "Sitcoms", category: "TV", match: liveTV(["comedy"]) },
  { number: 303, id: "tv-drama", name: "TV Drama", category: "TV", match: liveTV(["drama"]) },
  { number: 304, id: "tv-crime", name: "Crime & Mystery TV", category: "TV", match: tv(["crime", "mystery"]) },
  { number: 305, id: "tv-scifi", name: "Sci-Fi & Fantasy TV", category: "TV", match: tv(["sci-fi", "science fiction", "fantasy"]) },
  { number: 306, id: "tv-animation", name: "Cartoons", category: "TV", kidSafe: true, minSeries: 3, match: function (m) { return m.kind === "episode" && hasGenre(m, ["animation"]) && isKidsShow(m); } },
  { number: 307, id: "tv-kids", name: "Kids TV", category: "TV", kidSafe: true, minSeries: 3, match: function (m) { return m.kind === "episode" && isKidsShow(m); } },
  { number: 308, id: "tv-reality", name: "Reality & Documentary TV", category: "TV", match: tv(["reality", "documentary"]) },
  { number: 309, id: "tv-action", name: "Action & Adventure TV", category: "TV", match: tv(["action", "adventure"]) },
  { number: 310, id: "tv-reality-only", name: "Reality TV", category: "TV", match: tv(["reality"]) },
  { number: 311, id: "tv-docuseries", name: "Docuseries", category: "TV", match: tv(["documentary"]) },
  { number: 312, id: "tv-thriller", name: "Thriller & Suspense TV", category: "TV", match: tv(["thriller", "suspense"]) },
  { number: 313, id: "tv-horror", name: "Horror & Paranormal TV", category: "TV", match: tv(["horror", "paranormal"]) },
  { number: 314, id: "tv-history", name: "History TV", category: "TV", match: tv(["history"]) },
  { number: 315, id: "tv-game-shows", name: "Game Shows & Competitions", category: "TV", match: tv(["game show", "competition"]) },
  { number: 316, id: "tv-adult-animation", name: "Animation for Grown-Ups", category: "TV", match: function (m) { return m.kind === "episode" && hasGenre(m, ["animation"]) && !isKidsShow(m); } },
  { number: 317, id: "tv-lifestyle", name: "Food, Travel & Home", category: "TV", match: tv(["food", "travel", "home and garden", "cooking"]) },
  { number: 318, id: "tv-western-war", name: "Westerns & War TV", category: "TV", match: tv(["western", "war"]) },
  { number: 401, id: "science", name: "Science & Tech", category: "Science & Nature", match: isScience },
  { number: 402, id: "nature", name: "Animals & Nature", category: "Science & Nature", match: isNature },
  { number: 501, id: "comedy-mix", name: "Comedy Mix", category: "TV & Movies", mixed: true, match: mix(movie(["comedy"]), liveTV(["comedy"])) },
  { number: 502, id: "action-mix", name: "Action Mix", category: "TV & Movies", mixed: true, match: mix(movie(["action", "adventure"]), tv(["action", "adventure"])) },
  { number: 503, id: "crime-mix", name: "Crime Mix", category: "TV & Movies", mixed: true, match: mix(movie(["crime", "mystery"]), tv(["crime", "mystery"])) },
  { number: 504, id: "scifi-mix", name: "Sci-Fi Mix", category: "TV & Movies", mixed: true, match: mix(movie(["sci-fi", "science fiction", "fantasy"]), tv(["sci-fi", "science fiction", "fantasy"])) },
  { number: 505, id: "scary-mix", name: "Horror & Suspense Mix", category: "TV & Movies", mixed: true, match: mix(movie(["horror", "thriller"]), tv(["horror", "thriller", "suspense", "paranormal"])) },
  { number: 506, id: "drama-mix", name: "Drama Mix", category: "TV & Movies", mixed: true, match: mix(movie(["drama"]), liveTV(["drama"])) },
  { number: 507, id: "family-mix", name: "Family Mix", category: "TV & Movies", mixed: true, kidSafe: true, minSeries: 3, match: mix(isFamilyFilm, isKidsShow) },
  { number: 508, id: "true-stories", name: "True Stories", category: "TV & Movies", mixed: true, match: mix(movie(["documentary"]), tv(["documentary"])) }
];

// A channel with shows needs this many different series, so a small library never gets a channel of
// one show. Kids TV asks fewer: few libraries hold many children's shows.
var MIN_SERIES = 5;

function seriesCount(pool) {
  var seen = {}, n = 0;
  for (var i = 0; i < pool.length; i++) {
    if (pool[i].kind !== "episode") continue;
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

// A slot lasts as long as the file plays. The metadata's runtime is rounded minutes, or missing,
// and a slot longer than its file sends a player that tunes in back into the end of a programme
// that is over. Servers before fileDurationSec give runtimeSec alone.
function loadKind(kind, each) {
  for (var offset = 0; ; ) {
    var page = jakplyn.library.items({ kind: kind, limit: 200, offset: offset });
    if (page.items.length === 0) break;
    for (var i = 0; i < page.items.length; i++) {
      var m = page.items[i];
      if (m.fileDurationSec >= 60) m.runtimeSec = m.fileDurationSec;
      each(m);
    }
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
  estimateRuntimes(out, series);
  return out;
}

// Most episodes arrive without a runtime until their file is read. Booking every one as 42 minutes
// lists a half-hour sitcom for twice its length, so a missing runtime is taken from the show's other
// episodes, or else from what kind of show it is.
function estimateRuntimes(items, series) {
  var known = {};
  for (var i = 0; i < items.length; i++) {
    var e = items[i];
    if (e.kind === "episode" && e.runtimeSec >= 300 && e.runtimeSec <= 4 * 3600) (known[e.seriesId] = known[e.seriesId] || []).push(e.runtimeSec);
  }
  var guess = {};
  for (var sid in known) {
    var list = known[sid].sort(function (a, b) { return a - b; });
    guess[sid] = list[Math.floor(list.length / 2)];
  }
  for (var j = 0; j < items.length; j++) {
    var m = items[j];
    if (m.kind !== "episode" || m.runtimeSec >= 300) continue;
    if (!guess[m.seriesId]) {
      var g = genreSet(series[m.seriesId] || m);
      guess[m.seriesId] = g.animation || g.kids || g.children || (g.comedy && !g.drama) ? 22 * 60 : 44 * 60;
    }
    m.runtimeSec = guess[m.seriesId];
  }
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

var DAY = 86400;

function runtimeOf(m) {
  var d = m.runtimeSec;
  if (!(d >= 300)) d = m.kind === "episode" ? 42 * 60 : 105 * 60;
  return d;
}

function hashStr(str) {
  var h = 2166136261;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// One channel's pool, split once: its films in a fixed shuffled order, and each series' episodes in
// story order (specials left out when a show has regular seasons).
function lineup(pool, seed, number) {
  var movies = [], bySeries = {}, ids = [];
  for (var i = 0; i < pool.length; i++) {
    var m = pool[i];
    if (m.kind === "episode") {
      var sid = m.seriesId || m.id;
      if (!bySeries[sid]) { bySeries[sid] = []; ids.push(sid); }
      bySeries[sid].push(m);
    } else {
      movies.push(m);
    }
  }
  ids.sort();
  var series = [], wsum = 0, blockSec = 0;
  for (var j = 0; j < ids.length; j++) {
    var eps = bySeries[ids[j]];
    var regular = eps.filter(function (e) { return (e.seasonNum || 0) > 0; });
    if (regular.length > 0) eps = regular;
    // Two copies of one episode (another quality, say) air once.
    var seenEp = {};
    eps = eps.filter(function (e) {
      if (!(e.episodeNum > 0)) return true;
      var key = (e.seasonNum || 0) + "x" + e.episodeNum;
      if (seenEp[key]) return false;
      seenEp[key] = true;
      return true;
    });
    eps.sort(function (a, b) { return (a.seasonNum || 0) - (b.seasonNum || 0) || (a.episodeNum || 0) - (b.episodeNum || 0); });
    var total = 0;
    for (var k = 0; k < eps.length; k++) total += runtimeOf(eps[k]);
    var avg = total / eps.length;
    // Half-hour shows go out two at a time, like a block of a sitcom.
    var s = { id: ids[j], eps: eps, block: avg <= 35 * 60 && eps.length > 1 ? 2 : 1, weight: Math.sqrt(eps.length), start: hashStr(ids[j] + ":" + seed) % eps.length };
    wsum += s.weight;
    blockSec += s.weight * avg * s.block;
    series.push(s);
  }
  shuffle(movies, seed + number * 7919);
  var movieSec = 0;
  for (var n = 0; n < movies.length; n++) movieSec += runtimeOf(movies[n]);
  if (movies.length) movieSec /= movies.length;
  if (wsum) blockSec /= wsum;
  // A channel with both plays two show blocks, then a film. These rates let any day work out where
  // each show and the film order stand without laying out every day before it.
  var cycle = (series.length ? 2 * blockSec : 0) + (movies.length ? movieSec : 0);
  return {
    movies: movies, series: series, wsum: wsum,
    blocksPerDay: series.length ? (movies.length ? 2 : 1) * DAY / cycle : 0,
    moviesPerDay: movies.length ? DAY / cycle : 0
  };
}

var TRIM_OK = 15 * 60;

// Which of the next films to play with left seconds of the day to go: any film while there is room
// for more after it; near midnight, one that ends the day (losing at most its end credits), or the
// first of two that do. -1 when nothing fits and the channel has shows to fill with instead.
function fitFilm(movies, mi, left, hasShows) {
  var n = movies.length, look = Math.min(n, 60), i, j;
  var at = function (k) { return (mi + k) % n; };
  var rt = function (k) { return runtimeOf(movies[at(k)]); };
  if (left > 4 * 3600) return at(0);
  // Ending the day means running past midnight by no more than the credits.
  var ends = function (sec) { return sec >= left && sec <= left + TRIM_OK; };
  for (i = 0; i < look; i++) if (ends(rt(i))) return at(i);
  for (i = 0; i < look; i++) {
    for (j = 0; j < look; j++) {
      if (i !== j && rt(i) < left && ends(rt(i) + rt(j))) return at(i);
    }
  }
  if (hasShows) {
    for (i = 0; i < look; i++) if (rt(i) <= left - 1200) return at(i);
    return -1;
  }
  // Films only and nothing ends the day: the one that leaves the least to cut.
  var best = 0;
  for (i = 1; i < look; i++) if (Math.abs(left - rt(i)) < Math.abs(left - rt(best))) best = i;
  return at(best);
}

function chooseSeries(series, wsum, rnd, last) {
  if (series.length === 1) return series[0];
  for (var tries = 0; tries < 8; tries++) {
    var x = rnd() * wsum;
    for (var i = 0; i < series.length; i++) {
      x -= series[i].weight;
      if (x <= 0) break;
    }
    var pick = series[Math.min(i, series.length - 1)];
    if (pick !== last) return pick;
  }
  return series[(series.indexOf(last) + 1) % series.length];
}

// A whole day for one channel, from midnight UTC to midnight, fixed by the seed and the date alone:
// rebuilding on any day gives the same programmes. Near midnight it looks for something that fits
// rather than starting a film it would have to cut off.
function programDay(lu, seed, number, day) {
  var start = day * DAY, end = start + DAY, cursor = start, slots = [];
  var rnd = rng(seed + number * 7919 + day * 104729);
  var mi = lu.movies.length ? Math.floor(day * lu.moviesPerDay) % lu.movies.length : 0;
  var pos = {};
  for (var i = 0; i < lu.series.length; i++) {
    var s = lu.series[i];
    pos[s.id] = (s.start + Math.floor(day * lu.blocksPerDay * (s.weight / lu.wsum) * s.block)) % s.eps.length;
  }
  var turn = 0, last = null;
  function put(m) {
    var dur = runtimeOf(m);
    slots.push(slotFor(m, cursor, dur));
    cursor += dur;
  }
  while (cursor < end) {
    var left = end - cursor;
    var filmTurn = lu.movies.length && (!lu.series.length || turn % 3 === 2);
    if (filmTurn) {
      var pick = fitFilm(lu.movies, mi, left, !!lu.series.length);
      if (pick < 0 && lu.series.length) { turn++; continue; }
      if (pick < 0) pick = mi % lu.movies.length;
      if (pick !== mi % lu.movies.length) {
        var tmp = lu.movies[pick]; lu.movies[pick] = lu.movies[mi % lu.movies.length]; lu.movies[mi % lu.movies.length] = tmp;
      }
      put(lu.movies[mi % lu.movies.length]);
      mi++;
    } else {
      var sr = chooseSeries(lu.series, lu.wsum, rnd, last);
      // In the last half hour, a show whose next episode still fits.
      if (left < 1800 && runtimeOf(sr.eps[pos[sr.id]]) > left + 120) {
        for (var q = 0; q < lu.series.length; q++) {
          var alt = lu.series[q];
          if (runtimeOf(alt.eps[pos[alt.id]]) <= left + 120) { sr = alt; break; }
        }
      }
      last = sr;
      for (var b = 0; b < sr.block && cursor < end; b++) {
        if (b > 0 && runtimeOf(sr.eps[pos[sr.id]]) > end - cursor + 120) break;
        put(sr.eps[pos[sr.id]]);
        pos[sr.id] = (pos[sr.id] + 1) % sr.eps.length;
      }
    }
    turn++;
  }
  var tail = slots[slots.length - 1];
  if (tail && tail.endUnix > end) {
    tail.endUnix = end;
    tail.durationSec = end - tail.startUnix;
  }
  return slots;
}

function programme(pool, seed, number, dayStart, hours) {
  var lu = lineup(pool, seed, number);
  var day0 = Math.floor(dayStart / DAY), slots = [];
  for (var d = 0; d < Math.ceil(hours / 24); d++) slots = slots.concat(programDay(lu, seed, number, day0 + d));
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
    var hasShows = pool.some(function (m) { return m.kind === "episode"; });
    if (hasShows && seriesCount(pool) < (sp.minSeries || MIN_SERIES)) continue;
    // A mixed channel needs both, or it would only repeat another channel.
    if (sp.mixed && (!hasShows || !pool.some(function (m) { return m.kind === "movie"; }))) continue;
    channels.push({ number: sp.number, id: sp.id, name: sp.name, category: sp.category, kidSafe: !!sp.kidSafe, titleCount: pool.length, slots: programme(pool, seed, sp.number, dayStart, HOURS) });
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
  // A guide draws from the last half hour for two hours; lineup is every programme in that stretch,
  // so the timeline has no gap before what is on now and nothing missing after what is next.
  var from = now - (now % 1800);
  var to = from + 9000;
  var out = [];
  for (var c = 0; c < sched.channels.length; c++) {
    var ch = sched.channels[c];
    if (cs.hiddenChannels.indexOf(ch.number) >= 0 || (kidOnly && !ch.kidSafe)) continue;
    var e = { number: ch.number, id: ch.id, name: ch.name, category: ch.category, kidSafe: ch.kidSafe, titleCount: ch.titleCount, nowPlaying: null, offsetSec: 0, remainingSec: 0, lineup: [] };
    for (var j = 0; j < ch.slots.length; j++) {
      var s = ch.slots[j];
      if (s.endUnix > from && s.startUnix < to) e.lineup.push(s);
      if (s.startUnix >= to) break;
    }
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
