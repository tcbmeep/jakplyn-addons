/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "omdb-metadata",
  "name": "OMDb Metadata",
  "version": "1.0.0",
  "author": "JAKPLYN",
  "category": "metadata",
  "homepage": "https://www.omdbapi.com/",
  "description": "Movie and TV metadata from the Open Movie Database: titles, full plots, age ratings, runtime, genres, cast, directors, writers, studio, every season's episode list, IMDb, Rotten Tomatoes and Metacritic ratings, and posters. Needs your own OMDb API key (free for 1,000 requests a day; Patreon keys raise the limit and unlock the high-resolution Poster API). OMDb data is English only.",
  "permissions": {
    "network": ["www.omdbapi.com", "img.omdbapi.com", "m.media-amazon.com"]
  },
  "metadata": {
    "kinds": ["movie", "series"],
    "images": ["poster"],
    "features": ["search", "seasons", "ratings"]
  },
  "settings": [
    { "key": "apiKey", "label": "OMDb API Key", "type": "string", "default": "", "secret": true, "description": "Free key (1,000 requests a day) from omdbapi.com/apikey.aspx. A Patreon key raises the limit." },
    { "key": "plot", "label": "Plot length", "type": "select", "options": ["full", "short"], "default": "full" },
    { "key": "episodePlots", "label": "Fetch each episode's plot", "type": "bool", "default": false, "description": "Costs one extra request per episode. Leave off with a free key, or a large TV library uses up the daily 1,000." },
    { "key": "posterApi", "label": "Use the high-resolution Poster API (Patreon keys only)", "type": "bool", "default": false, "description": "Up to 2000x3000 posters. Free keys get the regular poster instead." }
  ]
}
*/

var API = "https://www.omdbapi.com/";
var POSTER_API = "https://img.omdbapi.com/";

function opts() {
  var s = jakplyn.settings();
  return {
    key: String(s.apiKey || "").trim(),
    plot: s.plot === "short" ? "short" : "full",
    episodePlots: s.episodePlots === true,
    posterApi: s.posterApi === true
  };
}

// call returns the answer, or null when OMDb has no such title. A bad key or a used-up daily limit
// stops the run ("stop:"), so the server pauses this provider instead of failing every title.
function call(params) {
  var o = opts();
  if (!o.key) throw new Error("nokey: enter your OMDb API key in Admin > Metadata > OMDb Metadata");
  var q = ["apikey=" + encodeURIComponent(o.key)];
  Object.keys(params).forEach(function (k) {
    if (params[k] !== "" && params[k] != null) q.push(encodeURIComponent(k) + "=" + encodeURIComponent(params[k]));
  });
  var res = jakplyn.http.get(API + "?" + q.join("&"), { timeoutSec: 20 });
  if (res.status === 401) throw new Error("stop: OMDb rejected the API key");
  var d;
  try {
    d = JSON.parse(res.text);
  } catch (e) {
    throw new Error("OMDb returned HTTP " + res.status + " with an unreadable answer");
  }
  if (d.Response !== "True") {
    var err = String(d.Error || "");
    if (/api key|limit/i.test(err)) throw new Error("stop: " + err);
    if (/not found/i.test(err)) return null;
    throw new Error("OMDb: " + err);
  }
  return d;
}

function clean(v) {
  v = String(v == null ? "" : v).trim();
  return v === "N/A" ? "" : v;
}

function list(v) {
  return clean(v).split(",").map(function (x) { return x.trim(); }).filter(function (x) { return x; });
}

function firstYear(v) {
  var y = parseInt(clean(v).slice(0, 4), 10);
  return isNaN(y) ? 0 : y;
}

function minutes(v) {
  var m = parseInt(clean(v), 10);
  return isNaN(m) ? 0 : m;
}

function ratings(d) {
  var r = { imdb: parseFloat(clean(d.imdbRating)) || 0, imdbVotes: parseInt(clean(d.imdbVotes).replace(/,/g, ""), 10) || 0, rottenTomatoes: null, metascore: null, imdbId: clean(d.imdbID) };
  (d.Ratings || []).forEach(function (x) {
    if (x.Source === "Rotten Tomatoes") r.rottenTomatoes = parseInt(x.Value, 10);
  });
  var ms = parseInt(clean(d.Metascore), 10);
  if (!isNaN(ms)) r.metascore = ms;
  if (r.rottenTomatoes === null || isNaN(r.rottenTomatoes)) delete r.rottenTomatoes;
  if (r.metascore === null) delete r.metascore;
  return r;
}

function posterFor(d) {
  var o = opts();
  if (o.posterApi && clean(d.imdbID)) return POSTER_API + "?apikey=" + encodeURIComponent(o.key) + "&i=" + encodeURIComponent(d.imdbID) + "&h=2000";
  return clean(d.Poster);
}

// The awards line, box office and country have no field of their own in JAKPLYN yet, so they ride
// along at the end of the plot where viewers can still read them.
function toItem(d) {
  var people = [];
  list(d.Actors).forEach(function (n) { people.push({ name: n, role: "Actor" }); });
  list(d.Director).forEach(function (n) { people.push({ name: n, role: "Director" }); });
  list(d.Writer).forEach(function (n) { people.push({ name: n.replace(/\s*\(.*\)$/, ""), role: "Writer" }); });
  var facts = [];
  if (clean(d.Awards)) facts.push(clean(d.Awards));
  if (clean(d.BoxOffice)) facts.push("Box office: " + clean(d.BoxOffice));
  if (clean(d.Country)) facts.push("Country: " + clean(d.Country));
  if (clean(d.Language)) facts.push("Language: " + clean(d.Language));
  var overview = clean(d.Plot);
  if (facts.length) overview = (overview ? overview + "\n\n" : "") + facts.join(" · ");
  return {
    title: clean(d.Title),
    year: firstYear(d.Year),
    overview: overview,
    contentRating: clean(d.Rated),
    rating: parseFloat(clean(d.imdbRating)) || 0,
    runtimeMin: minutes(d.Runtime),
    genres: list(d.Genre),
    studios: list(d.Production),
    people: people,
    imdbId: clean(d.imdbID),
    ratings: ratings(d),
    images: { poster: posterFor(d) }
  };
}

function byTitle(kind, q) {
  if (q.imdbId) return call({ i: q.imdbId, plot: opts().plot });
  if (!q.title) return null;
  var params = { t: q.title, type: kind === "series" ? "series" : "movie", plot: opts().plot };
  if (q.year > 1800) params.y = q.year;
  var d = call(params);
  if (!d && params.y) {
    delete params.y;
    d = call(params);
  }
  return d;
}

function lookup(kind, q) {
  var d = byTitle(kind, q);
  return d ? toItem(d) : null;
}

jakplyn.metadata.provide({
  movie: function (q) { return lookup("movie", q); },
  series: function (q) { return lookup("series", q); },

  season: function (q) {
    if (!q.imdbId) return [];
    var s = call({ i: q.imdbId, Season: q.season });
    if (!s) return [];
    var full = opts().episodePlots;
    return (s.Episodes || []).map(function (e) {
      var ep = { season: q.season, episode: parseInt(e.Episode, 10) || 0, title: clean(e.Title), year: firstYear(e.Released), rating: parseFloat(clean(e.imdbRating)) || 0 };
      if (full && clean(e.imdbID)) {
        var d = call({ i: e.imdbID, plot: opts().plot });
        if (d) {
          ep.overview = clean(d.Plot);
          ep.runtimeMin = minutes(d.Runtime);
        }
      }
      return ep;
    });
  },

  search: function (q) {
    var params = { s: q.query, type: q.kind === "series" ? "series" : "movie" };
    if (q.year > 1800) params.y = q.year;
    var r = call(params);
    return ((r && r.Search) || []).slice(0, 10).map(function (x) {
      return { id: clean(x.imdbID), title: clean(x.Title), year: firstYear(x.Year), poster: clean(x.Poster) };
    });
  },

  byId: function (q) {
    var d = call({ i: q.id, plot: opts().plot });
    return d ? toItem(d) : null;
  },

  ratings: function (q) {
    var d = byTitle(q.kind, q);
    return d ? ratings(d) : null;
  }
});
