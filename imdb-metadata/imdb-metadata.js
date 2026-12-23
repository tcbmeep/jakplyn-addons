/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "imdb-metadata",
  "name": "IMDb Metadata",
  "version": "1.1.0",
  "author": "JAKPLYN",
  "category": "metadata",
  "homepage": "https://www.imdb.com/",
  "description": "Movie and TV metadata from IMDb: titles, plots, age ratings, runtime, genres, studios, cast with characters, directors, writers, producers, composers, keywords, IMDb rating and votes, Metascore, every season's episodes with plots and stills, posters and backgrounds. No API key needed. Uses IMDb's own website data service; IMDb allows only personal, non-commercial use of its data.",
  "permissions": {
    "network": ["caching.graphql.imdb.com", "v3.sg.media-imdb.com", "m.media-amazon.com"]
  },
  "metadata": {
    "kinds": ["movie", "series"],
    "images": ["poster", "backdrop", "thumb"],
    "features": ["search", "seasons", "keywords", "ratings"]
  },
  "settings": [
    { "key": "castLimit", "label": "Cast members to keep", "type": "int", "default": 20, "description": "1-100" },
    { "key": "backdrops", "label": "Use a wide still as the background", "type": "bool", "default": true, "description": "IMDb has no dedicated backgrounds; this picks its widest still from the title." }
  ]
}
*/

var GQL = "https://caching.graphql.imdb.com/";
var SUGGEST = "https://v3.sg.media-imdb.com/suggestion/x/";
var SERIES_TYPES = { tvSeries: 1, tvMiniSeries: 1 };
var MOVIE_TYPES = { movie: 1, tvMovie: 1, video: 1, short: 1, tvSpecial: 1 };

function opts() {
  var s = jakplyn.settings();
  var n = parseInt(s.castLimit, 10);
  return { cast: isNaN(n) ? 20 : Math.max(1, Math.min(100, n)), backdrops: s.backdrops !== false };
}

function gql(query) {
  for (var attempt = 0; attempt < 3; attempt++) {
    var res = jakplyn.http.request("POST", GQL, {
      headers: { "Content-Type": "application/json", "x-imdb-client-name": "imdb-web-next" },
      json: { query: query },
      timeoutSec: 30,
      maxBytes: 5000000
    });
    if (res.status === 429 || res.status >= 500) {
      jakplyn.sleep(3000 * (attempt + 1));
      continue;
    }
    if (res.status === 403) throw new Error("stop: IMDb refused the request (HTTP 403)");
    if (res.status !== 200) throw new Error("IMDb returned HTTP " + res.status);
    var body = JSON.parse(res.text);
    if (!body.data && body.errors && body.errors.length) throw new Error("IMDb: " + body.errors[0].message);
    return body.data || {};
  }
  throw new Error("stop: IMDb is limiting requests; try again later");
}

function suggest(text) {
  var q = String(text || "").toLowerCase().replace(/[!-\/:-@\[-`{-~]+/g, " ").replace(/\s+/g, " ").trim();
  if (!q) return [];
  var res = jakplyn.http.get(SUGGEST + encodeURIComponent(q) + ".json", { timeoutSec: 20 });
  if (res.status === 404) return [];
  if (res.status !== 200) throw new Error("IMDb search returned HTTP " + res.status);
  return (JSON.parse(res.text).d || []).filter(function (r) { return /^tt\d+$/.test(r.id || ""); });
}

function kindOf(qid) {
  if (SERIES_TYPES[qid]) return "series";
  if (MOVIE_TYPES[qid]) return "movie";
  return "";
}

function findId(kind, q) {
  if (q.imdbId && /^tt\d+$/.test(q.imdbId)) return q.imdbId;
  var list = suggest(q.title).filter(function (r) { return kindOf(r.qid) === kind; });
  if (!list.length) return "";
  if (q.year > 1800) {
    for (var i = 0; i < list.length; i++) if (list[i].y === q.year) return list[i].id;
    for (var j = 0; j < list.length; j++) if (Math.abs((list[j].y || 0) - q.year) === 1) return list[j].id;
    return "";
  }
  return list[0].id;
}

function esc(s) {
  return String(s).replace(/[^a-z0-9]/gi, "");
}

function edges(conn) {
  return ((conn && conn.edges) || []).map(function (e) { return e.node; });
}

// IMDb's image server resizes on request; 300px wide is plenty for a cast photo.
function photo(img) {
  if (!img || !img.url) return "";
  return img.url.replace(/\._V1_[^/]*\.jpg$/, "._V1_UX300_.jpg");
}

var ROLE = { director: "Director", writer: "Writer", creator: "Writer", producer: "Producer", composer: "Composer" };

function details(id) {
  var o = opts();
  var d = gql('{ title(id:"' + esc(id) + '") {' +
    ' id titleText{text} releaseYear{year}' +
    ' plot{plotText{plainText}} ratingsSummary{aggregateRating voteCount} metacritic{metascore{score}}' +
    ' certificate{rating} runtime{seconds} genres{genres{text}} primaryImage{url}' +
    ' companyCredits(first:3, filter:{categories:["production"]}){edges{node{company{companyText{text}}}}}' +
    ' cast: credits(first:' + o.cast + ', filter:{categories:["cast"]}){edges{node{name{nameText{text} primaryImage{url}} ... on Cast{characters{name}}}}}' +
    ' crew: credits(first:60, filter:{categories:["director","writer","producer","composer"]}){edges{node{category{id} name{nameText{text}}}}}' +
    ' creators: principalCredits{category{id} credits{name{nameText{text}}}}' +
    ' keywords(first:50){edges{node{text}}}' +
    ' stills: images(first:30, filter:{types:["still_frame"]}){edges{node{url width height}}}' +
    ' } }').title;
  if (!d || !d.titleText) return null;

  var people = [];
  edges(d.cast).forEach(function (c) {
    var ch = (c.characters || [])[0];
    people.push({ name: c.name.nameText.text, role: "Actor", character: ch ? ch.name : "", photo: photo(c.name.primaryImage) });
  });
  var seen = {};
  var crew = edges(d.crew).map(function (c) { return { cat: c.category.id, name: c.name.nameText.text }; });
  (d.creators || []).forEach(function (g) {
    if (g.category && g.category.id === "creator") (g.credits || []).forEach(function (c) { crew.unshift({ cat: "creator", name: c.name.nameText.text }); });
  });
  crew.forEach(function (c) {
    var role = ROLE[c.cat];
    if (role && !seen[c.name + role]) {
      seen[c.name + role] = 1;
      people.push({ name: c.name, role: role });
    }
  });

  var backdrop = "";
  if (o.backdrops) {
    var wide = edges(d.stills).filter(function (i) { return i.width >= 1280 && i.width > i.height * 1.4; });
    wide.sort(function (a, b) { return b.width - a.width; });
    if (wide.length) backdrop = wide[0].url;
  }

  var r = d.ratingsSummary || {};
  var meta = d.metacritic && d.metacritic.metascore ? d.metacritic.metascore.score : 0;
  return {
    title: d.titleText.text,
    year: d.releaseYear ? d.releaseYear.year : 0,
    overview: d.plot && d.plot.plotText ? d.plot.plotText.plainText : "",
    contentRating: d.certificate ? d.certificate.rating : "",
    rating: r.aggregateRating || 0,
    runtimeSec: d.runtime ? d.runtime.seconds : 0,
    genres: d.genres ? d.genres.genres.map(function (g) { return g.text; }) : [],
    studios: edges(d.companyCredits).map(function (c) { return c.company.companyText.text; }),
    people: people,
    imdbId: d.id,
    keywords: edges(d.keywords).map(function (k) { return String(k.text).toLowerCase(); }),
    ratings: { imdb: r.aggregateRating || 0, imdbVotes: r.voteCount || 0, metascore: meta || 0, imdbId: d.id },
    images: { poster: d.primaryImage ? d.primaryImage.url : "", backdrop: backdrop }
  };
}

function lookup(kind, q) {
  var id = findId(kind, q);
  return id ? details(id) : null;
}

function season(id, number) {
  var out = [];
  var after = "";
  for (var page = 0; page < 10; page++) {
    var d = gql('{ title(id:"' + esc(id) + '") { episodes { episodes(first:250' + (after ? ', after:"' + esc(after) + '"' : "") +
      ', filter:{includeSeasons:["' + number + '"]}) { pageInfo{hasNextPage endCursor} edges{node{' +
      ' id titleText{text} series{displayableEpisodeNumber{episodeNumber{text}}} plot{plotText{plainText}}' +
      ' releaseYear{year} runtime{seconds} ratingsSummary{aggregateRating} primaryImage{url} }} } } } }').title;
    var conn = d && d.episodes && d.episodes.episodes;
    if (!conn) break;
    edges(conn).forEach(function (e) {
      var n = parseInt(e.series && e.series.displayableEpisodeNumber ? e.series.displayableEpisodeNumber.episodeNumber.text : "", 10);
      if (!(n > 0)) return;
      out.push({
        season: number, episode: n, title: e.titleText ? e.titleText.text : "", imdbId: e.id,
        overview: e.plot && e.plot.plotText ? e.plot.plotText.plainText : "",
        year: e.releaseYear ? e.releaseYear.year : 0, runtimeSec: e.runtime ? e.runtime.seconds : 0,
        rating: e.ratingsSummary ? e.ratingsSummary.aggregateRating || 0 : 0,
        images: { thumb: e.primaryImage ? e.primaryImage.url : "" }
      });
    });
    if (!conn.pageInfo || !conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return out;
}

jakplyn.metadata.provide({
  movie: function (q) { return lookup("movie", q); },
  series: function (q) { return lookup("series", q); },

  season: function (q) {
    var id = findId("series", q);
    return id ? season(id, q.season) : [];
  },

  search: function (q) {
    if (/^tt\d+$/.test(String(q.query).trim())) {
      var one = details(String(q.query).trim());
      return one ? [{ id: one.imdbId, title: one.title, year: one.year, overview: one.overview, poster: one.images.poster }] : [];
    }
    var want = q.kind === "series" ? "series" : "movie";
    return suggest(q.query).filter(function (r) { return kindOf(r.qid) === want; }).slice(0, 15).map(function (r) {
      return { id: r.id, title: r.l || "", year: r.y || 0, overview: r.s || "", poster: r.i ? r.i.imageUrl : "" };
    });
  },

  byId: function (q) { return /^tt\d+$/.test(q.id) ? details(q.id) : null; },

  keywords: function (q) {
    var id = findId(q.kind === "series" ? "series" : "movie", q);
    if (!id) return [];
    var d = gql('{ title(id:"' + esc(id) + '") { keywords(first:50){edges{node{text}}} } }').title;
    return d ? edges(d.keywords).map(function (k) { return String(k.text).toLowerCase(); }) : [];
  },

  ratings: function (q) {
    var id = findId(q.kind === "series" ? "series" : "movie", q);
    if (!id) return null;
    var d = gql('{ title(id:"' + esc(id) + '") { id ratingsSummary{aggregateRating voteCount} metacritic{metascore{score}} } }').title;
    if (!d) return null;
    var r = d.ratingsSummary || {};
    return { imdb: r.aggregateRating || 0, imdbVotes: r.voteCount || 0, metascore: d.metacritic && d.metacritic.metascore ? d.metacritic.metascore.score : 0, imdbId: d.id };
  }
});
