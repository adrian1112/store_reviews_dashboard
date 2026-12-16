/* Lógica pura del dashboard (sin DOM) para poder probarla fuera del navegador. */
(function (root) {
  "use strict";

  /** Parser CSV (RFC 4180): comillas, comillas escapadas y saltos de línea dentro de campos. */
  function parseCsv(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    var records = [];
    var field = "";
    var record = [];
    var inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        record.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        record.push(field);
        field = "";
        records.push(record);
        record = [];
      } else {
        field += ch;
      }
    }
    if (field !== "" || record.length > 0) {
      record.push(field);
      records.push(record);
    }
    if (records.length === 0) return [];
    var header = records[0];
    return records
      .slice(1)
      .filter(function (r) {
        return !(r.length === 1 && r[0] === "");
      })
      .map(function (r) {
        var obj = {};
        header.forEach(function (name, idx) {
          obj[name] = r[idx] === undefined ? "" : r[idx];
        });
        return obj;
      });
  }

  /** Convierte las filas del CSV en reseñas tipadas. Descarta filas inválidas. */
  function toReviews(rows) {
    var reviews = [];
    rows.forEach(function (row) {
      var rating = parseInt(row.rating, 10);
      var time = Date.parse(row.reviewed_at);
      if (!(rating >= 1 && rating <= 5) || isNaN(time)) return;
      reviews.push({
        id: row.store + ":" + row.review_id,
        os: row.os,
        version: row.app_version || "",
        rating: rating,
        title: row.title || "",
        comment: row.comment || "",
        time: time,
        month: row.reviewed_at.slice(0, 7),
      });
    });
    reviews.sort(function (a, b) {
      return b.time - a.time;
    });
    return reviews;
  }

  /** Filtros: { os, rating, version, text }. Valores vacíos no filtran. */
  function filterReviews(reviews, f) {
    var text = (f.text || "").trim().toLowerCase();
    return reviews.filter(function (r) {
      if (f.os && r.os !== f.os) return false;
      if (f.rating && r.rating !== Number(f.rating)) return false;
      if (f.version && r.version !== f.version) return false;
      if (text && (r.title + " " + r.comment).toLowerCase().indexOf(text) === -1) return false;
      return true;
    });
  }

  function average(values) {
    if (values.length === 0) return 0;
    var sum = 0;
    values.forEach(function (v) {
      sum += v;
    });
    return sum / values.length;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function summary(reviews) {
    var low = reviews.filter(function (r) {
      return r.rating <= 2;
    }).length;
    return {
      count: reviews.length,
      avg: round2(average(reviews.map(function (r) { return r.rating; }))),
      low: low,
      lowPct: reviews.length ? Math.round((low / reviews.length) * 1000) / 10 : 0,
    };
  }

  function groupBy(reviews, keyFn) {
    var groups = {};
    reviews.forEach(function (r) {
      var key = keyFn(r);
      (groups[key] = groups[key] || []).push(r);
    });
    return Object.keys(groups).map(function (key) {
      var s = summary(groups[key]);
      return { key: key, count: s.count, avg: s.avg, low: s.low };
    });
  }

  /** Serie mensual ascendente por año-mes. */
  function byMonth(reviews) {
    return groupBy(reviews, function (r) {
      return r.month;
    }).sort(function (a, b) {
      return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    });
  }

  /** Compara versiones numéricamente: "3.10.0" > "3.9.9". */
  function compareVersions(a, b) {
    var pa = a.split(".");
    var pb = b.split(".");
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var na = parseInt(pa[i] || "0", 10) || 0;
      var nb = parseInt(pb[i] || "0", 10) || 0;
      if (na !== nb) return na - nb;
    }
    return 0;
  }

  /** Serie por versión ascendente. Las reseñas sin versión se agrupan como "s/v". */
  function byVersion(reviews) {
    return groupBy(reviews, function (r) {
      return r.version || "s/v";
    }).sort(function (a, b) {
      return compareVersions(a.key, b.key);
    });
  }

  /** Cantidad de reseñas por estrella: [n1, n2, n3, n4, n5]. */
  function distribution(reviews) {
    var counts = [0, 0, 0, 0, 0];
    reviews.forEach(function (r) {
      counts[r.rating - 1]++;
    });
    return counts;
  }

  function uniqueVersions(reviews) {
    var seen = {};
    reviews.forEach(function (r) {
      if (r.version) seen[r.version] = true;
    });
    return Object.keys(seen).sort(function (a, b) {
      return compareVersions(b, a);
    });
  }

  root.ReviewsData = {
    parseCsv: parseCsv,
    toReviews: toReviews,
    filterReviews: filterReviews,
    summary: summary,
    byMonth: byMonth,
    byVersion: byVersion,
    distribution: distribution,
    uniqueVersions: uniqueVersions,
    compareVersions: compareVersions,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
