/* jakplyn-addon
{
  "jakplyn": "addon/1",
  "id": "tvmaze-metadata",
  "name": "TVmaze Metadata",
  "version": "1.1.0",
  "author": "JAKPLYN",
  "category": "metadata",
  "homepage": "https://www.tvmaze.com/",
  "description": "TV show metadata from TVmaze: plots, genres, network, cast and crew, every season's episodes with plots and stills, posters, backgrounds and title logos. No API key needed. Data from TVmaze (tvmaze.com), licensed CC BY-SA.",
  "permissions": {
    "network": ["api.tvmaze.com", "static.tvmaze.com"]
  },
  "metadata": {
    "kinds": ["series"],
    "images": ["poster", "backdrop", "logo", "thumb"],
    "features": ["search", "seasons"]
  },
  "settings": [
    { "key": "castLimit", "label": "Cast members to keep", "type": "int", "default": 20, "description": "1-100" }
  ]
}
*/

var API = "https://api.tvmaze.com";
var showIds = {};
var showIdCount = 0;

function opts() {
  var s = jakplyn.settings();
  var n = parseInt(s.castLimit, 10);
  return { cast: isNaN(n) ? 20 : Math.max(1, Math.min(100, n)) };
}

function call(path) {
  for (var attempt = 0; attempt < 4; attempt++) {
    var res = jakplyn.http.get(API + path, { headers: { Accept: "application/json" }, timeoutSec: 20 });
    if (res.status === 429) {
      jakplyn.sleep(2500 * (attempt + 1));
      continue;
    }
    if (res.status === 404) return null;
    if (res.status !== 200) throw new Error("TVmaze returned HTTP " + res.status);
    return JSON.parse(res.text);
  }
  throw new Error("stop: TVmaze is limiting requests; try again later");
}

function text(html) {
  return String(html || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}

function year(date) {
  var y = parseInt(String(date || "").slice(0, 4), 10);
  return isNaN(y) ? 0 : y;
}

function remember(key, id) {
  if (showIdCount > 500) {
    showIds = {};
    showIdCount = 0;
  }
  showIds[key] = id;
  showIdCount++;
}

function findShowId(q) {
  if (q.imdbId) {
    if (showIds["imdb:" + q.imdbId]) return showIds["imdb:" + q.imdbId];
    var byImdb = call("/lookup/shows?imdb=" + encodeURIComponent(q.imdbId));
    if (byImdb) {
      remember("imdb:" + q.imdbId, byImdb.id);
      return byImdb.id;
    }
  }
  if (!q.title) return 0;
  var list = call("/search/shows?q=" + encodeURIComponent(q.title)) || [];
  var best = null;
  for (var i = 0; i < list.length; i++) {
    var s = list[i].show;
    if (!best) best = s;
    if (q.year > 1800 && year(s.premiered) === q.year) {
      best = s;
      break;
    }
  }
  return best ? best.id : 0;
}

function pickImage(images, type) {
  var list = (images || []).filter(function (i) { return i.type === type && i.resolutions && i.resolutions.original; });
  if (!list.length) return "";
  var main = list.filter(function (i) { return i.main; })[0] || list[0];
  return main.resolutions.original.url;
}

function crewRole(type) {
  if (type === "Creator" || type === "Developer") return "Writer";
  if (type === "Executive Producer") return "Producer";
  if (type === "Composer" || type === "Music") return "Composer";
  return "";
}

function show(id) {
  var s = call("/shows/" + id + "?embed=cast");
  if (!s) return null;
  var emb = s._embedded || {};
  emb.crew = call("/shows/" + id + "/crew") || [];
  emb.images = call("/shows/" + id + "/images") || [];
  var people = [];
  (emb.cast || []).slice(0, opts().cast).forEach(function (c) {
    people.push({ name: c.person.name, role: "Actor", character: c.character ? c.character.name : "", photo: c.person.image ? c.person.image.medium : "" });
  });
  var seen = {};
  (emb.crew || []).forEach(function (c) {
    var role = crewRole(c.type);
    if (role && !seen[c.person.name + role]) {
      seen[c.person.name + role] = 1;
      people.push({ name: c.person.name, role: role });
    }
  });
  var images = emb.images || [];
  var net = s.network || s.webChannel;
  return {
    title: s.name || "",
    year: year(s.premiered),
    overview: text(s.summary),
    rating: (s.rating && s.rating.average) || 0,
    runtimeMin: s.averageRuntime || s.runtime || 0,
    genres: s.genres || [],
    studios: net ? [net.name] : [],
    people: people,
    imdbId: (s.externals && s.externals.imdb) || "",
    images: {
      poster: pickImage(images, "poster") || (s.image ? s.image.original : ""),
      backdrop: pickImage(images, "background"),
      logo: pickImage(images, "typography")
    }
  };
}

jakplyn.metadata.provide({
  series: function (q) {
    var id = findShowId(q);
    return id ? show(id) : null;
  },

  season: function (q) {
    var id = findShowId({ imdbId: q.imdbId, title: q.title, year: q.year });
    if (!id) return [];
    var eps = call("/shows/" + id + "/episodes") || [];
    return eps.filter(function (e) { return e.season === q.season && e.number; }).map(function (e) {
      return {
        season: e.season, episode: e.number, title: e.name || "", overview: text(e.summary),
        year: year(e.airdate), runtimeMin: e.runtime || 0, rating: (e.rating && e.rating.average) || 0,
        images: { thumb: e.image ? e.image.original : "" }
      };
    });
  },

  search: function (q) {
    return (call("/search/shows?q=" + encodeURIComponent(q.query)) || []).slice(0, 15).map(function (r) {
      var s = r.show;
      return { id: String(s.id), title: s.name || "", year: year(s.premiered), overview: text(s.summary), poster: s.image ? s.image.medium : "" };
    });
  },

  byId: function (q) {
    var id = parseInt(q.id, 10);
    return id > 0 ? show(id) : null;
  }
});
