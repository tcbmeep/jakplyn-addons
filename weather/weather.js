/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "weather",
  "name": "Weather",
  "version": "1.0.0",
  "author": "JAKPLYN",
  "category": "utility",
  "description": "Current weather and today's high and low for a ZIP or postal code, shown on the Roku screensaver. Each Roku sets its own ZIP code in its Settings. Uses Open-Meteo's free API, which is for personal use. No API key needed.",
  "permissions": { "network": ["api.open-meteo.com", "geocoding-api.open-meteo.com"] },
  "settings": [
    { "key": "units", "label": "Temperature units", "type": "select", "options": ["Fahrenheit", "Celsius"], "default": "Fahrenheit" },
    { "key": "country", "label": "Country code for ZIP lookups", "type": "string", "default": "US", "description": "Two letters, such as US, CA or GB." }
  ]
}
*/

var WEATHER_MIN = 15;
var PLACE_DAYS = 30;

var CONDITIONS = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain",
  71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Rain showers", 81: "Rain showers", 82: "Heavy showers", 85: "Snow showers", 86: "Snow showers",
  95: "Thunderstorms", 96: "Thunderstorms", 99: "Thunderstorms"
};

function getJSON(url) {
  var res = jakplyn.http.get(url, { headers: { Accept: "application/json" }, timeoutSec: 15 });
  if (res.status !== 200) throw new Error("weather service answered " + res.status);
  return JSON.parse(res.text);
}

function country() {
  var c = String(jakplyn.settings().country || "US").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : "US";
}

// ZIP codes move rarely, so a found place is kept for a month.
function place(zip) {
  var key = "place:" + country() + ":" + zip;
  var hit = jakplyn.store.get(key);
  if (hit && Date.now() - hit.at < PLACE_DAYS * 86400000) return hit;
  var data = getJSON("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(zip) + "&country_code=" + country());
  var r = data.results && data.results[0];
  if (!r) return null;
  var p = { at: Date.now(), name: r.name, lat: r.latitude, lon: r.longitude };
  jakplyn.store.set(key, p);
  return p;
}

function weather(p, celsius) {
  var key = "now:" + p.lat + "," + p.lon + ":" + (celsius ? "c" : "f");
  var hit = jakplyn.store.get(key);
  if (hit && Date.now() - hit.at < WEATHER_MIN * 60000) return hit;
  var data = getJSON("https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lon +
    "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto" +
    (celsius ? "" : "&temperature_unit=fahrenheit"));
  var cur = data.current || {};
  var day = data.daily || {};
  var w = {
    at: Date.now(),
    temp: Math.round(cur.temperature_2m),
    condition: CONDITIONS[cur.weather_code] || "",
    high: day.temperature_2m_max ? Math.round(day.temperature_2m_max[0]) : null,
    low: day.temperature_2m_min ? Math.round(day.temperature_2m_min[0]) : null
  };
  jakplyn.store.set(key, w);
  return w;
}

jakplyn.route("GET /now", function (req) {
  var zip = String(req.query.zip || "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(zip)) return { status: 400, json: { error: "enter a ZIP or postal code" } };
  var celsius = jakplyn.settings().units === "Celsius";
  try {
    var p = place(zip);
    if (!p) return { status: 404, json: { error: "ZIP code not found" } };
    var w = weather(p, celsius);
    var parts = [w.temp + "°"];
    if (w.condition) parts.push(w.condition);
    if (w.high !== null && w.low !== null) parts.push("H " + w.high + "°  L " + w.low + "°");
    return { json: { place: p.name, temp: w.temp, unit: celsius ? "C" : "F", condition: w.condition, high: w.high, low: w.low, text: parts.join("  ·  ") } };
  } catch (e) {
    jakplyn.log(String(e.message || e));
    return { status: 503, json: { error: "weather unavailable" } };
  }
});
