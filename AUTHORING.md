# Writing JAKPLYN plugins

This guide covers everything a plugin can do, and the limits the server holds it to. The plugins in
this repository are working examples. [trailers.js](trailers/trailers.js) uses nearly every feature;
[live-news.js](live-news/live-news.js) is a small one.

- [Two kinds of plugin](#two-kinds-of-plugin)
- [A first plugin](#a-first-plugin)
- [The manifest](#the-manifest)
- [Permissions](#permissions)
- [Settings](#settings)
- [Routes](#routes)
- [Scheduled jobs](#scheduled-jobs)
- [The `jakplyn` object](#the-jakplyn-object)
- [Programs a plugin brings (`tools`)](#programs-a-plugin-brings-tools)
- [Limits](#limits)
- [Device profiles](#device-profiles)
- [Publishing](#publishing)
- [Testing](#testing)

## Two kinds of plugin

| | Code plugin | Device profile |
|---|---|---|
| File | One `.js` file | One `.json` file |
| Format tag | `"jakplyn": "addon/1"` | `"jakplyn": "profile/1"` |
| Runs code | Yes, in a sandbox inside the server | No |
| Can | Serve routes, run scheduled jobs, read the library, call allowed hosts, run ffmpeg and its own programs, add subtitle files | Apply playback settings on a matching machine, show hardware sensors |

## A first plugin

```js
/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "hello",
  "name": "Hello",
  "version": "1.0.0",
  "author": "You",
  "description": "Says hello and counts the movies.",
  "permissions": { "library": true },
  "settings": [
    { "key": "greeting", "label": "Greeting", "type": "string", "default": "Hello" }
  ]
}
*/
jakplyn.route("GET /hi", function (req) {
  var movies = jakplyn.library.items({ kind: "movie", limit: 1 }).total;
  return { json: { text: jakplyn.settings().greeting + ", " + req.user.username, movies: movies } };
});
```

Install it with **Plugins → Add Plugins → Paste code**, switch it on, then open
`/api/addons/hello/ext/hi` while signed in.

The manifest is the first comment in the file and must be valid JSON. It must begin with
`jakplyn-addon`. Everything after the comment is the plugin's code. The server reads the
manifest without running anything, so the admin can see the permissions before any code runs.

## The manifest

| Field | Required | Notes |
|---|---|---|
| `jakplyn` | yes | `"addon/1"` |
| `id` | yes | 2–48 characters: lowercase letters, digits, `-`, `_`. The same id keeps its saved settings and on/off state across reinstalls, so never change it. |
| `name` | yes | Up to 80 characters. |
| `version` | yes | `1.2.3`. Updates are offered when a newer version appears. |
| `author` | no | Defaults to `Unknown`. |
| `description` | no | Up to 1000 characters. Shown on the install screen. |
| `category` | no | Free text such as `media`, `live`, `subtitles`. Defaults to `utility`. |
| `homepage` | no | A link for people who want to know more. |
| `minServer` | no | Lowest server version the plugin needs. Older servers refuse to install it. |
| `updateUrl` | no | `https://` link to the newest copy. Pasted plugins can only update themselves through this. |
| `permissions` | yes | See [Permissions](#permissions). `{}` asks for nothing. |
| `settings` | no | See [Settings](#settings). |
| `jobs` | no | See [Scheduled jobs](#scheduled-jobs). |
| `tools` | no | See [Programs a plugin brings](#programs-a-plugin-brings-tools). |
| `metadata` | no | Makes the plugin a metadata provider. See [Metadata providers](#metadata-providers). |
| `subtitleSearch` | no | Lets viewers search and download subtitles through the plugin. See [Subtitle search](#subtitle-search). |

The server rejects any field it does not know, which catches typos such as `"permission"` before
install.

## Permissions

The admin sees each permission in plain words and approves the list before install. If an update
asks for more, the admin approves the new list. A call the plugin did not ask for throws an error.

| Permission | Allows | Admin sees |
|---|---|---|
| *(always)* | Its own routes, its own data folder, its saved store | "Adds its own pages for signed-in users", "Keeps its own files and saved data" |
| `"library": true` | `jakplyn.library.*` reads: titles, details, file locations, files next to an item, track lists. Serving a file next to an item (`libraryFile`). | "Reads your library…" |
| `"network": ["api.example.com", "*.cdn.example.com"]` | `jakplyn.http.*` to those hosts only. `*.example.com` covers subdomains but not `example.com` itself. Each redirect is checked too. | "Connects to api.example.com" |
| `"ffmpeg": true` | `jakplyn.runFFmpeg` and `jakplyn.ffmpeg()` | A warning: ffmpeg runs with the server's own access |
| `"subtitles": true` | `jakplyn.library.writeSubtitle`. Includes library reads. | "Adds subtitle files next to your videos (never replaces an existing file)" |

Each program in `tools` and each job is listed too. Programs are shown as warnings.

Ask for as little as possible. Admins are more likely to install a plugin with a short list.

## Settings

Settings appear as a form on the plugin's page in the admin. Read them with
`jakplyn.settings()`, which returns `{ key: value }` with the defaults filled in.

```json
"settings": [
  { "key": "apiKey",  "label": "API Key",  "type": "string", "default": "", "secret": true },
  { "key": "maxPerRun", "label": "Max per run", "type": "int", "default": 5, "description": "1-50" },
  { "key": "enabled", "label": "Nightly downloads", "type": "bool", "default": false },
  { "key": "quality", "label": "Quality", "type": "select", "options": ["720p", "1080p"], "default": "1080p" }
]
```

- `type` is `bool`, `string`, `int` or `select` (with `options`).
- `secret: true` is for passwords and keys. The API never sends the value back to a browser, but
  your code reads it normally.
- Values come from an admin form, so check their range in your code (see `num()` in
  [theme-songs.js](theme-songs/theme-songs.js)).

## Routes

```js
jakplyn.route("GET /check/{id}", function (req) { ... });
jakplyn.route("POST /admin/refresh", function (req) { ... }, { admin: true });
jakplyn.route("GET /files/{rest...}", function (req) { ... });
```

A route is served at `/api/addons/<id>/ext/<path>`. Only signed-in users can reach it, and with
`{ admin: true }` only admins. Call `jakplyn.route` at the top level of the file, while the
plugin loads; it cannot be called later. The limit is 64 routes.

**The request** (`req`):

| Field | |
|---|---|
| `method` | `"GET"`, `"POST"`… |
| `path` | The path after `/ext` |
| `params` | `{ id: "…" }` from `{id}` in the pattern |
| `query` | `{ name: "first value" }` |
| `body` | The request body as a **string** (empty for GET), at most 1 MB. Use `JSON.parse(req.body)` for JSON. |
| `user` | `{ id, username, isAdmin }` |

**The answer**: return one of these.

| Return | Sent as |
|---|---|
| `{ json: value }` | JSON |
| `{ text: "…" }` | Plain text, or the `contentType` you set |
| `{ file: "themes/x.mp3", contentType: "audio/mpeg" }` | A file from the plugin's data folder, with range requests (seeking) |
| `{ libraryFile: { itemId, folder, name } }` | A file next to a library item; `folder` is `""` or one folder name such as `"trailers"`. Needs `library`. |
| a string | Plain text |
| `null` / nothing | `204 No Content` |
| any other value | JSON |

Add `status: 404` (or any 100–599 code) to any of the object forms.

A thrown error becomes `500 {"error": "message"}`. While the plugin is switched off, its routes
answer `503`.

**Which clients call your routes.** The JAKPLYN apps already know some plugin ids: `trailers`
(Trailers button), `theme-songs` (theme music), `live-channels` and `live-news` (Live TV). Any
other plugin's routes can be called by scripts, by other tools on your network, or by a future app
feature. A plugin cannot add buttons or screens to the apps by itself.

## Scheduled jobs

Declare each job in the manifest, then give it a handler:

```json
"jobs": [
  { "id": "nightly", "name": "Download missing posters", "intervalMinutes": 180, "heavy": true, "enabled": false }
]
```

```js
jakplyn.job("nightly", function (job) {
  for (var i = 0; i < todo.length; i++) {
    if (job.cancelled()) return "Cancelled after " + i;
    var pause = job.pauseReason();
    if (pause) return "Paused: " + pause;
    job.progress(Math.round(i * 100 / todo.length), todo[i].title);
    work(todo[i]);
  }
  return "Done: " + todo.length + " item(s)";
});
```

- Jobs appear under **Scheduled Tasks** in the admin. Admins can run, disable and reschedule them.
- `intervalMinutes` is at least 5.
- Set `heavy: true` for jobs that load the disk, CPU or network. Heavy jobs run one at a time and
  wait while people are watching or the machine is hot. `job.pauseReason()` returns that reason
  (empty otherwise); stop at a safe point and the next run continues.
- `enabled: true` switches the job on at first install. Once the admin changes it, their choice is
  kept.
- The returned string is shown as the run's result.
- A job may run for up to 6 hours. Check `job.cancelled()` in long loops.

## Metadata providers

JAKPLYN reads local `.nfo` files and artwork itself. Everything from the internet (titles, plots,
cast, ratings, artwork) comes from metadata plugins. Declare what yours supplies in the manifest:

```json
"metadata": {
  "kinds": ["movie", "series"],
  "images": ["poster", "backdrop", "logo", "thumb"],
  "features": ["search", "seasons", "keywords", "ratings"]
}
```

- `kinds`: `movie`, `series`. (Episodes come from `seasons`.)
- `images`: the artwork it can supply. The admin picks which of these to save in **Admin → Metadata**.
- `features`: `search` (the Identify dialog; needs `search` and `byId`), `seasons` (episode lists),
  `keywords`, `ratings` (IMDb, Rotten Tomatoes, Metacritic).

Then hand the server your handlers while the plugin loads. Leave out any you don't offer.

```js
jakplyn.metadata.provide({
  movie:    function (q) { /* { title, year, tmdbId, imdbId, language } */ return item; },
  series:   function (q) { return item; },
  season:   function (q) { /* { tmdbId, imdbId, title, year, season, language } */ return [episode, ...]; },
  search:   function (q) { /* { kind, query, year, language } */ return [{ id, title, year, overview, poster }]; },
  byId:     function (q) { /* { kind, id, language }: id is one your search returned */ return item; },
  keywords: function (q) { /* { kind, tmdbId, imdbId, title, year } */ return ["christmas", ...]; },
  ratings:  function (q) { return { imdb: 7.1, imdbVotes: 300000, rottenTomatoes: 85, metascore: 64 }; }
});
```

Return `null` when you have no match. An item is a plain object; every field is optional except
`title`:

| Field | Example |
|---|---|
| `title`, `sortTitle`, `year`, `overview`, `tagline` | `"Elf"`, `2003` |
| `contentRating` | `"PG"` |
| `rating` | `6.6` (community score out of 10) |
| `runtimeMin` or `runtimeSec` | `97` |
| `genres`, `studios`, `keywords` | `["Comedy"]` |
| `people` | `[{ "name": "Will Ferrell", "role": "Actor", "character": "Buddy", "photo": "https://…" }]`; `role` is `Actor`, `Director`, `Writer`, `Producer` or `Composer`. `photo` is optional: the server downloads it, from a host in your `network` permission, the first time someone views that person. |
| `tmdbId`, `imdbId`, `collection` | `"10719"`, `"tt0319343"` |
| `ratings` | as returned by `ratings` |
| `images` | `{ "poster": url, "backdrop": url, "logo": url, "thumb": url }` |
| `season`, `episode` | episode objects only |

How the server uses them:

- `.nfo` files come first, then each provider in the order the admin set. A provider only fills
  what the ones before it left empty.
- Once one provider has found a title, the next ones are asked with its `tmdbId` and `imdbId`.
- The server downloads artwork itself, only from hosts in your `network` permission, and never
  replaces artwork already on disk during a scan.
- `q.language` is the admin's preferred metadata language (`en`, `de`, `pt-BR`).
- Throw an error whose message starts with `nokey:` when no API key is set, and with `stop:` when
  the key is rejected or a daily limit is used up. The server then pauses your plugin for an hour
  instead of asking for every title.
- Each call has 45 seconds.

[tmdb-metadata.js](tmdb-metadata/tmdb-metadata.js) and [omdb-metadata.js](omdb-metadata/omdb-metadata.js)
are complete examples.

## Subtitle search

The apps' Subtitles window searches through whichever enabled plugin declares `subtitleSearch`.
They never look for a plugin by its id. The plugin needs the `subtitles` permission.

```json
"subtitleSearch": { "source": "OpenSubtitles" }
```

`source` is the service's name as viewers see it ("Searching OpenSubtitles..."), up to 40
characters. If more than one plugin declares a subtitle search, the apps use the first by name.

The plugin answers three routes:

| Route | Answer |
|---|---|
| `GET /status` | `{ configured, languages }`: `configured` is false until the plugin can search (an API key is missing, for example); `languages` are codes such as `en`, preferred first. |
| `GET /item/{id}/search?lang=en` | `{ results: [...] }`, best first. Each result has `fileId`, and may have `release`, `fileName`, `downloadCount`, `moviehashMatch` (made from this exact file), `releaseMatch` (made for the same release: source, resolution, encode, group), `hearingImpaired`, `machineTranslated` and `fromTrusted`. The apps show results in the order given, so put the best match first. |
| `POST /item/{id}/download` | Body `{ fileId, lang }`. Writes the file with `library.writeSubtitle` and answers `{ saved: true, file }`, the new file's name. |

An error answers with a status of 400 or more and `{ error }`; the apps show `error` to the viewer.
[opensubtitles.js](opensubtitles/opensubtitles.js) is a complete example.

## The `jakplyn` object

This is the plugin's only way to reach the server. There is no Node.js, no browser, no
`require`, no `fetch` and no `setTimeout`. Every call is **synchronous**: it returns when it is
done, so write plain loops, not promises.

Calls that fail throw an `Error` you can catch with `try/catch`.

### General

| Call | |
|---|---|
| `jakplyn.version` | Server version, such as `"1.4.0"` |
| `jakplyn.addon` | `{ id, version, platform }`, where platform is like `"linux/amd64"` |
| `jakplyn.settings()` | Current settings |
| `jakplyn.log(...)`, `console.log(...)`, `console.error(...)` | A line in the plugin's log: the latest lines show on its page in the admin, and every line goes to the server log as `[PLUGIN <id>]` |
| `jakplyn.sleep(ms)` | Wait 0–60000 ms (for rate limits) |

### `jakplyn.store`: small saved values

Survives restarts and updates. Values are anything JSON can hold.

| Call | |
|---|---|
| `get(key)` | The value, or `null` |
| `set(key, value)` | Throws once the store would pass 1 MB or 2000 keys |
| `delete(key)` | |
| `keys()` | All keys |

Use files for anything bigger (see the sharded `checked/` records in
[opensubtitles.js](opensubtitles/opensubtitles.js)).

### `jakplyn.files`: the plugin's data folder

Paths are relative, like `"themes/abc.mp3"`. Paths that try to leave the folder (`..`, absolute
paths, backslashes) throw.

| Call | |
|---|---|
| `path(rel)` | Full path on disk, to hand to a program |
| `exists(rel)` | |
| `size(rel)` | Bytes, or `-1` if missing or a folder |
| `list(rel)` | `[{ name, dir, size }]`, at most 1000 |
| `mkdir(rel)` | Creates parent folders too |
| `readText(rel)` | At most 1 MB |
| `writeText(rel, text)` | At most 1 MB; creates parent folders |
| `move(from, to)` | Rename inside the folder, replacing `to`. Use this to make a finished file appear in one step: write to `x.tmp`, then move it to `x`. |
| `remove(rel)` | File or folder |

### `jakplyn.library`: needs `library` (or `subtitles`)

An item is
`{ id, libraryId, kind, title, sortTitle, year, seriesId, seasonNum, episodeNum, overview, genres, tmdbId, imdbId, filePath, fileSize, runtimeSec, fileDurationSec, dateAdded, contentRating, hasPoster, hasBackdrop }`.
`kind` is `movie`, `series`, `season` or `episode`.
`runtimeSec` is the metadata's runtime, in rounded minutes, or 0. `fileDurationSec` is how long the file itself plays, once the server has read it; it is missing until then, and on older servers. Use it for anything timed to playback.

| Call | |
|---|---|
| `item(id)` | An item, or `null` |
| `items({ kind, libraryId, seriesId, search, limit, offset })` | `{ items, total }`. `limit` is 1–200 (default 100); page with `offset`. Extras are not listed. |
| `files(id, folder)` | `[{ name, size }]` beside the item's file, or inside one folder there (`"trailers"`) |
| `streams(id)` | `[{ type, codec, language, title }]` for the probed tracks |
| `moviehash(id)` | The OpenSubtitles fingerprint of the file, or `""` |
| `writeSubtitle(id, lang, ext, text, opts)` | Needs `subtitles`. Saves `<video>.<lang>.<ext>` beside the video and returns the file name. `lang` is like `en` or `pt-br`; `ext` is `srt`, `vtt`, `ass` or `ssa`. **Throws if that file exists: a subtitle is never replaced.** At most 5 MB. `opts.file` copies a file from the data folder byte for byte instead of `text` (for subtitles that are not UTF-8). |

### `jakplyn.http`: needs `network`

| Call | Returns |
|---|---|
| `get(url, opts)` | `{ status, headers, text, url }`. `url` is the address the answer came from after redirects, for resolving relative links in it; older servers leave it out. |
| `request(method, url, opts)` | `{ status, headers, text, url }`. Methods: GET, HEAD, POST, PUT, PATCH, DELETE. |
| `download(url, rel, opts)` | `{ status, bytes }`; saves into the data folder. Only a `200` is saved, and only once the whole file has arrived. |

`opts` (all optional): `headers` `{ name: value }`, `json` (sent as JSON), `body` (a string; at
most 1 MB), `maxBytes` (answer size; at most 5 MB, or 2 GB for `download`), `timeoutSec` (1–120,
default 30; downloads allow an hour).

Response header names are lowercase. A non-2xx status is returned, not thrown; network errors
and hosts you did not ask for throw. Requests carry `User-Agent: JAKPLYN-addon/<id>` unless you
set your own.

### ffmpeg: needs `ffmpeg`

| Call | |
|---|---|
| `jakplyn.runFFmpeg(args, opts)` | Runs the server's ffmpeg in the data folder. Returns `{ code, stdout, stderr, timedOut }`. `opts.timeoutSec` is 1–1800 (default 120). Output is capped at 1 MB each. |
| `jakplyn.ffmpeg()` | ffmpeg's path, to pass to a program such as yt-dlp (`--ffmpeg-location`) |

## Programs a plugin brings (`tools`)

A plugin can bring its own programs, such as yt-dlp. Each one is pinned to an exact download and
checksum for each platform:

```json
"tools": {
  "yt-dlp": {
    "description": "Downloads the trailer.",
    "version": "2026.12.12",
    "selfTest": ["--version"],
    "platforms": {
      "linux/amd64": [
        { "url": "https://github.com/…/yt-dlp_linux.zip", "sha256": "3749…", "archive": "zip", "entry": "yt-dlp_linux" },
        { "url": "https://github.com/…/yt-dlp_musllinux.zip", "sha256": "8952…", "archive": "zip", "entry": "yt-dlp_musllinux" }
      ],
      "windows/amd64": [ … ]
    }
  }
}
```

- When the plugin is switched on, the server downloads each program for its own platform, checks
  the SHA-256, unpacks it (`archive`: `""` for a plain file, `"zip"` or `"tar.gz"`) and runs it
  with `selfTest` (default `--version`, 2 minutes).
- A platform may list 1–4 builds, which are tried in order until one passes its self-test. For
  example, list a glibc build and then a musl build.
- Platforms are `linux`, `windows`, `darwin` or `freebsd` with `amd64`, `arm64`, `arm` or `386`.
  Leave out a platform you don't support; there the tool stays unavailable.
- Download links must be `https://`.

| Call | |
|---|---|
| `jakplyn.tools.ready(name)` | `true` once installed and tested |
| `jakplyn.tools.status()` | `[{ name, version, state, error }]` |
| `jakplyn.tools.path(name)` | Its path once ready, or `""` |
| `jakplyn.tools.run(name, args, opts)` | Waits for the install if needed, then runs it like `runFFmpeg`. |

Programs run in the data folder with a minimal environment: `PATH`, `HOME`/`USERPROFILE` set to
the data folder, and a private temp folder. Programs are not sandboxed, and the admin is told so.
Pin versions you have tested.

## Limits

| | |
|---|---|
| Package size | 2 MB (download big things as tools or data) |
| Loading the file | 10 seconds |
| A route call | 2 minutes |
| A job run | 6 hours |
| Request body | 1 MB |
| Store | 1 MB, 2000 keys |
| `readText`/`writeText` | 1 MB |
| HTTP answer | 5 MB (downloads 2 GB) |
| Program run | 30 minutes at most (`timeoutSec`) |
| Routes | 64 |

**Global variables are not shared.** Each plugin runs in up to 3 separate engines so that
requests can be answered at the same time. A global set in one request may not exist in the next,
and a global left over from an earlier run may still be there. Keep shared state in
`jakplyn.store` or in files, and reset per-run variables at the start of a job.

Code that runs forever is stopped at the time limit.

## Device profiles

A profile makes settings that suit one kind of machine and shows its sensors. It contains no
code. The manifest fields (`id`, `name`, `version`, …) sit at the top level:

```json
{
  "jakplyn": "profile/1",
  "id": "my-nas",
  "name": "My NAS",
  "version": "1.0.0",
  "author": "You",
  "description": "VA-API playback and fan speed for My NAS.",
  "detect": [
    { "os": "linux" },
    { "fileExists": "/usr/sbin/my_nas_tool" },
    { "glob": "/dev/dri/renderD*" }
  ],
  "apply": {
    "playback": { "hwAccel": "vaapi", "vaapiDevice": "${renderNode}", "hwEncoding": true }
  },
  "sensors": [
    { "id": "fan", "label": "Fan", "unit": "RPM", "file": "/tmp/fan_rpm", "maxAgeSec": 120 },
    { "id": "cpu", "label": "CPU", "unit": "C", "glob": "/sys/class/thermal/thermal_zone*/temp", "scale": 0.001, "reduce": "max" }
  ]
}
```

**`detect`**: every rule must hold, or the profile won't switch on. Each rule sets exactly one of:

| Rule | |
|---|---|
| `os` / `arch` | Such as `"linux"`, `"amd64"` |
| `fileExists` | An absolute path |
| `anyExists` | A list of absolute paths, one is enough |
| `glob` | An absolute pattern, at least one match |
| `fileContains` | `{ "path", "text" }`; the path must be in `/sys`, `/proc`, `/tmp` or `/etc/os-release` |

**`apply.playback`**: only these settings can be changed:
`hwAccel` (`none`, `vaapi`, `qsv`, `nvenc`, `videotoolbox`, `rkmpp`), `vaapiDevice`
(`/dev/dri/renderDNNN` or `${renderNode}` for the first GPU found), `hwEncoding`,
`lowPowerEncoder`, `allowHEVCEncode`, `allowAV1Encode`, `threads`, `h264Preset`, `h264Crf`,
`hevcCrf`, `maxBitrateMbps`, `remoteBitrateMbps`, `maxConcurrentTranscodes`,
`enableThrottling`, `throttleDelaySec`, `transcodeIdleSec`, `audioBitrateKbps`,
`hlsSegmentSec`, `enableToneMapping`, `enableVppToneMapping`.
Program paths can't be set, so a profile can never make the server run another program. When the
profile is switched off, the earlier values come back. A value the admin changed in the meantime
is left as the admin set it.

**`sensors`**: at most 16. Each reads the first number in a `file` or in every file matching a
`glob` (in `/sys`, `/proc` or `/tmp`).

| Field | |
|---|---|
| `scale` | Multiplier (`0.001` for millidegrees) |
| `reduce` | For globs: `max`, `min`, `avg` or `first` |
| `maxAgeSec` | Ignore the file if it hasn't changed for this long |
| `min` / `max` | Ignore readings outside this range |

**`power`**: optional. The machine's power model; with it, the Dashboard shows the machine's
power use and electricity cost while the profile is switched on. Without a profile that has one,
no power use is shown, because a guess for unknown hardware would be wrong. The estimate in watts
adds up these parts:

| Field | |
|---|---|
| `baseWatts` | The machine idle, with no drives counted (above 0) |
| `spinningDriveWatts` | Each hard drive that is spinning |
| `sleepingDriveWatts` | Each hard drive that is asleep |
| `cpuMaxWatts` | Extra at 100% CPU, scaled by the load |
| `streamWatts` | Extra while anything is playing |
| `diskWattsPerMBs` / `diskMaxWatts` | Extra per MB/s of disk traffic, up to the maximum |

Watts fields run from 0 to 500; `diskWattsPerMBs` from 0 to 10.

## Publishing

**One file.** Host the `.js` or `.json` anywhere on `https://` and share the link. Admins use
**From a URL**. Updates come from the same link.

**A repository.** A `repository.json` lists several plugins:

```json
{
  "jakplyn": "repository/1",
  "name": "My Plugins",
  "addons": [
    {
      "id": "hello",
      "name": "Hello",
      "version": "1.0.0",
      "kind": "script",
      "description": "Says hello.",
      "author": "You",
      "url": "https://raw.githubusercontent.com/you/your-repo/main/hello/hello.js",
      "sha256": "64 hex characters"
    }
  ]
}
```

- `kind` is `script` or `profile`.
- `sha256` must match the file exactly (`sha256sum hello.js`). The server refuses a file that
  doesn't match.
- Keep each entry's `id` and `version` the same as the file's manifest. The install screen shows the file's own manifest.
- Bump `version` on every change, or servers won't offer the update.

**Git and line endings.** Git may rewrite line endings, which changes the file and breaks the
checksum. Add a `.gitattributes` with `* -text` so files are stored byte for byte, as this
repository does. After pushing, download the raw file and check its checksum once.

**Plain `http://`** is only accepted for addresses on the admin's own network, for testing.

## Testing

1. Paste the file into **Plugins → Add Plugins → Paste code**. The preview shows parse errors and the
   permission list before anything runs.
2. Switch it on. If the code fails to load, switching it on reports the error.
3. Call your routes while signed in. The plugin's page shows its log; use `jakplyn.log` freely.
4. Start jobs from **Scheduled Tasks** with **Run**.
5. To try a change, paste the new version with a higher `version`. Settings and the on/off state
   are kept because the `id` stays the same.
