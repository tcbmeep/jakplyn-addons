/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "trailers",
  "name": "Movie Trailers",
  "version": "2.0.0",
  "author": "JAKPLYN",
  "category": "media",
  "description": "Plays a movie's own trailer file when it has one, otherwise downloads the trailer with yt-dlp (H.264/AAC MP4) and keeps it. Brings its own yt-dlp and deno; nothing to install by hand.",
  "permissions": { "library": true, "ffmpeg": true },
  "settings": [
    { "key": "maxQuality", "label": "Max trailer resolution (720 or 1080)", "type": "int", "default": 1080, "description": "Highest vertical resolution to download." },
    { "key": "trailerWindowStart", "label": "Nightly download start hour (0-23)", "type": "int", "default": 1, "description": "Local hour the nightly job may start downloading." },
    { "key": "trailerWindowEnd", "label": "Nightly download end hour (0-23)", "type": "int", "default": 6, "description": "Local hour the nightly job stops." },
    { "key": "maxPerRun", "label": "Trailers per nightly run", "type": "int", "default": 5, "description": "How many missing trailers one run downloads (1-50)." }
  ],
  "jobs": [
    { "id": "nightly", "name": "Download Movie Trailers (Nightly Window)", "description": "Downloads missing movie trailers during the nightly window set in the add-on's settings.", "intervalMinutes": 180, "heavy": true }
  ],
  "tools": {
    "yt-dlp": {
      "description": "Finds and downloads the trailer.",
      "version": "2026.12.12",
      "platforms": {
        "linux/amd64": [
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_linux.zip", "sha256": "37490532c844b62736f0625b355ef7af7f9006ffc7a7fcb51a4a0edd07294367", "archive": "zip", "entry": "yt-dlp_linux" },
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_musllinux.zip", "sha256": "89b0837c112fc0edce8a4974a908b962215f3e5b4af0a168429203e4a26435e1", "archive": "zip", "entry": "yt-dlp_musllinux" }
        ],
        "linux/arm64": [
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_linux_aarch64.zip", "sha256": "e8d0d7891d24b558aa8d99bcd159b0bc9673c07c85c3fb3ba492df8ebae08d16", "archive": "zip", "entry": "yt-dlp_linux_aarch64" },
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_musllinux_aarch64.zip", "sha256": "b440102989ccded30b1bcad18d29f5cec521c1f03af9abeb5480090e254f2d31", "archive": "zip", "entry": "yt-dlp_musllinux_aarch64" }
        ],
        "windows/amd64": [
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_win.zip", "sha256": "838224680e56894d2873fad6441c29a6f52641d96f7ecfd03dd3c799be53a9d7", "archive": "zip", "entry": "yt-dlp.exe" }
        ],
        "windows/arm64": [
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_win_arm64.zip", "sha256": "90c1380673d50cf1e5d864328e04036c2199d08ea4205a165ddb386fa9364e1f", "archive": "zip", "entry": "yt-dlp_arm64.exe" }
        ],
        "darwin/amd64": [
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_macos.zip", "sha256": "29148ce37b511c90c7df1972b0c42746b20eef22dfc307224a1364ca3b5e1991", "archive": "zip", "entry": "yt-dlp_macos" }
        ],
        "darwin/arm64": [
          { "url": "https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_macos.zip", "sha256": "29148ce37b511c90c7df1972b0c42746b20eef22dfc307224a1364ca3b5e1991", "archive": "zip", "entry": "yt-dlp_macos" }
        ]
      }
    },
    "deno": {
      "description": "Runs YouTube's player script for yt-dlp. Optional: without it yt-dlp still works but finds fewer formats.",
      "version": "2.9.10",
      "platforms": {
        "linux/amd64": [
          { "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-x86_64-unknown-linux-gnu.zip", "sha256": "8ce63c0f2940d01c56d01c24669876398f2308ace98791f0648e882e09cb2b63", "archive": "zip", "entry": "deno" }
        ],
        "linux/arm64": [
          { "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-aarch64-unknown-linux-gnu.zip", "sha256": "1bd35139f9c0834e9b79d251584109cbe645954262f6378de313dae527d98e2c", "archive": "zip", "entry": "deno" }
        ],
        "windows/amd64": [
          { "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-x86_64-pc-windows-msvc.zip", "sha256": "a450f28de01bcad49005eb4a1963883e871c19a0a1f642292882e5d079f3482d", "archive": "zip", "entry": "deno.exe" }
        ],
        "windows/arm64": [
          { "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-aarch64-pc-windows-msvc.zip", "sha256": "e596785f62cff5b634258f31b09bb13dc4ed5d545e8a6daad387d48821ca009f", "archive": "zip", "entry": "deno.exe" }
        ],
        "darwin/amd64": [
          { "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-x86_64-apple-darwin.zip", "sha256": "23cf3f22b41bed39eb3b417f75420125241a6813f82d2e13c582b3d7da54f26c", "archive": "zip", "entry": "deno" }
        ],
        "darwin/arm64": [
          { "url": "https://github.com/denoland/deno/releases/download/v2.9.10/deno-aarch64-apple-darwin.zip", "sha256": "ca251cc3a3e5372d6e3e45fe897f618b85b810996d23397d5c07c2581e7d0b85", "archive": "zip", "entry": "deno" }
        ]
      }
    }
  }
}
*/

var VIDEO = /\.(mp4|mkv|mov|webm|m4v)$/i;
var BUSY_MS = 150000;
var RETRY_MISS_DAYS = 30;

function num(v, def, lo, hi) {
  var n = Number(v);
  return isFinite(n) && n >= lo && n <= hi ? Math.floor(n) : def;
}

function cacheName(id) {
  return "trailers/" + id + ".mp4";
}

// A trailer kept next to the movie wins over a downloaded one.
function localTrailer(id) {
  var inFolder = jakplyn.library.files(id, "trailers");
  for (var i = 0; i < inFolder.length; i++) {
    if (VIDEO.test(inFolder[i].name)) return { itemId: id, folder: "trailers", name: inFolder[i].name };
  }
  var beside = jakplyn.library.files(id, "");
  for (var j = 0; j < beside.length; j++) {
    var n = beside[j].name.toLowerCase();
    if (n.indexOf("-trailer.") >= 0 && VIDEO.test(n)) return { itemId: id, folder: "", name: beside[j].name };
  }
  return null;
}

function cached(id) {
  return jakplyn.files.size(cacheName(id)) > 0;
}

// waiting/installing count: a fetch waits for yt-dlp to finish installing.
// YouTube now serves H.264 and AAC as separate streams, so ffmpeg is needed to join them.
function canFetch() {
  if (!jakplyn.ffmpeg()) return false;
  var st = jakplyn.tools.status();
  for (var i = 0; i < st.length; i++) {
    if (st[i].name === "yt-dlp") return st[i].state === "ready" || st[i].state === "waiting" || st[i].state === "installing";
  }
  return false;
}

function movie(id) {
  var it = jakplyn.library.item(id);
  return it && it.kind === "movie" ? it : null;
}

function download(it, timeoutSec) {
  if (localTrailer(it.id) || cached(it.id)) return;
  var q = num(jakplyn.settings().maxQuality, 1080, 360, 2160);
  if (q !== 720 && q !== 1080) q = 1080;
  var ffmpeg = jakplyn.ffmpeg();
  if (!ffmpeg) throw new Error("the server has no ffmpeg, which is needed to download trailers");
  // Roku and browsers both play H.264/AAC MP4.
  var format = "bv*[vcodec^=avc1][height<=" + q + "]+ba[acodec^=mp4a]/b[ext=mp4][vcodec^=avc1][height<=" + q + "]";
  var out = jakplyn.files.path(cacheName(it.id));
  jakplyn.files.mkdir("trailers");
  var args = [
    "--no-playlist", "--no-progress", "--no-colors",
    "--max-downloads", "1",
    "--match-filter", "duration <= 420 & !is_live",
    "-f", format,
    "--merge-output-format", "mp4",
    "-o", out,
    "--ffmpeg-location", ffmpeg,
  ];
  var deno = jakplyn.tools.path("deno");
  if (deno) args.push("--js-runtimes", "deno:" + deno);
  var query = it.title + (it.year ? " " + it.year : "") + " official trailer";
  args.push("ytsearch5:" + query);

  // Exit code 101 means it stopped after --max-downloads: the normal finish here.
  var r = jakplyn.tools.run("yt-dlp", args, { timeoutSec: timeoutSec });
  removeLeftovers(it.id);
  if (cached(it.id)) return;
  var why = r.timedOut
    ? "the download took too long"
    : r.code === 0 || r.code === 101
      ? "no matching video found"
      : (r.stderr || r.stdout || "exit code " + r.code).trim().split("\n").pop();
  throw new Error("no trailer downloaded for " + it.title + ": " + why);
}

// yt-dlp's part files and separate audio/video streams, kept if it stopped half way.
function removeLeftovers(id) {
  var list = jakplyn.files.list("trailers");
  for (var i = 0; i < list.length; i++) {
    var n = list[i].name;
    if (n.indexOf(id + ".") === 0 && n !== id + ".mp4") jakplyn.files.remove("trailers/" + n);
  }
}

// One download per movie at a time; a second request waits for the first.
function fetchOnce(it, timeoutSec) {
  var key = "busy:" + it.id;
  var since = jakplyn.store.get(key);
  while (since && Date.now() - since < BUSY_MS) {
    if (cached(it.id)) return;
    jakplyn.sleep(1000);
    since = jakplyn.store.get(key);
  }
  if (cached(it.id)) return;
  jakplyn.store.set(key, Date.now());
  try {
    download(it, timeoutSec);
  } finally {
    jakplyn.store.delete(key);
  }
}

jakplyn.route("GET /check/{id}", function (req) {
  var it = movie(req.params.id);
  if (!it) return { json: { hasTrailer: false, canFetch: false } };
  return { json: { hasTrailer: !!localTrailer(it.id) || cached(it.id), canFetch: canFetch() } };
});

jakplyn.route("GET /trailer/{id}", function (req) {
  var it = movie(req.params.id);
  if (!it) return { status: 404, json: { error: "not a movie" } };
  var local = localTrailer(it.id);
  if (local) return { libraryFile: local };
  if (cached(it.id)) return { file: cacheName(it.id), contentType: "video/mp4" };
  return { status: 404, json: { error: "no trailer yet" } };
});

jakplyn.route("POST /trailer/{id}/fetch", function (req) {
  var it = movie(req.params.id);
  if (!it) return { status: 404, json: { error: "item not found" } };
  try {
    fetchOnce(it, 110);
  } catch (e) {
    jakplyn.log(String(e.message || e));
    return { status: 503, json: { error: String(e.message || e) } };
  }
  return { json: { cached: true, url: "/api/addons/trailers/ext/trailer/" + it.id } };
});

jakplyn.route(
  "DELETE /trailer/{id}",
  function (req) {
    jakplyn.files.remove(cacheName(req.params.id));
    return { json: { forgotten: true } };
  },
  { admin: true }
);

function inWindow(start, end, hour) {
  if (start === end) return true;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

jakplyn.job("nightly", function (job) {
  var s = jakplyn.settings();
  var ws = num(s.trailerWindowStart, 1, 0, 23);
  var we = num(s.trailerWindowEnd, 6, 0, 23);
  var limit = num(s.maxPerRun, 5, 1, 50);
  if (!inWindow(ws, we, new Date().getHours())) {
    return "Outside the nightly window (" + ws + ":00-" + we + ":00)";
  }
  var misses = jakplyn.store.get("misses") || {};
  var cutoff = Date.now() - RETRY_MISS_DAYS * 86400000;
  var done = 0, failed = 0, offset = 0;
  while (done + failed < limit) {
    var page = jakplyn.library.items({ kind: "movie", limit: 200, offset: offset });
    if (page.items.length === 0) break;
    for (var i = 0; i < page.items.length && done + failed < limit; i++) {
      if (job.cancelled()) return "Cancelled after " + done + " trailer(s)";
      var pause = job.pauseReason();
      if (pause) return "Paused: " + pause + " (" + done + " downloaded)";
      if (!inWindow(ws, we, new Date().getHours())) return "Window closed after " + done + " trailer(s)";
      var it = page.items[i];
      if ((misses[it.id] || 0) > cutoff || localTrailer(it.id) || cached(it.id)) continue;
      job.progress(Math.round(((done + failed) * 100) / limit), it.title);
      try {
        fetchOnce(it, 300);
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
  return "Downloaded " + done + " trailer(s)" + (failed ? ", " + failed + " not found" : "");
});
