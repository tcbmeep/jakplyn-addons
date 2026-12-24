/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "live-news",
  "name": "Official Direct HLS News",
  "version": "2.1.0",
  "author": "JAKPLYN",
  "category": "live",
  "description": "Free official 24/7 broadcaster HLS news streams, played directly by clients with no server transcoding, plus optional local stations for your state.",
  "permissions": {
    "network": [
      "content.uplynk.com",
      "*.cbsnews.com",
      "dai2.xumo.com",
      "*.amagi.tv",
      "bloomberg.com",
      "*.bloomberg.com",
      "*.wurl.tv",
      "247wlive.foxweather.com",
      "iptv-org.github.io"
    ]
  },
  "settings": [
    { "key": "localState", "label": "Local Stations: State", "type": "select", "default": "off", "options": ["off", "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"], "description": "Adds your state's local network stations (ABC, CBS, NBC, FOX, CW, PBS and others) and local news channels, from the public iptv-org channel list. These are community-listed streams, refreshed daily; some may be down." },
    { "key": "localAll", "label": "Local Stations: All Channels", "type": "bool", "default": false, "description": "Also add the state's other local channels (city, legislative, religious and so on), not only network stations and news." },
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

var NETWORKS = /^(ABC|CBS|NBC|FOX|CW|PBS|MyNetworkTV|Telemundo|Univision|UniMas|ION)\.us@/i;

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

function attr(line, key) {
  var m = new RegExp(key + '="([^"]*)"').exec(line);
  return m ? m[1] : "";
}

// One M3U playlist into stations: network affiliates and news only, unless every channel is wanted.
function parseM3U(text, all) {
  var lines = String(text).split(/\r?\n/);
  var out = [], seen = {};
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (line.indexOf("#EXTINF") !== 0) continue;
    var url = "";
    for (var k = i + 1; k < lines.length; k++) {
      var u = lines[k].trim();
      if (!u || u.charAt(0) === "#") continue;
      url = u;
      break;
    }
    if (!/^https?:\/\//i.test(url)) continue;
    var tvg = attr(line, "tvg-id");
    var group = attr(line, "group-title");
    if (!all && !NETWORKS.test(tvg) && !/news/i.test(group)) continue;
    var key = tvg || url;
    if (seen[key]) continue;
    seen[key] = true;
    var name = line.slice(line.lastIndexOf('"') + 1);
    name = name.slice(name.indexOf(",") + 1).replace(/\s*\((\d+p|\d+i)\)/gi, "").replace(/\s*\[[^\]]*\]/g, "").trim();
    if (!name) continue;
    out.push({ number: 420 + out.length, id: "local-" + key.replace(/[^A-Za-z0-9]+/g, "-").toLowerCase(), name: name, region: "local", streamUrl: url, logo: attr(line, "tvg-logo") });
  }
  return out.slice(0, 40);
}

// The state's playlist is fetched at most once a day; the last good list stays if a fetch fails.
function localStations() {
  var st = String(setting("localState") || "off").trim().toLowerCase();
  if (!/^[a-z]{2}$/.test(st)) return [];
  var all = setting("localAll") === true || setting("localAll") === "true";
  var cache = jakplyn.store.get("local") || {};
  var fresh = cache.state === st && cache.all === all && Date.now() - (cache.at || 0) < 86400000;
  if (fresh) return cache.channels || [];
  try {
    var r = jakplyn.http.get("https://iptv-org.github.io/iptv/subdivisions/us-" + st + ".m3u", { timeoutSec: 10 });
    if (r.status === 200) {
      var list = parseM3U(r.text, all);
      jakplyn.store.set("local", { state: st, all: all, at: Date.now(), channels: list });
      return list;
    }
  } catch (e) {
    jakplyn.log("local stations: " + String(e.message || e));
  }
  return cache.state === st ? cache.channels || [] : [];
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
  // Local and your own stations are played by the TV straight from their own servers, so the
  // server's link check (limited to the hosts above) does not cover them.
  if (!kidOnly) {
    var extra = localStations().concat(customStations());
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
