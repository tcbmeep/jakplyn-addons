/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "live-news",
  "name": "Official Direct HLS News",
  "version": "2.2.0",
  "author": "JAKPLYN",
  "category": "live",
  "description": "Free official 24/7 broadcaster HLS news streams, played directly by clients with no server transcoding, plus your local stations: look them up by town or ZIP code from FCC records and save the ones you want.",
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
      "transition.fcc.gov",
      "geocoding-api.open-meteo.com"
    ]
  },
  "settings": [
    { "key": "localRadius", "label": "Local Stations: Search Radius (miles)", "type": "int", "default": 60, "description": "How far from your town or ZIP code to look for licensed TV stations." },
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

// ---------- Local stations: FCC records near a town or ZIP code ----------

var FCC_LIST = "fcc-tv-stations.txt";
var STATES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico" };

// Stream links checked against the station's own website or app, by call sign. Only a link the
// station itself publishes goes here; a station without one can still be saved with a link the
// admin pastes.
var VERIFIED = {
};

// Every licensed full-power and distributed digital station, from the FCC's TV query, kept for a week.
function fccStations() {
  var cached = jakplyn.store.get("fccAt") || 0;
  if (!jakplyn.files.exists(FCC_LIST) || Date.now() - cached > 7 * 86400000) {
    try {
      var r = jakplyn.http.get("https://transition.fcc.gov/fcc-bin/tvq?serv=DT&status=LIC&list=4&dlat2=&size=9", { timeoutSec: 60 });
      if (r.status === 200 && r.text.length > 10000) {
        jakplyn.files.writeText(FCC_LIST, r.text);
        jakplyn.store.set("fccAt", Date.now());
      }
    } catch (e) {
      jakplyn.log("FCC station list: " + String(e.message || e));
    }
  }
  if (!jakplyn.files.exists(FCC_LIST)) return [];
  var out = [];
  var lines = jakplyn.files.readText(FCC_LIST).split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var f = lines[i].split("|");
    if (f.length < 40) continue;
    var call = f[1].trim(), svc = f[3].trim(), status = f[9].trim();
    if (status !== "LIC" || (svc !== "DTV" && svc !== "DTS") || !/^[KW][A-Z]{2,3}/.test(call)) continue;
    var lat = Number(f[20]) + Number(f[21]) / 60 + Number(f[22]) / 3600;
    var lon = Number(f[24]) + Number(f[25]) / 60 + Number(f[26]) / 3600;
    if (f[19].trim() === "S") lat = -lat;
    if (f[23].trim() === "W") lon = -lon;
    if (!(lat === lat) || !(lon === lon)) continue;
    out.push({
      callSign: call, channel: f[38].trim(), city: titleCase(f[10].trim()), state: f[11].trim(),
      owner: f[27].trim(), facilityId: f[18].trim(), lat: lat, lon: lon
    });
  }
  return out;
}

function titleCase(s) {
  return s.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
}

function miles(aLat, aLon, bLat, bLon) {
  var R = 3958.8, rad = Math.PI / 180;
  var dLat = (bLat - aLat) * rad, dLon = (bLon - aLon) * rad;
  var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

// "10001", "Springfield", "Springfield, IL" or "Springfield, Illinois" -> US places, best match first.
function findPlaces(q) {
  var name = q, st = "";
  var comma = q.lastIndexOf(",");
  if (comma > 0) {
    name = q.slice(0, comma).trim();
    st = q.slice(comma + 1).trim();
    if (STATES[st.toUpperCase()]) st = STATES[st.toUpperCase()];
  }
  var r = jakplyn.http.get("https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&country_code=US&name=" + encodeURIComponent(name), { timeoutSec: 10 });
  if (r.status !== 200) throw new Error("place lookup answered " + r.status);
  var res = (JSON.parse(r.text).results || []).filter(function (p) {
    return p.country_code === "US" && (!st || String(p.admin1 || "").toLowerCase() === st.toLowerCase());
  });
  return res.map(function (p) { return { name: p.name, state: p.admin1 || "", lat: p.latitude, lon: p.longitude }; });
}

function nearby(place) {
  var radius = Math.floor(Number(setting("localRadius"))) || 60;
  if (radius < 10) radius = 10;
  if (radius > 150) radius = 150;
  var best = {};
  var all = fccStations();
  for (var i = 0; i < all.length; i++) {
    var s = all[i];
    var d = miles(place.lat, place.lon, s.lat, s.lon);
    if (d > radius) continue;
    // A distributed station has several transmitters; the nearest one stands for it.
    if (!best[s.callSign] || d < best[s.callSign].distanceMi) {
      var v = VERIFIED[s.callSign] || null;
      best[s.callSign] = {
        callSign: s.callSign, channel: s.channel, city: s.city, state: s.state, owner: s.owner,
        distanceMi: Math.round(d), network: v ? v.network : "", verifiedStream: v ? v.streamUrl : ""
      };
    }
  }
  var out = [];
  for (var k in best) out.push(best[k]);
  out.sort(function (a, b) { return a.distanceMi - b.distanceMi || a.callSign.localeCompare(b.callSign); });
  return { stations: out, radiusMi: radius, fccListed: all.length };
}

jakplyn.route("GET /local/search", function (req) {
  var q = String(req.query.q || "").trim();
  if (q.length < 2 || q.length > 80) return { status: 400, json: { error: "enter a town or ZIP code" } };
  var places;
  try {
    places = findPlaces(q);
  } catch (e) {
    return { status: 502, json: { error: "could not look up that place: " + String(e.message || e) } };
  }
  if (places.length === 0) return { status: 404, json: { error: "no US town or ZIP code matched \"" + q + "\"" } };
  // A bare town name with several matches (Springfield) comes back as choices to pick from.
  var pick = req.query.pick ? parseInt(req.query.pick, 10) : -1;
  if (pick < 0 && places.length > 1 && q.indexOf(",") < 0 && !/^\d{5}$/.test(q)) {
    return { json: { choices: places.slice(0, 8) } };
  }
  var place = places[pick >= 0 && pick < places.length ? pick : 0];
  var found = nearby(place);
  if (found.fccListed === 0) return { status: 502, json: { error: "could not load the FCC station list; try again later" } };
  return { json: { place: place, radiusMi: found.radiusMi, stations: found.stations } };
}, { admin: true });

jakplyn.route("GET /local/saved", function () {
  return { json: jakplyn.store.get("localSaved") || { place: null, stations: [] } };
}, { admin: true });

// The admin's chosen stations; each needs a web link to play, from VERIFIED or pasted in.
jakplyn.route("PUT /local/saved", function (req) {
  var b;
  try {
    b = JSON.parse(req.body || "{}") || {};
  } catch (e) {
    return { status: 400, json: { error: "invalid JSON" } };
  }
  var list = Array.isArray(b.stations) ? b.stations : [];
  var out = [], seen = {};
  for (var i = 0; i < list.length && out.length < 40; i++) {
    var x = list[i] || {};
    var call = String(x.callSign || "").trim().toUpperCase();
    if (!/^[KW][A-Z]{2,3}(-[A-Z0-9]{1,4})?$/.test(call) || seen[call]) continue;
    var url = String(x.streamUrl || "").trim();
    if (url && !/^https?:\/\/[^\s]+$/i.test(url)) return { status: 400, json: { error: call + ": the stream link must start with http:// or https://" } };
    var name = String(x.name || call).trim().slice(0, 60) || call;
    seen[call] = true;
    out.push({ callSign: call, name: name, channel: String(x.channel || "").slice(0, 8), city: String(x.city || "").slice(0, 60), streamUrl: url });
  }
  var place = b.place && b.place.name ? { name: String(b.place.name).slice(0, 80), state: String(b.place.state || "").slice(0, 40) } : null;
  var saved = { place: place, stations: out, savedAt: new Date().toISOString() };
  jakplyn.store.set("localSaved", saved);
  return { json: saved };
}, { admin: true });

function savedStations() {
  var saved = jakplyn.store.get("localSaved") || { stations: [] };
  var out = [];
  for (var i = 0; i < saved.stations.length; i++) {
    var st = saved.stations[i];
    var v = VERIFIED[st.callSign];
    var url = st.streamUrl || (v ? v.streamUrl : "");
    if (!url) continue;
    out.push({ number: 420 + out.length, id: "local-" + st.callSign.toLowerCase(), name: st.name, region: "local", streamUrl: url });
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
  // Local and your own stations are played by the TV straight from their own servers, so the
  // server's link check (limited to the hosts above) does not cover them.
  if (!kidOnly) {
    var extra = savedStations().concat(customStations());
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
