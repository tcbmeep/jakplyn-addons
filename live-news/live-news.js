/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "live-news",
  "name": "Official Direct HLS News",
  "version": "2.3.1",
  "author": "JAKPLYN",
  "category": "live",
  "description": "Free official 24/7 broadcaster HLS news streams, played directly by clients with no server transcoding, plus local news for the areas you pick: stations' own free 24/7 streams, checked daily.",
  "permissions": {
    "network": [
      "content.uplynk.com",
      "*.cbsnews.com",
      "dai2.xumo.com",
      "*.amagi.tv",
      "d368vp0qqzvkid.cloudfront.net",
      "*.fast.nbcuni.com",
      "nbculocallive.akamaized.net",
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
  ],
  "jobs": [
    { "id": "check", "name": "Check news streams", "intervalMinutes": 1440, "heavy": false, "enabled": true }
  ]
}
*/

var CATALOG = [
  { number: 410, id: "abc-news", name: "ABC News Live", region: "national", streamUrl: "https://content.uplynk.com/channel/3324f2467c414329b3b0cc5cd987b6be.m3u8" },
  { number: 411, id: "cbs-news", name: "CBS News 24/7", region: "national", streamUrl: "https://cbsn-us.cbsnstream.cbsnews.com/out/v1/55a8648e8f134e82a470f83d562deeca/master.m3u8" },
  { number: 412, id: "nbc-news", name: "NBC News NOW", region: "national", streamUrl: "https://dai2.xumo.com/amagi_hls_data_xumo1212A-xumo-nbcnewsnow/CDN/playlist.m3u8" },
  { number: 413, id: "livenow-fox", name: "LiveNOW from FOX", region: "national", streamUrl: "https://fox-foxnewsnow-vizio.amagi.tv/playlist.m3u8" },
  { number: 414, id: "scripps", name: "Scripps News", region: "national", streamUrl: "https://content.uplynk.com/channel/4bb4901b934c4e029fd4c1abfc766c37.m3u8" },
  { number: 415, id: "bloomberg", name: "Bloomberg Originals", region: "national", streamUrl: "https://bloomberg.com/media-manifest/streams/us.m3u8" },
  { number: 416, id: "reuters", name: "Reuters TV", region: "national", streamUrl: "https://reuters-reutersnow-1-eu.rakuten.wurl.tv/playlist.m3u8" },
  { number: 417, id: "fox-weather", name: "FOX Weather", region: "national", streamUrl: "https://247wlive.foxweather.com/stream/index.m3u8", kidSafe: true }
];

// Local news by TV market. Each stream is the station's own free 24/7 feed, served from its network's
// CDN. Numbers are fixed per station and never reused, so picking another area renumbers nothing.
var AREAS = [
  { id: "phoenix", state: "AZ", name: "Phoenix", lat: 33.45, lon: -112.07, stations: [
    { number: 501, callSign: "KSAZ", name: "FOX 10 Phoenix", streamUrl: "https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg00488-foxdigital-ksaz-lgus/playlist.m3u8" }
  ] },
  { id: "los-angeles", state: "CA", name: "Los Angeles", lat: 34.05, lon: -118.24, stations: [
    { number: 502, callSign: "KTTV", name: "FOX 11 Los Angeles", streamUrl: "https://amg00488-foxdigital-fox11losangeleskttv-vizious-a7b8z.amagi.tv/playlist/amg00488-foxdigital-fox11losangeleskttv-vizious/playlist.m3u8" }
  ] },
  { id: "sf-bay-area", state: "CA", name: "San Francisco Bay Area", lat: 37.77, lon: -122.42, stations: [
    { number: 503, callSign: "KTVU", name: "FOX 2 San Francisco", streamUrl: "https://amg00488-foxdigital-fox2sanfranciscoktvu-vizious-cshim.amagi.tv/playlist/amg00488-foxdigital-fox2sanfranciscoktvu-vizious/playlist.m3u8" },
    { number: 504, callSign: "KNTV", name: "NBC Bay Area", streamUrl: "https://d368vp0qqzvkid.cloudfront.net/11603/88889711/hls/master.m3u8?ads.xumo_channelId=88889711a&ads.xumo_ifaType=&ads.xumo_providerId=3822&ads.xumo_providerName=NBCNBA" }
  ] },
  { id: "hartford", state: "CT", name: "Hartford & New Haven", lat: 41.76, lon: -72.68, stations: [
    { number: 505, callSign: "WVIT", name: "NBC Connecticut", streamUrl: "https://d368vp0qqzvkid.cloudfront.net/11603/88889707/hls/master.m3u8?ads.xumo_channelId=88889707a&ads.xumo_ifaType=&ads.xumo_providerId=3832&ads.xumo_providerName=NBCNCT" }
  ] },
  { id: "washington-dc", state: "DC", name: "Washington, D.C.", lat: 38.91, lon: -77.04, stations: [
    { number: 506, callSign: "WTTG", name: "FOX 5 DC", streamUrl: "https://amg00488-foxdigital-fox5dcwttg-vizious-c0eh0.amagi.tv/playlist/amg00488-foxdigital-fox5dcwttg-vizious/playlist.m3u8" }
  ] },
  { id: "miami", state: "FL", name: "Miami & Fort Lauderdale", lat: 25.76, lon: -80.19, stations: [
    { number: 507, callSign: "WTVJ", name: "NBC 6 South Florida", streamUrl: "https://nbculocallive.akamaized.net/hls/live/2037498/miami/stream1/master.m3u8" }
  ] },
  { id: "orlando", state: "FL", name: "Orlando", lat: 28.54, lon: -81.38, stations: [
    { number: 508, callSign: "WOFL", name: "FOX 35 Orlando", streamUrl: "https://amg00488-foxdigital-fox35orlandowofl-vizious-i7zzw.amagi.tv/playlist/amg00488-foxdigital-fox35orlandowofl-vizious/playlist.m3u8" }
  ] },
  { id: "tampa", state: "FL", name: "Tampa Bay", lat: 27.95, lon: -82.46, stations: [
    { number: 509, callSign: "WTVT", name: "FOX 13 Tampa Bay", streamUrl: "https://amg00488-foxdigital-fox13tampabaywtvt-vizious-xr5q9.amagi.tv/playlist/amg00488-foxdigital-fox13tampabaywtvt-vizious/playlist.m3u8" }
  ] },
  { id: "atlanta", state: "GA", name: "Atlanta", lat: 33.75, lon: -84.39, stations: [
    { number: 510, callSign: "WAGA", name: "FOX 5 Atlanta", streamUrl: "https://amg00488-foxdigital-fox5atlantawaga-vizious-3m41r.amagi.tv/playlist/amg00488-foxdigital-fox5atlantawaga-vizious/playlist.m3u8" }
  ] },
  { id: "chicago", state: "IL", name: "Chicago", lat: 41.88, lon: -87.63, stations: [
    { number: 511, callSign: "WFLD", name: "FOX 32 Chicago", streamUrl: "https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg00488-foxdigital-wfld-lgus/playlist.m3u8" },
    { number: 512, callSign: "WMAQ", name: "NBC 5 Chicago", streamUrl: "https://d368vp0qqzvkid.cloudfront.net/11603/88889704/hls/master.m3u8?ads.xumo_channelId=88889704a&ads.xumo_ifaType=&ads.xumo_providerId=3818&ads.xumo_providerName=NBCNCHI" }
  ] },
  { id: "boston", state: "MA", name: "Boston", lat: 42.36, lon: -71.06, stations: [
    { number: 513, callSign: "WBTS", name: "NBC 10 Boston", streamUrl: "https://d368vp0qqzvkid.cloudfront.net/11603/88889713/hls/master.m3u8?ads.xumo_channelId=88889713a&ads.xumo_ifaType=&ads.xumo_providerId=3820&ads.xumo_providerName=NBCNBOS" }
  ] },
  { id: "detroit", state: "MI", name: "Detroit", lat: 42.33, lon: -83.05, stations: [
    { number: 514, callSign: "WJBK", name: "FOX 2 Detroit", streamUrl: "https://amg00488-foxdigital-fox2detroitwjbk-vizious-v1gln.amagi.tv/playlist/amg00488-foxdigital-fox2detroitwjbk-vizious/playlist.m3u8" }
  ] },
  { id: "new-york", state: "NY", name: "New York", lat: 40.71, lon: -74.01, stations: [
    { number: 515, callSign: "WNYW", name: "FOX 5 New York", streamUrl: "https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg00488-foxdigital-wnyw-lgus/playlist.m3u8" }
  ] },
  { id: "philadelphia", state: "PA", name: "Philadelphia", lat: 39.95, lon: -75.17, stations: [
    { number: 516, callSign: "WTXF", name: "FOX 29 Philadelphia", streamUrl: "https://amg00488-foxdigital-fox29philadelphiawtx-vizious-x0v1b.amagi.tv/playlist/amg00488-foxdigital-fox29philadelphiawtx-vizious/playlist.m3u8" }
  ] },
  { id: "memphis", state: "TN", name: "Memphis", lat: 35.15, lon: -90.05, stations: [
    { number: 517, callSign: "WHBQ", name: "FOX 13 Memphis", streamUrl: "https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg02104-imagicommcommun-whbqbreaking-ono/playlist.m3u8" }
  ] },
  { id: "austin", state: "TX", name: "Austin", lat: 30.27, lon: -97.74, stations: [
    { number: 518, callSign: "KTBC", name: "FOX 7 Austin", streamUrl: "https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg00488-foxdigital-ktbc-lgus/playlist.m3u8" }
  ] },
  { id: "dallas-fort-worth", state: "TX", name: "Dallas–Fort Worth", lat: 32.78, lon: -96.80, stations: [
    { number: 519, callSign: "KDFW", name: "FOX 4 Dallas–Fort Worth", streamUrl: "https://amg00488-foxdigital-fox4dallaskdfw-vizious-g5zvc.amagi.tv/playlist/amg00488-foxdigital-fox4dallaskdfw-vizious/playlist.m3u8" },
    { number: 520, callSign: "KXAS", name: "NBC 5 Dallas–Fort Worth", streamUrl: "https://d368vp0qqzvkid.cloudfront.net/11603/88889706/hls/master.m3u8?ads.xumo_channelId=88889706a&ads.xumo_ifaType=&ads.xumo_providerId=3831&ads.xumo_providerName=NBCNDAL" }
  ] },
  { id: "houston", state: "TX", name: "Houston", lat: 29.76, lon: -95.37, stations: [
    { number: 521, callSign: "KRIV", name: "FOX 26 Houston", streamUrl: "https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg00488-foxdigital-kriv-lgus/playlist.m3u8" }
  ] },
  { id: "seattle-tacoma", state: "WA", name: "Seattle–Tacoma", lat: 47.45, lon: -122.30, stations: [
    { number: 522, callSign: "KCPQ", name: "FOX 13 Seattle", streamUrl: "https://amg00488-foxdigital-fox13seattlekcpq-vizious-a31ok.amagi.tv/playlist/amg00488-foxdigital-fox13seattlekcpq-vizious/playlist.m3u8" },
    { number: 523, callSign: "KIRO", name: "KIRO 7 Seattle", streamUrl: "https://cdn-ue1-prod.tsv2.amagi.tv/linear/amg00327-coxmediagroup-kirobreaking-ono/playlist.m3u8" }
  ] },
  { id: "milwaukee", state: "WI", name: "Milwaukee", lat: 43.04, lon: -87.91, stations: [
    { number: 524, callSign: "WITI", name: "FOX 6 Milwaukee", streamUrl: "https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg00488-foxdigital-witi-lgus/playlist.m3u8" }
  ] }
];

// A ZIP code within this distance of an area's centre suggests that area until areas are picked.
var SUGGEST_MI = 120;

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

// ---------- Local news areas ----------

function areaById(id) {
  for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === id) return AREAS[i];
  return null;
}

function stationId(st) {
  return "area-" + st.callSign.toLowerCase();
}

// null until an admin saves a choice; an empty list means "no local news".
function savedAreas() {
  var s = jakplyn.store.get("areas");
  return s && Array.isArray(s.ids) ? s.ids : null;
}

// The area nearest a ZIP code, if one is close enough; looked-up ZIP codes are kept for 30 days.
function suggestFor(zip) {
  if (!/^\d{5}$/.test(zip)) return "";
  var cache = jakplyn.store.get("zipAreas") || {};
  var hit = cache[zip];
  if (hit && Date.now() - hit.at < 30 * 86400000) return hit.area;
  var area = "";
  try {
    var places = findPlaces(zip);
    if (places.length > 0) {
      var best = SUGGEST_MI;
      for (var i = 0; i < AREAS.length; i++) {
        var d = miles(places[0].lat, places[0].lon, AREAS[i].lat, AREAS[i].lon);
        if (d <= best) { best = d; area = AREAS[i].id; }
      }
    }
  } catch (e) {
    jakplyn.log("ZIP " + zip + ": " + String(e.message || e));
    return "";
  }
  var keys = Object.keys(cache);
  if (keys.length >= 200) delete cache[keys[0]];
  cache[zip] = { area: area, at: Date.now() };
  jakplyn.store.set("zipAreas", cache);
  return area;
}

// The areas in use: the saved choice, or before any is saved, the one nearest the viewer's ZIP code.
function activeAreas(zip) {
  var ids = savedAreas();
  if (ids !== null) return ids;
  var s = suggestFor(zip);
  return s ? [s] : [];
}

function areaStations(ids, health) {
  var out = [];
  for (var i = 0; i < AREAS.length; i++) {
    var a = AREAS[i];
    if (ids.indexOf(a.id) < 0) continue;
    for (var j = 0; j < a.stations.length; j++) {
      var st = a.stations[j];
      var h = health[stationId(st)];
      out.push({
        number: st.number, id: stationId(st), name: st.name, region: "local", area: a.name, callSign: st.callSign,
        streamUrl: st.streamUrl, kidSafe: false, healthy: h ? h.healthy : true, lastCheck: h ? h.lastCheck : ""
      });
    }
  }
  return out;
}

function areasAnswer(zip) {
  var health = jakplyn.store.get("health") || {};
  var saved = savedAreas();
  var list = [];
  for (var i = 0; i < AREAS.length; i++) {
    var a = AREAS[i];
    var sts = [];
    for (var j = 0; j < a.stations.length; j++) {
      var st = a.stations[j];
      var h = health[stationId(st)];
      sts.push({ number: st.number, callSign: st.callSign, name: st.name, healthy: h ? h.healthy : true, lastCheck: h ? h.lastCheck : "" });
    }
    list.push({ id: a.id, state: a.state, stateName: STATES[a.state] || a.state, name: a.name, stations: sts });
  }
  return { areas: list, selected: saved || [], saved: saved !== null, suggested: suggestFor(zip) };
}

jakplyn.route("GET /areas", function (req) {
  return { json: areasAnswer(String(req.query.zip || "").trim()) };
});

jakplyn.route("PUT /areas", function (req) {
  var b;
  try {
    b = JSON.parse(req.body || "{}") || {};
  } catch (e) {
    return { status: 400, json: { error: "invalid JSON" } };
  }
  if (!Array.isArray(b.selected)) return { status: 400, json: { error: "selected must be a list of area ids" } };
  var ids = [];
  for (var i = 0; i < b.selected.length; i++) {
    var id = String(b.selected[i]);
    if (!areaById(id)) return { status: 400, json: { error: "unknown area: " + id.slice(0, 40) } };
    if (ids.indexOf(id) < 0) ids.push(id);
  }
  jakplyn.store.set("areas", { ids: ids, savedAt: new Date().toISOString() });
  // Stations never checked are checked now rather than at the next daily run.
  checkAreaStations(ids, true);
  return { json: areasAnswer(String(req.query.zip || "").trim()) };
}, { admin: true });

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
  if (!kidOnly) {
    var local = areaStations(activeAreas(String(req.query.zip || "").trim()), health);
    for (var a = 0; a < local.length; a++) if (includeDown || local[a].healthy) out.push(local[a]);
    // Stations saved from the FCC search and your own links are played straight from their own
    // servers, so the link check (limited to the hosts above) does not cover them.
    var extra = savedStations().concat(customStations());
    for (var j = 0; j < extra.length; j++) {
      var x = extra[j];
      out.push({ number: x.number, id: x.id, name: x.name, region: x.region, streamUrl: x.streamUrl, logo: x.logo || "", kidSafe: false, healthy: true, lastCheck: "" });
    }
  }
  return { json: { channels: out } };
});

function resolveUrl(base, ref) {
  if (/^https?:\/\//i.test(ref)) return ref;
  var origin = base.match(/^https?:\/\/[^\/]+/i)[0];
  if (ref.charAt(0) === "/") return origin + ref;
  var parts = base.slice(origin.length).split("?")[0].split("/");
  parts.pop();
  var segs = ref.split("/");
  for (var i = 0; i < segs.length; i++) {
    if (segs[i] === "..") {
      if (parts.length > 1) parts.pop();
    } else if (segs[i] !== ".") {
      parts.push(segs[i]);
    }
  }
  return origin + parts.join("/");
}

function getPlaylist(url) {
  var r = jakplyn.http.get(url, { timeoutSec: 8, maxBytes: 524288 });
  // url (the address after redirects) is missing on servers older than this add-on.
  return { ok: r.status === 200, text: String(r.text || ""), url: r.url || "" };
}

// A live playlist lists segments and never ends; a feed left behind when a channel moved keeps
// its last minutes with an end marker, and a player finds nothing to play in it.
function liveSegments(text) {
  return text.indexOf("#EXTINF") >= 0 && text.indexOf("#EXT-X-ENDLIST") < 0;
}

// A stream plays if its playlist is a real HLS playlist whose first variant is live.
// A blocked stream (a geo block answers 403 after a redirect) fails here.
function playable(url) {
  try {
    var top = getPlaylist(url);
    if (!top.ok || top.text.indexOf("#EXTM3U") !== 0) return false;
    if (top.text.indexOf("#EXT-X-STREAM-INF") < 0) return liveSegments(top.text);
    // Without the address after redirects, relative variant links cannot be followed.
    if (!top.url) return true;
    var lines = top.text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (!l || l.charAt(0) === "#") continue;
      var v = getPlaylist(resolveUrl(top.url, l));
      return v.ok && liveSegments(v.text);
    }
  } catch (e) {
    var msg = String(e.message || e);
    // A playlist on (or redirected to) a host this add-on may not read, or too big to read, still
    // answered; the TV reads it directly.
    if (msg.indexOf("did not ask to connect") >= 0 || msg.indexOf("larger than") >= 0) return true;
    jakplyn.log("check " + url.split("?")[0] + ": " + msg);
  }
  return false;
}

// Checks the stations of the given areas; with onlyNew, only those never checked before.
function checkAreaStations(ids, onlyNew) {
  var now = new Date().toISOString();
  var health = jakplyn.store.get("health") || {};
  var checked = 0, healthy = 0;
  for (var i = 0; i < AREAS.length; i++) {
    if (ids.indexOf(AREAS[i].id) < 0) continue;
    for (var j = 0; j < AREAS[i].stations.length; j++) {
      var st = AREAS[i].stations[j];
      if (onlyNew && health[stationId(st)]) continue;
      var ok = playable(st.streamUrl);
      health[stationId(st)] = { healthy: ok, lastCheck: now };
      checked++;
      if (ok) healthy++;
    }
  }
  jakplyn.store.set("health", health);
  return { checked: checked, healthy: healthy };
}

function allAreaIds() {
  return AREAS.map(function (a) { return a.id; });
}

function checkAll() {
  var now = new Date().toISOString();
  var health = jakplyn.store.get("health") || {};
  var checked = 0, healthy = 0;
  for (var i = 0; i < CATALOG.length; i++) {
    var ch = CATALOG[i];
    checked++;
    var ok = playable(ch.streamUrl);
    health[ch.id] = { healthy: ok, lastCheck: now };
    if (ok) healthy++;
  }
  jakplyn.store.set("health", health);
  var local = checkAreaStations(allAreaIds(), false);
  return { checked: checked + local.checked, healthy: healthy + local.healthy, at: now };
}

jakplyn.route("POST /check", function () {
  return { json: checkAll() };
}, { admin: true });

jakplyn.job("check", function () {
  var r = checkAll();
  return r.healthy + " of " + r.checked + " news streams are playing";
});
