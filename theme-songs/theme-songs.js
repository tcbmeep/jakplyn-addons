/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "theme-songs",
  "name": "TV Theme Songs",
  "version": "2.3.0",
  "author": "JAKPLYN",
  "category": "media",
  "description": "Plays a show's own theme file (theme.mp3 and similar) when it has one, otherwise downloads the theme with yt-dlp and saves a loudness-normalised MP3 with ffmpeg. Uses the community-reviewed theme from ThemerrDB when the show is listed there. Brings its own yt-dlp and deno.",
  "permissions": {
    "library": true,
    "ffmpeg": true,
    "network": ["themerr.lizardbyte.dev"]
  },
  "settings": [
    {
      "key": "themeWindowStart",
      "label": "Download Window Start Hour (0-23)",
      "type": "int",
      "default": 1,
      "description": "Local hour when nightly theme downloads may start."
    },
    {
      "key": "themeWindowEnd",
      "label": "Download Window End Hour (0-23)",
      "type": "int",
      "default": 6,
      "description": "Local hour when nightly theme downloads stop."
    },
    {
      "key": "durationSec",
      "label": "Max Theme Length (seconds)",
      "type": "int",
      "default": 60,
      "description": "Length of the saved clip, with a 4-second fade-out (15-180)."
    },
    {
      "key": "maxPerRun",
      "label": "Max Shows Per Run",
      "type": "int",
      "default": 5,
      "description": "Most theme songs one nightly run downloads (1-50)."
    }
  ],
  "jobs": [
    {
      "id": "nightly",
      "name": "Download TV Theme Songs (Nightly Window)",
      "description": "Downloads missing TV theme songs during the nightly window set in the plugin's settings.",
      "intervalMinutes": 180,
      "heavy": true
    }
  ],
  "tools": {
    "yt-dlp": {
      "description": "Finds and downloads the theme song.",
      "version": "2026.12.12",
      "platforms": {
        "linux/amd64": [
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_linux.zip",
            "sha256": "37490532c844b62736f0625b355ef7af7f9006ffc7a7fcb51a4a0edd07294367",
            "archive": "zip",
            "entry": "yt-dlp_linux"
          },
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_musllinux.zip",
            "sha256": "89b0837c112fc0edce8a4974a908b962215f3e5b4af0a168429203e4a26435e1",
            "archive": "zip",
            "entry": "yt-dlp_musllinux"
          }
        ],
        "linux/arm64": [
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_linux_aarch64.zip",
            "sha256": "e8d0d7891d24b558aa8d99bcd159b0bc9673c07c85c3fb3ba492df8ebae08d16",
            "archive": "zip",
            "entry": "yt-dlp_linux_aarch64"
          },
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_musllinux_aarch64.zip",
            "sha256": "b440102989ccded30b1bcad18d29f5cec521c1f03af9abeb5480090e254f2d31",
            "archive": "zip",
            "entry": "yt-dlp_musllinux_aarch64"
          }
        ],
        "windows/amd64": [
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_win.zip",
            "sha256": "838224680e56894d2873fad6441c29a6f52641d96f7ecfd03dd3c799be53a9d7",
            "archive": "zip",
            "entry": "yt-dlp.exe"
          }
        ],
        "windows/arm64": [
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_win_arm64.zip",
            "sha256": "90c1380673d50cf1e5d864328e04036c2199d08ea4205a165ddb386fa9364e1f",
            "archive": "zip",
            "entry": "yt-dlp_arm64.exe"
          }
        ],
        "darwin/amd64": [
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_macos.zip",
            "sha256": "29148ce37b511c90c7df1972b0c42746b20eef22dfc307224a1364ca3b5e1991",
            "archive": "zip",
            "entry": "yt-dlp_macos"
          }
        ],
        "darwin/arm64": [
          {
            "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_macos.zip",
            "sha256": "29148ce37b511c90c7df1972b0c42746b20eef22dfc307224a1364ca3b5e1991",
            "archive": "zip",
            "entry": "yt-dlp_macos"
          }
        ]
      }
    },
    "deno": {
      "description": "Runs YouTube's player script for yt-dlp. Optional: without it yt-dlp still works but finds fewer formats.",
      "version": "2.9.10",
      "platforms": {
        "linux/amd64": [
          {
            "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-x86_64-unknown-linux-gnu.zip",
            "sha256": "8ce63c0f2940d01c56d01c24669876398f2308ace98791f0648e882e09cb2b63",
            "archive": "zip",
            "entry": "deno"
          }
        ],
        "linux/arm64": [
          {
            "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-aarch64-unknown-linux-gnu.zip",
            "sha256": "1bd35139f9c0834e9b79d251584109cbe645954262f6378de313dae527d98e2c",
            "archive": "zip",
            "entry": "deno"
          }
        ],
        "windows/amd64": [
          {
            "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-x86_64-pc-windows-msvc.zip",
            "sha256": "a450f28de01bcad49005eb4a1963883e871c19a0a1f642292882e5d079f3482d",
            "archive": "zip",
            "entry": "deno.exe"
          }
        ],
        "windows/arm64": [
          {
            "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-aarch64-pc-windows-msvc.zip",
            "sha256": "e596785f62cff5b634258f31b09bb13dc4ed5d545e8a6daad387d48821ca009f",
            "archive": "zip",
            "entry": "deno.exe"
          }
        ],
        "darwin/amd64": [
          {
            "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-x86_64-apple-darwin.zip",
            "sha256": "23cf3f22b41bed39eb3b417f75420125241a6813f82d2e13c582b3d7da54f26c",
            "archive": "zip",
            "entry": "deno"
          }
        ],
        "darwin/arm64": [
          {
            "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-aarch64-apple-darwin.zip",
            "sha256": "ca251cc3a3e5372d6e3e45fe897f618b85b810996d23397d5c07c2581e7d0b85",
            "archive": "zip",
            "entry": "deno"
          }
        ]
      }
    }
  }
}
*/

var LOCAL_NAMES = ["theme.mp3", "theme.m4a", "theme.flac", "theme.ogg", "theme.wav"];
var BUSY_MS = 120000;
var RETRY_MISS_DAYS = 30;
var MAX_REJECTED = 20;

function num(v, def, lo, hi) {
  var n = Number(v);
  return isFinite(n) && n >= lo && n <= hi ? Math.floor(n) : def;
}

function cacheName(id) {
  return "themes/" + id + ".mp3";
}

// A theme file kept in the show's folder wins over a downloaded one.
function localTheme(id) {
  var files = jakplyn.library.files(id, "");
  for (var i = 0; i < LOCAL_NAMES.length; i++) {
    for (var j = 0; j < files.length; j++) {
      if (files[j].name.toLowerCase() === LOCAL_NAMES[i]) return { itemId: id, folder: "", name: files[j].name };
    }
  }
  return null;
}

function cached(id) {
  return jakplyn.files.size(cacheName(id)) > 0;
}

// Which video a show's theme came from, and the videos refreshes rejected.
function recordName(id) {
  return "themes/" + id + ".json";
}

function readRecord(id) {
  if (!jakplyn.files.exists(recordName(id))) return { current: "", source: "", rejected: [] };
  try {
    var r = JSON.parse(jakplyn.files.readText(recordName(id)));
    return { current: String(r.current || ""), source: String(r.source || ""), rejected: Array.isArray(r.rejected) ? r.rejected : [] };
  } catch (e) {
    return { current: "", source: "", rejected: [] };
  }
}

function writeRecord(id, rec) {
  jakplyn.files.writeText(recordName(id), JSON.stringify(rec));
}

var SEARCH_RESULTS = 10;
var AFTER_OK = ["intro", "theme", "opening", "main", "title", "titles", "song", "credits", "credit", "season",
  "series", "tv", "official", "hd", "4k", "hq", "music", "soundtrack", "ost", "full", "op", "show",
  "intros", "openings", "sequence", "tune", "score", "the"];
var BEFORE_BAD = ["in", "of", "and", "a", "an", "to", "for", "on", "at", "with", "vs", "versus", "from", "after", "before", "like"];
var JUNK = ["compilation", "medley", "all openings", "top 10", "top ten", "tutorial", "piano", "cover", "reaction",
  "review", "explained", "breakdown", "recap", "trailer", "teaser", "fan made", "fanmade", "parody", "remix",
  "karaoke", "8 bit", "8bit", "slowed", "ranking", "ranked", "every ", "lego", "guitar", "violin", "drum",
  "sped up", "nightcore", "1 hour", "10 hours", "extended mix", "loop", "video game", "spoof", "promo"];
var SEPS = "|-\u2013\u2014:([/~\u2022'\"\u2018\u2019\u201c\u201d";

function searchTerm(it) {
  return "ytsearch" + SEARCH_RESULTS + ":\"" + it.title + "\"" + (it.year ? " " + it.year : "") + " tv series opening theme";
}

function normText(s) {
  return String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
}

// Where the words of name start in the lowercase title, matched as whole words, or -1.
function wordsAt(low, name) {
  var words = name.split(" ");
  var re = new RegExp("(^|[^a-z0-9])(" + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("[^a-z0-9]+") + ")(?![a-z0-9])");
  var m = re.exec(low);
  return m ? { start: m.index + m[1].length, end: m.index + m[0].length } : null;
}

// How well a search result fits the show, or -1 when it is not the show's theme. The show's whole
// name must stand on its own in the video's title (not inside "Sanford and Son" for "The Son"),
// with a theme word, a theme's length and no compilation, cover or trailer.
function scoreVideo(show, year, title, durationSec) {
  var low = String(title || "").toLowerCase();
  for (var j = 0; j < JUNK.length; j++) if (low.indexOf(JUNK[j]) >= 0) return -1;
  if (durationSec && (durationSec < 10 || durationSec > 420)) return -1;
  var base = normText(String(show || "").replace(/\(\d{4}\)/g, " "));
  var names = [base];
  if (base.indexOf("the ") === 0 && base.length - 4 >= 6) names.push(base.slice(4));
  var at = null, name = "";
  for (var i = 0; i < names.length && !at; i++) {
    at = wordsAt(low, names[i]);
    name = names[i];
  }
  if (!at || !name) return -1;
  var before = normText(low.slice(0, at.start)).split(" ");
  var prev = before[before.length - 1];
  if (prev && BEFORE_BAD.indexOf(prev) >= 0) return -1;
  var rest = low.slice(at.end);
  var after = normText(rest).split(" ");
  var next = after[0];
  var sepAfter = /^\s*[^a-z0-9\s]/.test(rest);
  if (next && !sepAfter && AFTER_OK.indexOf(next) < 0 && !/^(\d{4}|s\d+|\d{1,2})$/.test(next)) return -1;
  if (name.indexOf(" ") < 0 && name.length <= 6) {
    // A short one-word name (FROM, See, Lost) must lead the title or follow a separator.
    var lead = low.slice(0, at.start).replace(/\s+$/, "");
    if (lead && SEPS.indexOf(lead.charAt(lead.length - 1)) < 0) return -1;
    if (next === "the") return -1;
  }
  if (!/opening|intro|main title|title sequence|titles|theme|credits/.test(low)) return -1;
  var score = 3;
  if (/ending|closing|end credits|outro/.test(low)) score -= 2;
  var nt = normText(low);
  if (year && (" " + nt + " ").indexOf(" " + year + " ") >= 0) score += 2;
  var years = nt.match(/\b(19|20)\d\d\b/g) || [];
  if (year && years.length && years.every(function (y) { return Math.abs(Number(y) - year) > 2; })) score -= 3;
  if (durationSec >= 20 && durationSec <= 150) score += 1;
  if (low.indexOf("official") >= 0) score += 1;
  return score;
}

// ThemerrDB (github.com/Themerr/ThemerrDB) lists reviewed theme videos by TMDB id. "" when the show
// is not listed, its video is gone, or a refresh rejected it; the search picks one then.
function themerrVideo(it, rejected) {
  var tmdb = String(it.tmdbId || "");
  if (!/^\d+$/.test(tmdb)) return "";
  var r;
  try {
    r = jakplyn.http.get("https://themerr.lizardbyte.dev/ThemerrDB/tv_shows/themoviedb/" + tmdb + ".json", { timeoutSec: 15, maxBytes: 1048576 });
  } catch (e) {
    return "";
  }
  if (r.status !== 200) return "";
  var d;
  try {
    d = JSON.parse(r.text);
  } catch (e) {
    return "";
  }
  var avail = d.youtube_theme_availability || {};
  if (avail.status && avail.status !== "available") return "";
  var m = /(?:[?&]v=|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(String(d.youtube_theme_url || ""));
  if (!m || (rejected || []).indexOf(m[1]) >= 0) return "";
  return m[1];
}

// The best-fitting search result's video id, never one a refresh rejected, or "" when none fits:
// no theme beats a wrong one.
function pickVideo(it, rejected, timeoutSec) {
  var r = jakplyn.tools.run("yt-dlp", ["--flat-playlist", "--no-colors", "--print", "%(id)s\t%(duration)s\t%(title)s", searchTerm(it)], { timeoutSec: timeoutSec });
  if (r.timedOut) throw new Error("the search for " + it.title + " took too long");
  var best = "", bestScore = -1;
  var lines = String(r.stdout || "").split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var p = lines[i].split("\t");
    if (p.length < 3 || !/^[A-Za-z0-9_-]{11}$/.test(p[0]) || rejected.indexOf(p[0]) >= 0) continue;
    var sc = scoreVideo(it.title, Number(it.year) || 0, p.slice(2).join("\t"), Number(p[1]) || 0);
    if (sc > bestScore) { best = p[0]; bestScore = sc; }
  }
  return best;
}

function videoId(text) {
  var lines = String(text || "").trim().split(/\r?\n/);
  for (var i = lines.length - 1; i >= 0; i--) {
    if (/^[A-Za-z0-9_-]{11}$/.test(lines[i].trim())) return lines[i].trim();
  }
  return "";
}

// waiting/installing count: a fetch waits for yt-dlp to finish installing.
function canFetch() {
  if (!jakplyn.ffmpeg()) return false;
  var st = jakplyn.tools.status();
  for (var i = 0; i < st.length; i++) {
    if (st[i].name === "yt-dlp") return st[i].state === "ready" || st[i].state === "waiting" || st[i].state === "installing";
  }
  return false;
}

function removeLeftovers(id) {
  var list = jakplyn.files.list("themes");
  for (var i = 0; i < list.length; i++) {
    var n = list[i].name;
    if (n.indexOf(id + ".") === 0 && n !== id + ".mp3" && n !== id + ".json") jakplyn.files.remove("themes/" + n);
  }
}

function download(it, timeoutSec, replace) {
  if (localTheme(it.id) || (cached(it.id) && !replace)) return;
  var rec = readRecord(it.id);
  if (!jakplyn.ffmpeg()) throw new Error("the server has no ffmpeg, which is needed to save theme songs");
  var dur = num(jakplyn.settings().durationSec, 60, 15, 180);
  var fadeStart = dur - 4;
  jakplyn.files.mkdir("themes");
  var raw = "themes/" + it.id + ".raw";
  var source = "themerrdb";
  var vid = themerrVideo(it, rec.rejected);
  if (!vid) {
    source = "search";
    vid = pickVideo(it, rec.rejected, Math.min(60, timeoutSec));
  }
  if (!vid) throw new Error("no theme song found for " + it.title + (rec.rejected.length ? " other than the ones replaced" : ""));
  var args = [
    "--no-playlist", "--no-progress", "--no-colors",
    "-f", "bestaudio",
    "--print", "after_move:id",
    "-o", jakplyn.files.path(raw),
  ];
  var deno = jakplyn.tools.path("deno");
  if (deno) args.push("--js-runtimes", "deno:" + deno);
  args.push("https://www.youtube.com/watch?v=" + vid);
  try {
    var r = jakplyn.tools.run("yt-dlp", args, { timeoutSec: timeoutSec });
    if (jakplyn.files.size(raw) <= 0) {
      var why = r.timedOut ? "the download took too long" : (r.stderr || r.stdout || "exit code " + r.code).trim().split("\n").pop();
      throw new Error("no theme song downloaded for " + it.title + ": " + why);
    }
    var tmp = "themes/" + it.id + ".tmp.mp3";
    var f = jakplyn.runFFmpeg([
      "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
      "-i", jakplyn.files.path(raw), "-t", String(dur),
      "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=" + fadeStart + ":d=4",
      "-c:a", "libmp3lame", "-b:a", "192k", jakplyn.files.path(tmp)
    ], { timeoutSec: 120 });
    if (f.code !== 0 || jakplyn.files.size(tmp) <= 0) {
      throw new Error("ffmpeg could not save the theme song for " + it.title + ": " + (f.stderr || "exit code " + f.code).trim().split("\n").pop());
    }
    // Only a finished file gets the name that counts as cached.
    jakplyn.files.move(tmp, cacheName(it.id));
    rec.current = videoId(r.stdout) || vid;
    rec.source = source;
    writeRecord(it.id, rec);
  } finally {
    removeLeftovers(it.id);
  }
}

// One download per show at a time; a second request waits for the first.
function fetchOnce(it, timeoutSec, replace) {
  var key = "busy:" + it.id;
  var since = jakplyn.store.get(key);
  while (since && Date.now() - since < BUSY_MS) {
    if (cached(it.id) && !replace) return;
    jakplyn.sleep(1000);
    since = jakplyn.store.get(key);
  }
  if (cached(it.id) && !replace) return;
  jakplyn.store.set(key, Date.now());
  try {
    download(it, timeoutSec, replace);
  } finally {
    jakplyn.store.delete(key);
  }
}

jakplyn.route("GET /check/{id}", function (req) {
  var it = jakplyn.library.item(req.params.id);
  if (!it) return { status: 404, json: { error: "item not found" } };
  // format (the file's extension) lets players pick the right decoder for a show's own theme file.
  var local = localTheme(it.id);
  var format = local ? local.name.split(".").pop().toLowerCase() : cached(it.id) ? "mp3" : "";
  return { json: { hasThemeSong: format !== "", format: format, source: local ? "folder" : format ? "downloaded" : "", canFetch: canFetch() } };
});

jakplyn.route("GET /theme/{id}", function (req) {
  var it = jakplyn.library.item(req.params.id);
  if (!it) return { status: 404, json: { error: "item not found" } };
  var local = localTheme(it.id);
  if (local) return { libraryFile: local };
  if (cached(it.id)) return { file: cacheName(it.id), contentType: "audio/mpeg" };
  return { status: 404, json: { error: "no theme song yet" } };
});

jakplyn.route("POST /theme/{id}/fetch", function (req) {
  var it = jakplyn.library.item(req.params.id);
  if (!it) return { status: 404, json: { error: "item not found" } };
  try {
    fetchOnce(it, 75);
  } catch (e) {
    jakplyn.log(String(e.message || e));
    return { status: 503, json: { error: String(e.message || e) } };
  }
  return { json: { cached: true, url: "/api/addons/theme-songs/ext/theme/" + it.id } };
}, { admin: true });

// Swaps the downloaded theme for the next search result, never one already rejected.
// The old song stays until the new one is saved.
jakplyn.route("POST /theme/{id}/refresh", function (req) {
  var it = jakplyn.library.item(req.params.id);
  if (!it) return { status: 404, json: { error: "item not found" } };
  if (localTheme(it.id)) return { status: 409, json: { error: "This show's theme is a file in its folder; replace that file instead." } };
  // A theme with no record (saved before 2.1.0, or imported) names no video to reject.
  var rec = readRecord(it.id);
  if (rec.current && rec.rejected.indexOf(rec.current) < 0) rec.rejected.push(rec.current);
  rec.rejected = rec.rejected.slice(-MAX_REJECTED);
  jakplyn.files.mkdir("themes");
  writeRecord(it.id, rec);
  try {
    fetchOnce(it, 75, true);
  } catch (e) {
    jakplyn.log(String(e.message || e));
    return { status: 503, json: { error: String(e.message || e) } };
  }
  return { json: { cached: true, url: "/api/addons/theme-songs/ext/theme/" + it.id } };
}, { admin: true });

jakplyn.route("DELETE /theme/{id}", function (req) {
  jakplyn.files.remove(cacheName(req.params.id));
  return { json: { forgotten: true } };
}, { admin: true });

function inWindow(start, end, hour) {
  if (start === end) return true;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

jakplyn.job("nightly", function (job) {
  var s = jakplyn.settings();
  var ws = num(s.themeWindowStart, 1, 0, 23);
  var we = num(s.themeWindowEnd, 6, 0, 23);
  var limit = num(s.maxPerRun, 5, 1, 50);
  if (!inWindow(ws, we, new Date().getHours())) {
    return "Outside the nightly window (" + ws + ":00-" + we + ":00)";
  }
  // A show with no findable theme is skipped for a while, so it cannot block the others.
  var misses = jakplyn.store.get("misses") || {};
  var cutoff = Date.now() - RETRY_MISS_DAYS * 86400000;
  var done = 0, failed = 0, offset = 0;
  while (done + failed < limit) {
    var page = jakplyn.library.items({ kind: "series", limit: 200, offset: offset });
    if (page.items.length === 0) break;
    for (var i = 0; i < page.items.length && done + failed < limit; i++) {
      if (job.cancelled()) return "Cancelled after " + done + " theme song(s)";
      var pause = job.pauseReason();
      if (pause) return "Paused: " + pause + " (" + done + " downloaded)";
      if (!inWindow(ws, we, new Date().getHours())) return "Window closed after " + done + " theme song(s)";
      var it = page.items[i];
      if ((misses[it.id] || 0) > cutoff || localTheme(it.id) || cached(it.id)) continue;
      job.progress(Math.round(((done + failed) * 100) / limit), it.title);
      try {
        fetchOnce(it, 150);
        done++;
        delete misses[it.id];
      } catch (e) {
        failed++;
        misses[it.id] = Date.now();
        jakplyn.log(String(e.message || e));
      }
    }
    offset += page.items.length;
  }
  for (var id in misses) if (misses[id] <= cutoff) delete misses[id];
  jakplyn.store.set("misses", misses);
  return "Downloaded " + done + " theme song(s)" + (failed ? ", " + failed + " not found" : "");
});
