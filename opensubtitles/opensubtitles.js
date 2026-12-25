/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "opensubtitles",
  "name": "OpenSubtitles Downloader",
  "version": "2.4.0",
  "author": "JAKPLYN",
  "category": "media",
  "description": "Downloads missing subtitles from OpenSubtitles.com using your own API key, and lets viewers search and pick subtitles from the player. Automatic downloads match by file fingerprint and TMDb/IMDb id, never by title alone.",
  "permissions": {
    "library": true,
    "subtitles": true,
    "network": ["api.opensubtitles.com", "*.opensubtitles.com", "opensubtitles.com", "*.opensubtitles.org"]
  },
  "subtitleSearch": { "source": "OpenSubtitles" },
  "settings": [
    { "key": "apiKey", "label": "OpenSubtitles API Key", "type": "string", "default": "", "secret": true, "description": "Free consumer key from opensubtitles.com/consumers." },
    { "key": "languages", "label": "Preferred Languages", "type": "string", "default": "en", "description": "Comma-separated codes in order of preference (e.g. en,es)." },
    { "key": "username", "label": "OpenSubtitles Username (optional)", "type": "string", "default": "", "description": "Log in for your account's daily download allowance instead of the anonymous one." },
    { "key": "password", "label": "OpenSubtitles Password (optional)", "type": "string", "default": "", "secret": true, "description": "Stored on this server only; never shown again." }
  ],
  "jobs": [
    { "id": "missing", "name": "Download Missing Subtitles", "description": "Downloads subtitles in your preferred languages for movies and episodes that have none, matched by file fingerprint or TMDb/IMDb id.", "intervalMinutes": 1440, "heavy": true }
  ]
}
*/

var API = "https://api.opensubtitles.com/api/v1";
var MAX_PER_RUN = 25;
var PAUSE_MS = 1100;
var DAY = 86400000;
var SUB_EXT = { srt: true, vtt: true, ass: true, ssa: true, sub: true };

// Two-letter codes and the three-letter tags ffprobe reports for embedded tracks.
var ISO639_2 = {
  en: ["eng"], es: ["spa"], fr: ["fre", "fra"], de: ["ger", "deu"], it: ["ita"], pt: ["por"], "pt-br": ["por"], "pt-pt": ["por"],
  nl: ["dut", "nld"], sv: ["swe"], no: ["nor", "nob"], da: ["dan"], fi: ["fin"], pl: ["pol"], ru: ["rus"], ja: ["jpn"],
  "zh-cn": ["chi", "zho"], "zh-tw": ["chi", "zho"], ko: ["kor"], ar: ["ara"], he: ["heb"], tr: ["tur"], cs: ["cze", "ces"],
  el: ["gre", "ell"], hu: ["hun"], ro: ["rum", "ron"], hi: ["hin"], th: ["tha"], vi: ["vie"], id: ["ind"], uk: ["ukr"]
};

function opts() {
  var s = jakplyn.settings();
  var str = function (k) { return String(s[k] || "").trim(); };
  var langs = [];
  str("languages").split(",").forEach(function (l) {
    l = l.trim().toLowerCase();
    if (l && langs.indexOf(l) < 0) langs.push(l);
  });
  if (langs.length === 0) langs = ["en"];
  return { key: str("apiKey"), user: str("username"), pass: str("password"), langs: langs };
}

function sortedJoin(list) {
  return list.slice().sort().join(",");
}

// Ids lose a leading "tt" and leading zeros; anything else is not an id.
function numericId(raw) {
  var v = String(raw || "").trim().toLowerCase().replace(/^tt/, "").replace(/^0+/, "");
  return /^\d+$/.test(v) ? v : "";
}

// The API answers any other key order or letter case with a redirect.
function canonicalQuery(params) {
  var keys = Object.keys(params).filter(function (k) { return params[k] !== "" && params[k] != null; }).sort();
  return keys.map(function (k) {
    var v = String(params[k]).toLowerCase();
    if (/_id$/.test(k)) v = v.replace(/^tt/, "").replace(/^0+/, "");
    return encodeURIComponent(k) + "=" + encodeURIComponent(v).replace(/%20/g, "+").replace(/%2C/gi, ",");
  }).join("&");
}

function ApiError(status, msg, reset) {
  this.status = status;
  this.message = "opensubtitles " + status + ": " + (msg || "error");
  this.reset = reset || "";
}

// The per-account host from login is used only if it is an opensubtitles.com host.
function assignedBase(raw) {
  var host = String(raw || "").toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
  if (host !== "opensubtitles.com" && !/\.opensubtitles\.com$/.test(host)) return "";
  return "https://" + host + "/api/v1";
}

function session(o) {
  if (!o.user || !o.pass) return null;
  var s = jakplyn.store.get("session");
  if (s && s.user === o.user && s.exp - Date.now() > 5 * 60000) return s;
  var raw = call(o, "POST", "/login", "", { username: o.user, password: o.pass }, null);
  var lr = JSON.parse(raw);
  if (!lr.token) throw new Error("opensubtitles login returned no token");
  // Tokens last a day; renewing after 12 hours stays well inside that.
  s = { user: o.user, token: lr.token, base: assignedBase(lr.base_url), exp: Date.now() + 12 * 3600000 };
  jakplyn.store.set("session", s);
  return s;
}

function call(o, method, path, query, body, sess) {
  var base = sess && sess.base ? sess.base : API;
  var headers = { "Api-Key": o.key, "User-Agent": "JAKPLYN v" + jakplyn.version, Accept: "application/json" };
  if (sess) headers.Authorization = "Bearer " + sess.token;
  var reqOpts = { headers: headers, timeoutSec: 20, maxBytes: 4194304 };
  if (body) reqOpts.json = body;
  var r = jakplyn.http.request(method, base + path + (query ? "?" + query : ""), reqOpts);
  if (r.status === 200) return r.text;
  var e = {};
  try { e = JSON.parse(r.text); } catch (x) {}
  if (r.status === 401 && sess) jakplyn.store.delete("session");
  throw new ApiError(r.status, e.message, e.reset_time_utc || e.reset_time);
}

function authed(o, method, path, query, body) {
  return call(o, method, path, query, body, session(o));
}

function search(o, params) {
  var env = JSON.parse(authed(o, "GET", "/subtitles", canonicalQuery(params), null));
  var out = [];
  (env.data || []).forEach(function (d) {
    var at = d.attributes || {};
    if (!at.files || at.files.length === 0) return;
    var fd = at.feature_details || {};
    out.push({
      language: String(at.language || "").toLowerCase(), downloadCount: at.download_count || 0,
      hearingImpaired: !!at.hearing_impaired, fromTrusted: !!at.from_trusted,
      machineTranslated: !!(at.ai_translated || at.machine_translated), foreignPartsOnly: !!at.foreign_parts_only,
      moviehashMatch: !!at.moviehash_match, release: at.release || "",
      fileId: at.files[0].file_id || 0, fileName: at.files[0].file_name || "",
      season: fd.season_number || 0, episode: fd.episode_number || 0
    });
  });
  return out;
}

// A subtitle is timed to one release: the same source (web, Blu-ray, HDTV...), resolution, encode
// and group as the file it came from. The traits a release name carries, in one spelling each.
var SOURCES = { webdl: "web", web: "web", webrip: "webrip", bluray: "bluray", bdrip: "bluray", brrip: "bluray", bdremux: "bluray", remux: "bluray", hdtv: "hdtv", pdtv: "hdtv", dvdrip: "dvd", dvd: "dvd" };
var CODECS = { x264: "h264", h264: "h264", avc: "h264", x265: "h265", h265: "h265", hevc: "h265" };
var NOT_GROUPS = { mkv: true, mp4: true, avi: true, srt: true, eng: true, en: true };

function releaseTraits(name) {
  var base = String(name || "").toLowerCase().replace(/\.(mkv|mp4|avi|m4v|ts|srt|ass|ssa|vtt|sub)$/, "");
  var t = { source: "", res: "", codec: "", group: "" };
  var words = base.replace(/web[ ._-]?dl/g, "webdl").replace(/blu[ ._-]?ray/g, "bluray").split(/[^a-z0-9]+/);
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (!t.source && SOURCES[w]) t.source = SOURCES[w];
    if (!t.res && /^(2160|1080|720|576|480)[pi]$/.test(w)) t.res = w.slice(0, -1);
    if (!t.res && w === "4k") t.res = "2160";
    if (!t.codec && CODECS[w]) t.codec = CODECS[w];
  }
  var g = /-([a-z0-9]{2,15})\s*(\[[^\]]*\])?\s*$/.exec(base);
  if (g && !NOT_GROUPS[g[1]] && !SOURCES[g[1]] && !/^\d+p$/.test(g[1])) t.group = g[1];
  return t;
}

// How well a subtitle's release name fits the file: the group counts most, then the source,
// the resolution and the encode. Traits the file name does not carry count for nothing.
function releaseScore(file, sub) {
  var score = 0;
  if (file.group && file.group === sub.group) score += 4;
  if (file.source && file.source === sub.source) score += 3;
  if (file.res && file.res === sub.res) score += 2;
  if (file.codec && file.codec === sub.codec) score += 1;
  return score;
}

function rankResults(list, fileName) {
  var file = releaseTraits(fileName);
  list.forEach(function (r) {
    var sc = Math.max(releaseScore(file, releaseTraits(r.release)), releaseScore(file, releaseTraits(r.fileName)));
    r.releaseScore = sc;
    r.releaseMatch = sc >= 5;
  });
  list.sort(function (a, b) {
    if (a.moviehashMatch !== b.moviehashMatch) return a.moviehashMatch ? -1 : 1;
    if (a.releaseScore !== b.releaseScore) return b.releaseScore - a.releaseScore;
    if (a.machineTranslated !== b.machineTranslated) return a.machineTranslated ? 1 : -1;
    if (a.fromTrusted !== b.fromTrusted) return a.fromTrusted ? -1 : 1;
    return b.downloadCount - a.downloadCount;
  });
  return list;
}

function baseName(path) {
  var parts = String(path || "").split(/[\\/]/);
  return parts[parts.length - 1];
}

// Exact file match first, then the closest release, trusted uploaders, not hearing-impaired, popularity.
// Machine translations and forced-only files are skipped; without a file match an id search is required.
function pickBest(results, lang, haveId, season, episode, fileName) {
  var c = results.filter(function (r) {
    if (r.language !== lang || r.machineTranslated || r.foreignPartsOnly || !r.fileId) return false;
    if (!r.moviehashMatch && !haveId) return false;
    if (season > 0 && r.season > 0 && (r.season !== season || r.episode !== episode)) return false;
    return true;
  });
  var file = releaseTraits(fileName);
  c.forEach(function (r) { r.releaseScore = Math.max(releaseScore(file, releaseTraits(r.release)), releaseScore(file, releaseTraits(r.fileName))); });
  c.sort(function (a, b) {
    if (a.moviehashMatch !== b.moviehashMatch) return a.moviehashMatch ? -1 : 1;
    if (a.releaseScore !== b.releaseScore) return b.releaseScore - a.releaseScore;
    if (a.fromTrusted !== b.fromTrusted) return a.fromTrusted ? -1 : 1;
    if (a.hearingImpaired !== b.hearingImpaired) return a.hearingImpaired ? 1 : -1;
    return b.downloadCount - a.downloadCount;
  });
  return c.length ? c[0] : null;
}

// Spends one download from the quota and saves the file beside the video, byte for byte. A viewer's
// pick replaces that language's subtitle files (replace); a server too old for that keeps them
// and saves the next numbered copy instead.
function downloadTo(o, item, lang, fileId, replace) {
  var dr = JSON.parse(authed(o, "POST", "/download", "", { file_id: fileId }));
  if (!dr.link) throw new Error("download response had no link");
  if (!/^https:\/\//i.test(dr.link)) throw new Error("download link is not https");
  var tmp = "tmp/" + item.id + "." + lang + ".sub";
  try {
    var r = jakplyn.http.download(dr.link, tmp, { maxBytes: 5242880, headers: { "User-Agent": "JAKPLYN v" + jakplyn.version } });
    if (r.status !== 200) throw new Error("subtitle file fetch returned " + r.status);
    var ext = String(dr.file_name || "").split(".").pop().toLowerCase();
    if (!SUB_EXT[ext] || ext === "sub") ext = "srt";
    if (!replace) return jakplyn.library.writeSubtitle(item.id, lang, ext, "", { file: tmp });
    try {
      return jakplyn.library.writeSubtitle(item.id, lang, ext, "", { file: tmp, replace: true });
    } catch (e) {
      if (!/exists/i.test(String(e.message || e))) throw e;
      return jakplyn.library.writeSubtitle(item.id, lang, ext, "", { file: tmp, another: true });
    }
  } finally {
    jakplyn.files.remove(tmp);
  }
}

function quotaStop(e) {
  if (!(e instanceof ApiError)) return "";
  if (e.status === 406 || e.status === 429) {
    var msg = e.status === 429 ? "OpenSubtitles rate limit reached" : "daily OpenSubtitles download limit reached";
    return msg + (e.reset ? " (resets " + e.reset + ")" : "");
  }
  if (e.status === 401 || e.status === 403) return "OpenSubtitles rejected the API key or login";
  return "";
}

// ---------- what was already checked, kept in small files by id prefix ----------

var shards = {};

function shardName(id) {
  return "checked/" + String(id).slice(0, 2).replace(/[^0-9a-z]/gi, "_") + ".json";
}

function shard(id) {
  var n = shardName(id);
  if (!shards[n]) {
    var data = {};
    if (jakplyn.files.exists(n)) {
      try { data = JSON.parse(jakplyn.files.readText(n)); } catch (e) {}
    }
    shards[n] = { data: data, dirty: false };
  }
  return shards[n];
}

function record(id, lang, result) {
  var s = shard(id);
  s.data[id] = s.data[id] || {};
  s.data[id][lang] = [result, Date.now()];
  s.dirty = true;
}

// Downloaded stays done; "none" and "present" are checked again after 30 days, errors after a day.
function fresh(id, lang) {
  var r = (shard(id).data[id] || {})[lang];
  if (!r) return false;
  var age = Date.now() - r[1];
  return r[0] === "downloaded" || ((r[0] === "none" || r[0] === "present") && age < 30 * DAY) || (r[0] === "error" && age < DAY);
}

function saveShards() {
  for (var n in shards) {
    if (shards[n].dirty) {
      jakplyn.files.writeText(n, JSON.stringify(shards[n].data));
      shards[n].dirty = false;
    }
  }
}

function baseName(path) {
  var name = String(path).split(/[\\/]/).pop();
  var dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name).toLowerCase();
}

// Languages of subtitle files beside the video; one with no language tag counts as "und".
function sidecarLangs(item) {
  var out = {};
  var base = baseName(item.filePath);
  jakplyn.library.files(item.id, "").forEach(function (f) {
    var name = f.name.toLowerCase();
    var dot = name.lastIndexOf(".");
    if (dot < 0 || !SUB_EXT[name.slice(dot + 1)]) return;
    var stem = name.slice(0, dot);
    if (stem === base) {
      out.und = true;
    } else if (stem.indexOf(base + ".") === 0) {
      stem.slice(base.length + 1).split(".").forEach(function (t) { out[t] = true; });
    }
  });
  return out;
}

function missingLanguages(item, langs) {
  var side = sidecarLangs(item);
  var embedded = {};
  jakplyn.library.streams(item.id).forEach(function (s) {
    if (s.type === "subtitle") embedded[String(s.language).toLowerCase()] = true;
  });
  var missing = [];
  langs.forEach(function (lang, i) {
    if (fresh(item.id, lang)) return;
    var have = i === 0 && side.und;
    [lang].concat(ISO639_2[lang] || []).forEach(function (code) {
      if (side[code] || embedded[code]) have = true;
    });
    if (have) record(item.id, lang, "present");
    else missing.push(lang);
  });
  return missing;
}

function searchParams(item, missing) {
  var p = { languages: sortedJoin(missing) };
  var haveId = false;
  if (item.kind === "episode") {
    var series = item.seriesId ? jakplyn.library.item(item.seriesId) : null;
    var tm = numericId(series && series.tmdbId), im = numericId(series && series.imdbId);
    if (tm) { p.parent_tmdb_id = tm; haveId = true; }
    else if (im) { p.parent_imdb_id = im; haveId = true; }
    if (haveId) { p.season_number = String(item.seasonNum); p.episode_number = String(item.episodeNum); }
  } else {
    var t = numericId(item.tmdbId), m = numericId(item.imdbId);
    if (t) { p.tmdb_id = t; haveId = true; }
    else if (m) { p.imdb_id = m; haveId = true; }
  }
  var hash = jakplyn.library.moviehash(item.id);
  if (hash) p.moviehash = hash;
  return { params: p, haveId: haveId, usable: haveId || !!hash };
}

jakplyn.route("GET /search", function (req) {
  var o = opts();
  if (!o.key) return { status: 400, json: { error: "OpenSubtitles API key is not configured in Admin -> Plugins" } };
  var q = String(req.query.q || "").trim();
  if (!q) return { status: 400, json: { error: "q parameter is required" } };
  try {
    var res = search(o, { query: q, languages: sortedJoin(o.langs) });
    return { json: { total_count: res.length, data: res } };
  } catch (e) {
    jakplyn.log("search failed: " + (e.message || e));
    return { status: 502, json: { error: "opensubtitles search failed" } };
  }
});

// ---------- searching and picking from the player ----------

var LANG_RE = /^[a-z]{2,3}(-[a-z]{2})?$/;

jakplyn.route("GET /status", function () {
  var o = opts();
  return { json: { configured: !!o.key, languages: o.langs } };
});

// Every result for one title in one language, best first. A viewer picks by eye, so when the file
// has no fingerprint and the title no TMDb/IMDb id, the title and episode are searched by name.
jakplyn.route("GET /item/{id}/search", function (req) {
  var o = opts();
  if (!o.key) return { status: 400, json: { error: "OpenSubtitles is not set up yet: an admin adds the API key in the plugin's settings" } };
  var item = jakplyn.library.item(req.params.id);
  if (!item || !item.filePath) return { status: 404, json: { error: "no such title" } };
  var lang = String(req.query.lang || o.langs[0]).trim().toLowerCase();
  if (!LANG_RE.test(lang)) return { status: 400, json: { error: "invalid language code" } };
  var sp = searchParams(item, [lang]);
  if (!sp.usable) {
    var series = item.kind === "episode" && item.seriesId ? jakplyn.library.item(item.seriesId) : null;
    sp.params.query = series ? series.title : item.title;
    if (series) { sp.params.season_number = String(item.seasonNum); sp.params.episode_number = String(item.episodeNum); }
    else if (item.year) sp.params.year = String(item.year);
  }
  var results;
  try {
    results = search(o, sp.params);
  } catch (e) {
    var why = quotaStop(e);
    jakplyn.log("player search for " + item.title + " failed: " + (e.message || e));
    return { status: 502, json: { error: why || "OpenSubtitles search failed" } };
  }
  var season = item.kind === "episode" ? item.seasonNum : 0, episode = item.kind === "episode" ? item.episodeNum : 0;
  var list = results.filter(function (r) {
    if (r.language !== lang || !r.fileId) return false;
    if (season > 0 && r.season > 0 && (r.season !== season || r.episode !== episode)) return false;
    return true;
  });
  rankResults(list, baseName(item.filePath));
  return { json: { language: lang, languages: o.langs, results: list.slice(0, 40) } };
});

// Spends one download from the quota; the file lands beside the video like the automatic ones.
jakplyn.route("POST /item/{id}/download", function (req) {
  var o = opts();
  if (!o.key) return { status: 400, json: { error: "OpenSubtitles is not set up yet" } };
  var item = jakplyn.library.item(req.params.id);
  if (!item || !item.filePath) return { status: 404, json: { error: "no such title" } };
  var b;
  try {
    b = JSON.parse(req.body || "{}") || {};
  } catch (e) {
    return { status: 400, json: { error: "invalid JSON" } };
  }
  var fileId = parseInt(b.fileId, 10);
  var lang = String(b.lang || "").trim().toLowerCase();
  if (!(fileId > 0) || !LANG_RE.test(lang)) return { status: 400, json: { error: "fileId and lang are required" } };
  try {
    var saved = downloadTo(o, item, lang, fileId, true);
  } catch (e) {
    var why = quotaStop(e);
    jakplyn.log("player download for " + item.title + " (" + lang + ") failed: " + (e.message || e));
    return { status: 502, json: { error: why || "the subtitle could not be downloaded" } };
  }
  shards = {};
  record(item.id, lang, "downloaded");
  saveShards();
  return { json: { saved: true, language: lang, file: saved } };
});

jakplyn.job("missing", function (job) {
  var o = opts();
  if (!o.key) return "OpenSubtitles API key not configured (set it in the plugin's settings)";
  // Engines are reused between runs: start from what is on disk.
  shards = {};
  var searches = 0, downloaded = 0, notFound = 0, stop = "";
  var kinds = ["movie", "episode"];
  try {
    for (var k = 0; k < kinds.length && !stop && searches < MAX_PER_RUN; k++) {
      for (var offset = 0; !stop && searches < MAX_PER_RUN; ) {
        var page = jakplyn.library.items({ kind: kinds[k], limit: 200, offset: offset });
        if (page.items.length === 0) break;
        offset += page.items.length;
        for (var i = 0; i < page.items.length && !stop && searches < MAX_PER_RUN; i++) {
          if (job.cancelled()) { stop = "cancelled"; break; }
          var pause = job.pauseReason();
          if (pause) { stop = "paused: " + pause; break; }
          var it = page.items[i];
          if (!it.filePath) continue;
          var missing = missingLanguages(it, o.langs);
          if (missing.length === 0) continue;
          var sp = searchParams(it, missing);
          if (!sp.usable) {
            missing.forEach(function (l) { record(it.id, l, "none"); });
            continue;
          }
          job.progress(Math.round((searches * 100) / MAX_PER_RUN), "Searching " + (searches + 1) + " / " + MAX_PER_RUN + ": " + it.title);
          searches++;
          var results;
          try {
            results = search(o, sp.params);
          } catch (e) {
            stop = quotaStop(e);
            if (!stop) jakplyn.log("search for " + it.title + " failed: " + (e.message || e));
            jakplyn.sleep(PAUSE_MS);
            continue;
          }
          jakplyn.sleep(PAUSE_MS);
          var season = it.kind === "episode" ? it.seasonNum : 0, episode = it.kind === "episode" ? it.episodeNum : 0;
          for (var l = 0; l < missing.length && !stop; l++) {
            var lang = missing[l];
            var best = pickBest(results, lang, sp.haveId, season, episode, baseName(it.filePath));
            if (!best) { record(it.id, lang, "none"); notFound++; continue; }
            try {
              downloadTo(o, it, lang, best.fileId);
              record(it.id, lang, "downloaded");
              downloaded++;
            } catch (e) {
              stop = quotaStop(e);
              if (!stop) {
                record(it.id, lang, "error");
                jakplyn.log("download for " + it.title + " (" + lang + ") failed: " + (e.message || e));
              }
            }
            jakplyn.sleep(PAUSE_MS);
          }
        }
      }
    }
  } finally {
    saveShards();
  }
  var summary = "Downloaded " + downloaded + " subtitle(s); " + searches + " search(es); " + notFound + " without a usable match";
  if (stop) summary += " - stopped early, " + stop;
  job.progress(100, summary);
  return summary;
});
