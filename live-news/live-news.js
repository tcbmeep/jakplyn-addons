/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "live-news",
  "name": "Official Direct HLS News",
  "version": "2.1.1",
  "author": "JAKPLYN",
  "category": "live",
  "description": "Free official 24/7 broadcaster HLS news streams, played directly by clients with no server transcoding, plus any station streams you add yourself.",
  "permissions": {
    "network": [
      "content.uplynk.com",
      "*.cbsnews.com",
      "dai2.xumo.com",
      "*.amagi.tv",
      "bloomberg.com",
      "*.bloomberg.com",
      "*.wurl.tv",
      "247wlive.foxweather.com"
    ]
  },
  "settings": [
    { "key": "customStations", "label": "Your Own Stations", "type": "string", "default": "", "description": "Streams you have the link to, as Name | stream URL, separated by semicolons. Example: My Station | https://example.com/live.m3u8" }
  ]
}
*/

var CATALOG = [
  { number: 410, id: "abc-news", name: "ABC News Live", region: "national", streamUrl: "https://content.uplynk.com/channel/3324f2467c414329b3b0cc5cd987b6be.m3u8" },
  { number: 411, id: "cbs-news", name: "CBS News 24/7", region: "national", streamUrl: "https://cbsn-us.cbsnstream.cbsnews.com/out/v1/55a8648e8f134e82a470f83d562deeca/master.m3u8" },
  { number: 412, id: "nbc-news", name: "NBC News NOW", region: "national", streamUrl: "https://dai2.xumo.com/amagi_hls_data_xumo1212A-xumo-nbcnewsnow/CDN/playlist.m3u8" },
  { number: 413, id: "livenow-fox", name: "LiveNOW from FOX", region: "national", streamUrl: "https://fox-foxnewsnow-samsungus.amagi.tv/playlist.m3u8" },
  { number: 414, id: "scripps", name: "Scripps News", region: "national", streamUrl: "https://content.uplynk.com/channel/4bb4901b934c4e029fd4c1abfc766c37.m3u8" },
  { number: 415, id: "bloomberg", name: "Bloomberg Originals", region: "national", streamUrl: "https://bloomberg.com/media-manifest/streams/us.m3u8" },
  { number: 416, id: "reuters", name: "Reuters TV", region: "national", streamUrl: "https://reuters-reutersnow-1-eu.rakuten.wurl.tv/playlist.m3u8" },
  { number: 417, id: "fox-weather", name: "FOX Weather", region: "national", streamUrl: "https://247wlive.foxweather.com/stream/index.m3u8", kidSafe: true }
];

function setting(key) {
  return jakplyn.settings()[key];
}

// "Name | URL; Name | URL" from the settings; anything without a web link is skipped.
function customStations() {
  var out = [];
  var parts = String(setting("customStations") || "").split(";");
  for (var i = 0; i < parts.length; i++) {
    var bar = parts[i].indexOf("|");
    if (bar < 0) continue;
    var name = parts[i].slice(0, bar).trim();
    var url = parts[i].slice(bar + 1).trim();
    if (!name || !/^https?:\/\//i.test(url)) continue;
    out.push({ number: 460 + out.length, id: "custom-" + (out.length + 1), name: name, region: "custom", streamUrl: url });
  }
  return out;
}

// Channels count as healthy until a check says otherwise.
function withHealth(ch, health) {
  var h = health[ch.id];
  return {
    number: ch.number, id: ch.id, name: ch.name, region: ch.region, streamUrl: ch.streamUrl,
    kidSafe: !!ch.kidSafe, healthy: h ? h.healthy : true, lastCheck: h ? h.lastCheck : ""
  };
}

jakplyn.route("GET /channels", function (req) {
  var includeDown = req.query.all === "1";
  var kidOnly = req.query.kidSafe === "1";
  var health = jakplyn.store.get("health") || {};
  var out = [];
  for (var i = 0; i < CATALOG.length; i++) {
    var ch = withHealth(CATALOG[i], health);
    if ((kidOnly && !ch.kidSafe) || (!includeDown && !ch.healthy)) continue;
    out.push(ch);
  }
  // Your own stations are played by the TV straight from their own servers, so the server's link
  // check (limited to the hosts above) does not cover them.
  if (!kidOnly) {
    var extra = customStations();
    for (var j = 0; j < extra.length; j++) {
      var x = extra[j];
      out.push({ number: x.number, id: x.id, name: x.name, region: x.region, streamUrl: x.streamUrl, logo: x.logo || "", kidSafe: false, healthy: true, lastCheck: "" });
    }
  }
  return { json: { channels: out } };
});

// A stream is alive if its server answers: a redirect to a CDN, or a playlist too big to read here,
// still counts.
function alive(url) {
  try {
    var r = jakplyn.http.get(url, { timeoutSec: 6, maxBytes: 262144 });
    return r.status >= 200 && r.status < 400;
  } catch (e) {
    var msg = String(e.message || e);
    return msg.indexOf("redirected to") >= 0 || msg.indexOf("larger than") >= 0;
  }
}

jakplyn.route("POST /check", function () {
  var now = new Date().toISOString();
  var health = jakplyn.store.get("health") || {};
  var checked = 0, healthy = 0;
  for (var i = 0; i < CATALOG.length; i++) {
    var ch = CATALOG[i];
    checked++;
    var ok = alive(ch.streamUrl);
    health[ch.id] = { healthy: ok, lastCheck: now };
    if (ok) healthy++;
  }
  jakplyn.store.set("health", health);
  return { json: { checked: checked, healthy: healthy, at: now } };
}, { admin: true });
