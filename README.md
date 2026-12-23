# JAKPLYN Add-ons

Add-ons for the JAKPLYN media server. Nothing here is part of the server itself: each add-on is
installed by the server's admin, who sees and approves what it may do before any of it runs.

## Install

**The whole repository (recommended).** In the JAKPLYN web admin, open **Plugins → Add Add-on →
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
| [Movie Trailers](trailers/trailers.js) | A **Trailers** button on movies (Roku and web). Plays the movie's own trailer file if there is one (`Movie (2020)/trailers/*.mp4` or `Movie (2020)-trailer.mp4`), otherwise downloads it with yt-dlp as H.264/AAC MP4. Optional nightly download job. | The server's ffmpeg. yt-dlp and deno are downloaded by the add-on itself. |

## How it stays safe

- The admin approves a list of permissions before installing, and again for any new permission
  an update asks for.
- `repository.json` carries a SHA-256 checksum for every add-on. The server refuses a file
  whose checksum does not match, and refuses to load an installed add-on that changed on disk.
- Code add-ons run in a sandbox inside the server. They can only reach the library, the
  network hosts, ffmpeg and the programs their manifest declares.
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

To list an add-on in this repository, add the file and an entry in `repository.json` with its
version and SHA-256 (`sha256sum file.js`). Files are stored byte for byte (see `.gitattributes`),
so the checksum stays valid.
