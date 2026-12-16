// Ejecutar con JavaScriptCore (macOS) o Node:
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/data.test.js
//   node tests/data.test.js
var isNode = typeof require === "function" && typeof module !== "undefined";
if (isNode) {
  require("../js/data.js");
} else {
  load("js/data.js");
}
var log = typeof print === "function" ? print : console.log;
var D = ReviewsData;
var failures = 0;

function eq(actual, expected, name) {
  var a = JSON.stringify(actual);
  var e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    log("FAIL " + name + "\n  esperado: " + e + "\n  obtenido: " + a);
  } else {
    log("ok   " + name);
  }
}

var HEADER = "store,os,review_id,app_version,rating,title,comment,country,reviewed_at\n";

// parseCsv
var csv =
  HEADER +
  'apple,ios,1,3.6.9,1,Pésimo,"Sirve 2/5\nPara una emergencia, no",ec,2026-12-10T19:06:02-07:00\r\n' +
  'google,android,2,3.10.0,5,,"Dijo ""excelente""",,2026-11-02T10:00:00+00:00\n';
var rows = D.parseCsv(csv);
eq(rows.length, 2, "parseCsv: cantidad de filas");
eq(rows[0].comment, "Sirve 2/5\nPara una emergencia, no", "parseCsv: salto de línea y coma entre comillas");
eq(rows[1].comment, 'Dijo "excelente"', "parseCsv: comillas escapadas");
eq(rows[1].country, "", "parseCsv: campo vacío");
eq(D.parseCsv("").length, 0, "parseCsv: vacío");
eq(D.parseCsv(HEADER).length, 0, "parseCsv: solo encabezado");
eq(D.parseCsv("\ufeff" + csv).length, 2, "parseCsv: BOM");

// toReviews
var reviews = D.toReviews(
  rows.concat([{ rating: "9", reviewed_at: "2026-01-01T00:00:00+00:00" }, { rating: "3", reviewed_at: "basura" }])
);
eq(reviews.length, 2, "toReviews: descarta filas inválidas");
eq(reviews[0].id, "apple:1", "toReviews: orden descendente por fecha");
eq(reviews[0].month, "2026-12", "toReviews: mes");

// filtros
eq(D.filterReviews(reviews, { os: "android" }).length, 1, "filter: os");
eq(D.filterReviews(reviews, { rating: "1" }).length, 1, "filter: rating");
eq(D.filterReviews(reviews, { version: "3.10.0" }).length, 1, "filter: versión");
eq(D.filterReviews(reviews, { text: "EMERGENCIA" }).length, 1, "filter: texto sin distinguir mayúsculas");
eq(D.filterReviews(reviews, {}).length, 2, "filter: sin filtros");

// resúmenes
eq(D.summary(reviews), { count: 2, avg: 3, low: 1, lowPct: 50 }, "summary");
eq(D.summary([]), { count: 0, avg: 0, low: 0, lowPct: 0 }, "summary vacío");
eq(D.distribution(reviews), [1, 0, 0, 0, 1], "distribution");
eq(
  D.byMonth(reviews).map(function (m) { return m.key; }),
  ["2026-11", "2026-12"],
  "byMonth: orden ascendente"
);
eq(
  D.byVersion(reviews).map(function (v) { return v.key; }),
  ["3.6.9", "3.10.0"],
  "byVersion: orden numérico"
);
eq(D.uniqueVersions(reviews), ["3.10.0", "3.6.9"], "uniqueVersions: más nueva primero");
eq(D.compareVersions("3.10.0", "3.9.9") > 0, true, "compareVersions");

if (failures > 0) {
  log(failures + " prueba(s) fallaron");
  if (isNode) process.exit(1);
  throw new Error("tests failed");
}
log("Todas las pruebas pasaron");
