/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "tmdb-metadata",
  "name": "TMDb Metadata",
  "version": "1.1.0",
  "author": "JAKPLYN",
  "category": "metadata",
  "homepage": "https://www.themoviedb.org/",
  "description": "Movie and TV metadata from The Movie Database: titles, plots, cast and crew, age ratings, collections, keywords, every season's episodes, posters, backgrounds, clear logos and episode stills. Needs your own free TMDb API key. This product uses the TMDB API but is not endorsed or certified by TMDB.",
  "permissions": {
    "network": ["api.themoviedb.org", "image.tmdb.org"]
  },
  "metadata": {
    "kinds": ["movie", "series"],
    "images": ["poster", "backdrop", "logo", "thumb"],
    "features": ["search", "seasons", "keywords"]
  },
  "settings": [
    { "key": "apiKey", "label": "TMDb API Key or Read Access Token", "type": "string", "default": "", "secret": true, "description": "Free for personal use: create an account at themoviedb.org, then Settings > API. Either the short API key or the long Read Access Token works." },
    { "key": "certificationCountry", "label": "Age rating country", "type": "string", "default": "US", "description": "Two-letter country code whose age ratings to use (US gives PG-13, GB gives 12A)." },
    { "key": "castLimit", "label": "Cast members to keep", "type": "int", "default": 20, "description": "1-100" },
    { "key": "imageQuality", "label": "Artwork size", "type": "select", "options": ["standard", "original"], "default": "standard", "description": "Standard is plenty for TVs and saves disk space; original is the full upload, often 4K." },
    { "key": "textlessBackgrounds", "label": "Prefer backgrounds without text", "type": "bool", "default": true },
    { "key": "includeAdult", "label": "Include adult titles in searches", "type": "bool", "default": false }
  ]
}
*/

var API = "https://api.themoviedb.org/3";
var IMG = "https://image.tmdb.org/t/p/";

function opts() {
  var s = jakplyn.settings();
  var str = function (k, d) { var v = String(s[k] == null ? "" : s[k]).trim(); return v || d; };
  var n = parseInt(s.castLimit, 10);
  return {
    key: str("apiKey", ""),
    country: str("certificationCountry", "US").toUpperCase(),
    cast: isNaN(n) ? 20 : Math.max(1, Math.min(100, n)),
    original: s.imageQuality === "original",
    textless: s.textlessBackgrounds !== false,
    adult: s.includeAdult === true
  };
}

// A v4 Read Access Token is a long JWT sent as a header; a v3 key goes in the query string.
function call(path, params) {
  var o = opts();
  if (!o.key) throw new Error("nokey: enter your TMDb API key in Admin > Metadata > TMDb Metadata");
  var q = [];
  var isToken = o.key.length > 60 && o.key.indexOf(".") > 0;
  if (!isToken) q.push("api_key=" + encodeURIComponent(o.key));
  Object.keys(params || {}).forEach(function (k) {
    var v = params[k];
    if (v !== "" && v != null) q.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
  });
  var headers = { Accept: "application/json" };
  if (isToken) headers.Authorization = "Bearer " + o.key;
  var res = jakplyn.http.get(API + path + (q.length ? "?" + q.join("&") : ""), { headers: headers, timeoutSec: 20 });
  if (res.status === 401) throw new Error("stop: TMDb rejected the API key");
  if (res.status === 429) throw new Error("stop: TMDb is limiting requests; try again later");
  if (res.status === 404) return null;
  if (res.status !== 200) throw new Error("TMDb returned HTTP " + res.status);
  return JSON.parse(res.text);
}

function lang(q) {
  return q && q.language ? q.language : "en";
}

function year(date) {
  var y = parseInt(String(date || "").slice(0, 4), 10);
  return isNaN(y) ? 0 : y;
}

function img(path, size) {
  if (!path || /\.svg$/i.test(path)) return "";
  return IMG + (opts().original ? "original" : size) + path;
}

// pick prefers artwork in the metadata language, then English, then any; textless puts language-free first.
function pick(list, language, textless) {
  if (!list || !list.length) return null;
  var base = String(language || "en").slice(0, 2);
  var rank = function (x) {
    var l = x.iso_639_1;
    if (textless) return l == null ? 0 : l === base ? 1 : l === "en" ? 2 : 3;
    return l === base ? 0 : l === "en" ? 1 : l == null ? 2 : 3;
  };
  var sorted = list.slice().filter(function (x) { return !/\.svg$/i.test(x.file_path); });
  sorted.sort(function (a, b) { return rank(a) - rank(b) || (b.vote_average || 0) - (a.vote_average || 0); });
  return sorted[0] || null;
}

function findByImdb(imdbId, kind) {
  var r = call("/find/" + encodeURIComponent(imdbId), { external_source: "imdb_id" });
  if (!r) return "";
  var list = kind === "series" ? r.tv_results : r.movie_results;
  return list && list.length ? String(list[0].id) : "";
}

function search(kind, query, y, language) {
  var path = kind === "series" ? "/search/tv" : "/search/movie";
  var params = { query: query, language: language, include_adult: opts().adult ? "true" : "false" };
  if (y > 1800) params[kind === "series" ? "first_air_date_year" : "year"] = y;
  var r = call(path, params);
  var list = (r && r.results) || [];
  if (!list.length && y > 1800) {
    delete params[kind === "series" ? "first_air_date_year" : "year"];
    r = call(path, params);
    list = (r && r.results) || [];
  }
  return list;
}

function resolveId(kind, q) {
  if (q.tmdbId) return String(q.tmdbId);
  if (q.imdbId) {
    var id = findByImdb(q.imdbId, kind);
    if (id) return id;
  }
  if (!q.title) return "";
  var list = search(kind, q.title, q.year, lang(q));
  return list.length ? String(list[0].id) : "";
}

function certification(kind, d, country) {
  if (kind === "series") {
    var cr = (d.content_ratings && d.content_ratings.results) || [];
    for (var i = 0; i < cr.length; i++) if (cr[i].iso_3166_1 === country && cr[i].rating) return cr[i].rating;
    return "";
  }
  var rd = (d.release_dates && d.release_dates.results) || [];
  for (var j = 0; j < rd.length; j++) {
    if (rd[j].iso_3166_1 !== country) continue;
    var dates = rd[j].release_dates || [];
    for (var k = 0; k < dates.length; k++) if (dates[k].certification) return dates[k].certification;
  }
  return "";
}

function details(kind, id, language) {
  var o = opts();
  var path = (kind === "series" ? "/tv/" : "/movie/") + encodeURIComponent(id);
  var extra = kind === "series" ? "credits,images,keywords,content_ratings,external_ids" : "credits,images,keywords,release_dates,external_ids";
  var base = String(language).slice(0, 2);
  var d = call(path, { language: language, append_to_response: extra, include_image_language: base + ",en,null" });
  if (!d) return null;

  var people = [];
  ((d.credits && d.credits.cast) || []).slice(0, o.cast).forEach(function (c) {
    people.push({ name: c.name, role: "Actor", character: c.character || "", photo: c.profile_path ? IMG + "w185" + c.profile_path : "" });
  });
  var seen = {};
  if (kind === "series") (d.created_by || []).forEach(function (c) { seen[c.name + "|Director"] = 1; people.push({ name: c.name, role: "Director" }); });
  ((d.credits && d.credits.crew) || []).forEach(function (c) {
    var role = c.job === "Director" ? "Director"
      : (c.job === "Screenplay" || c.job === "Writer" || c.job === "Story") ? "Writer"
      : c.job === "Original Music Composer" ? "Composer"
      : c.job === "Producer" ? "Producer" : "";
    if (role && !seen[c.name + "|" + role]) {
      seen[c.name + "|" + role] = 1;
      people.push({ name: c.name, role: role });
    }
  });

  var imgs = d.images || {};
  var logo = pick(imgs.logos, language, false);
  var textlessBg = pick(imgs.backdrops, language, o.textless);
  var titledBg = pick(imgs.backdrops, language, false);
  var poster = pick(imgs.posters, language, false);
  var kw = d.keywords ? (d.keywords.keywords || d.keywords.results || []) : [];
  var runtime = kind === "series" ? ((d.episode_run_time || [])[0] || 0) : (d.runtime || 0);

  return {
    title: d.title || d.name || "",
    year: year(d.release_date || d.first_air_date),
    overview: d.overview || "",
    tagline: d.tagline || "",
    contentRating: certification(kind, d, o.country),
    rating: d.vote_average || 0,
    runtimeMin: runtime,
    genres: (d.genres || []).map(function (g) { return g.name; }),
    studios: (d.production_companies || d.networks || []).map(function (c) { return c.name; }),
    people: people,
    tmdbId: String(d.id),
    imdbId: d.imdb_id || (d.external_ids && d.external_ids.imdb_id) || "",
    collection: d.belongs_to_collection ? d.belongs_to_collection.name : "",
    keywords: kw.map(function (k) { return String(k.name || "").toLowerCase(); }),
    images: {
      poster: img(poster ? poster.file_path : d.poster_path, "w780"),
      backdrop: img(textlessBg ? textlessBg.file_path : d.backdrop_path, "w1280"),
      logo: img(logo ? logo.file_path : "", "w500"),
      thumb: img(titledBg ? titledBg.file_path : d.backdrop_path, "w780")
    }
  };
}

function lookup(kind, q) {
  var id = resolveId(kind, q);
  return id ? details(kind, id, lang(q)) : null;
}

jakplyn.metadata.provide({
  movie: function (q) { return lookup("movie", q); },
  series: function (q) { return lookup("series", q); },

  season: function (q) {
    var id = q.tmdbId ? String(q.tmdbId) : (q.imdbId ? findByImdb(q.imdbId, "series") : "");
    if (!id) return [];
    var s = call("/tv/" + encodeURIComponent(id) + "/season/" + q.season, { language: lang(q) });
    if (!s) return [];
    return (s.episodes || []).map(function (e) {
      return {
        season: e.season_number, episode: e.episode_number, title: e.name || "", overview: e.overview || "",
        year: year(e.air_date), runtimeMin: e.runtime || 0, rating: e.vote_average || 0,
        images: { thumb: img(e.still_path, "w780") }
      };
    });
  },

  search: function (q) {
    return search(q.kind, q.query, q.year, lang(q)).slice(0, 15).map(function (r) {
      return {
        id: String(r.id), title: r.title || r.name || "", year: year(r.release_date || r.first_air_date),
        overview: r.overview || "", poster: img(r.poster_path, "w342")
      };
    });
  },

  byId: function (q) { return details(q.kind === "series" ? "series" : "movie", q.id, lang(q)); },

  keywords: function (q) {
    var kind = q.kind === "series" ? "series" : "movie";
    var id = q.tmdbId ? String(q.tmdbId) : (q.imdbId ? findByImdb(q.imdbId, kind) : "");
    if (!id) return [];
    var r = call((kind === "series" ? "/tv/" : "/movie/") + encodeURIComponent(id) + "/keywords", {});
    if (!r) return [];
    return (r.keywords || r.results || []).map(function (k) { return String(k.name || "").toLowerCase(); });
  }
});
