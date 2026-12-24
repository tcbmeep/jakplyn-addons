# JAKPLYN Add-ons

Add-ons for the JAKPLYN media server. Nothing here is part of the server itself: each add-on is
installed by the server's admin, who sees and approves what it may do before any of it runs.

## Install

**The whole repository (recommended).** In the JAKPLYN web admin, open **Plugins → Add-on →
Repositories** and add:

```
https://raw.githubusercontent.com/tcbmeep/jakplyn-addons/main/repository.json
```

Every add-on listed here then shows up with an **Install** button, and newer versions show
**Update**.

**One add-on by link.** Use **From a URL** with the add-on's raw link, for example:

```
https://raw.githubusercontent.com/tcbmeep/jakplyn-addons/main/trailers/trailers.js
```

**Pasted.** Use **Paste code** and paste the whole file.

## Add-ons

| Add-on | What it does | Needs |
|---|---|---|
| [TMDb Metadata](tmdb-metadata/tmdb-metadata.js) | Titles, plots, cast and crew, age ratings, collections, keywords and every season's episodes from The Movie Database, plus posters, backgrounds, clear logos and episode stills. Set it up in **Admin → Metadata**. This product uses the TMDB API but is not endorsed or certified by TMDB. | Your own free TMDb API key (personal use). |
| [OMDb Metadata](omdb-metadata/omdb-metadata.js) | Titles, full plots, cast, age ratings, episode lists, IMDb, Rotten Tomatoes and Metacritic ratings, awards and posters from the Open Movie Database. Set it up in **Admin → Metadata**. | Your own OMDb API key: free for 1,000 requests a day; Patreon keys raise the limit and unlock high-resolution posters. |
| [IMDb Metadata](imdb-metadata/imdb-metadata.js) | Titles, plots, age ratings, cast and crew, keywords, IMDb rating and votes, Metascore and every season's episodes from IMDb, plus posters, backgrounds and episode stills. Set it up in **Admin → Metadata**. IMDb allows only personal, non-commercial use of its data. | Nothing: no API key needed. |
| [TVmaze Metadata](tvmaze-metadata/tvmaze-metadata.js) | TV show plots, genres, network, cast and crew, every season's episodes with plots and stills, posters, backgrounds and title logos from TVmaze. Set it up in **Admin → Metadata**. Data from TVmaze, licensed CC BY-SA. | Nothing: no API key needed. |
| [Weather](weather/weather.js) | The temperature, the sky and today's high and low next to the clock on the Roku screensaver. Each Roku enters its own ZIP code under **Settings → Weather ZIP code**. Weather data by Open-Meteo.com, free for personal use. | Nothing: no API key needed. |
| [Movie Trailers](trailers/trailers.js) | A **Trailers** button on movies (Roku and web). Plays the movie's own trailer file if there is one (`Movie (2020)/trailers/*.mp4` or `Movie (2020)-trailer.mp4`), otherwise downloads it with yt-dlp as H.264/AAC MP4. Optional nightly download job. | The server's ffmpeg. yt-dlp and deno are downloaded by the add-on itself. |
| [TV Theme Songs](theme-songs/theme-songs.js) | Plays a show's theme while you browse it. Uses the show's own `theme.mp3` (or `.m4a`, `.flac`, `.ogg`, `.wav`) if there is one, otherwise downloads it with yt-dlp and saves a loudness-normalised MP3. Optional nightly download job. | The server's ffmpeg. yt-dlp and deno are downloaded by the add-on itself. |
| [24/7 Live Channels](live-channels/live-channels.js) | Genre, decade, TV and series-marathon channels built from your own library, with a 48-hour schedule rebuilt daily. Admins can hide channels. | Nothing. |
| [Official Direct HLS News](live-news/live-news.js) | Free 24/7 broadcaster news streams that players open directly (no transcoding on the server). Look up your local stations by town or ZIP code (FCC records) and save the ones you want, or add any stream you have the link to. | Nothing. |
| [OpenSubtitles Downloader](opensubtitles/opensubtitles.js) | Downloads missing subtitles in your languages, matched by file fingerprint or TMDb/IMDb id, never by title alone, and lets viewers search and pick subtitles from the player. Saves them next to the video and never replaces a file. | A free OpenSubtitles.com API key. |
| [WD My Cloud PR4100](profiles/wd-pr4100.json) | Device profile: sets playback to what the PR4100's GPU can do (VA-API H.264) and shows its fan speed and temperatures. Switches on only on a PR4100. | Nothing. |
| [Linux Host Sensors](profiles/linux-host.json) | Device profile: shows CPU temperature, load and memory on any Linux server. Changes no settings. | Nothing. |

## How it stays safe

- The admin approves a list of permissions before installing, and again for any new permission
  an update asks for.
- `repository.json` carries a SHA-256 checksum for every add-on. The server refuses a file
  whose checksum does not match, and refuses to load an installed add-on that changed on disk.
- Code add-ons run in a sandbox inside the server. They can only reach the library, the
  network hosts, ffmpeg and the programs their manifest declares. Writing next to your videos
  needs its own permission (`subtitles`), which only adds new subtitle files.
- Programs an add-on brings (such as yt-dlp) are pinned to a download link and SHA-256 for each
  platform. They run with the same access as the server, which the approval screen says.

## Writing an add-on

There are two kinds.

**Code add-on**: one JavaScript file that starts with a manifest comment:

```js
/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "hello",
  "name": "Hello",
  "version": "1.0.0",
  "author": "You",
  "description": "Says hello.",
  "permissions": { "library": false, "ffmpeg": false, "network": [] },
  "settings": [{ "key": "name", "label": "Name", "type": "string", "default": "world" }]
}
*/
jakplyn.route("GET /hi", function (req) {
  return { json: { hello: jakplyn.settings().name, user: req.user.username } };
});
```

Its routes are served under `/api/addons/<id>/ext/` to signed-in users (add `{ admin: true }` as a
third argument for admin-only routes). [trailers.js](trailers/trailers.js) is a complete example
using the library, ffmpeg, declared programs (`tools`) and a scheduled job.

**Device profile**: a JSON file (`"jakplyn": "profile/1"`) with no code. It lists rules that
detect a machine (`os`, `arch`, `fileExists`, `anyExists`, `glob`, `fileContains`), the playback
settings to apply on it, and sensors to read from `/sys`, `/proc` or `/tmp`. Switching a profile
off puts back the settings it replaced.

The full reference (every call, limits, jobs, programs, profiles and publishing) is in
[AUTHORING.md](AUTHORING.md).

To list an add-on in this repository, add the file and an entry in `repository.json` with its
version and SHA-256 (`sha256sum file.js`). Files are stored byte for byte (see `.gitattributes`),
so the checksum stays valid.
