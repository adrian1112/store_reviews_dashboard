/* Dashboard: carga data/reviews.csv, aplica filtros y dibuja KPIs, gráficos y tabla.
 * Los comentarios vienen de usuarios externos: se insertan siempre con textContent,
 * nunca con innerHTML. */
(function () {
  "use strict";

  var D = ReviewsData;
  var PAGE_SIZE = 50;
  var OS_LABEL = { android: "Android", ios: "iOS" };

  var allReviews = [];
  var visibleRows = 0;
  var charts = {};

  function $(id) {
    return document.getElementById(id);
  }

  function currentFilters() {
    return {
      os: $("f-os").value,
      version: $("f-version").value,
      rating: $("f-rating").value,
      text: $("f-text").value,
    };
  }

  function formatDate(time) {
    return new Date(time).toLocaleDateString("es-EC", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function stars(rating) {
    return "★".repeat(rating) + "☆".repeat(5 - rating);
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function renderKpis(filtered) {
    var s = D.summary(filtered);
    $("k-count").textContent = s.count.toLocaleString("es-EC");
    $("k-avg").textContent = s.count ? s.avg.toFixed(2) : "–";
    $("k-low").textContent = s.low.toLocaleString("es-EC");
    $("k-lowpct").textContent = s.count ? s.lowPct.toFixed(1) + " %" : "–";
  }

  function upsertChart(id, config) {
    if (charts[id]) {
      charts[id].data = config.data;
      charts[id].update();
      return;
    }
    charts[id] = new Chart($(id), config);
  }

  function renderCharts(filtered) {
    var accent = cssVar("--accent");
    var bad = cssVar("--bad");
    var muted = cssVar("--muted");
    var text = cssVar("--text");
    Chart.defaults.color = muted;
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    var baseOptions = { responsive: true, maintainAspectRatio: false };

    var months = D.byMonth(filtered);
    upsertChart("c-month", {
      type: "bar",
      data: {
        labels: months.map(function (m) { return m.key; }),
        datasets: [
          {
            type: "line",
            label: "Promedio",
            data: months.map(function (m) { return m.avg; }),
            yAxisID: "yAvg",
            borderColor: bad,
            backgroundColor: bad,
            tension: 0.2,
          },
          {
            label: "Reseñas",
            data: months.map(function (m) { return m.count; }),
            yAxisID: "yCount",
            backgroundColor: accent,
          },
        ],
      },
      options: Object.assign({}, baseOptions, {
        scales: {
          yCount: { position: "left", beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: "Reseñas", color: text } },
          yAvg: { position: "right", min: 1, max: 5, grid: { drawOnChartArea: false }, title: { display: true, text: "Promedio", color: text } },
        },
      }),
    });

    upsertChart("c-dist", {
      type: "bar",
      data: {
        labels: ["1 ★", "2 ★", "3 ★", "4 ★", "5 ★"],
        datasets: [
          {
            label: "Reseñas",
            data: D.distribution(filtered),
            backgroundColor: [bad, bad, muted, accent, accent],
          },
        ],
      },
      options: Object.assign({}, baseOptions, {
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      }),
    });

    var versions = D.byVersion(filtered);
    upsertChart("c-version", {
      type: "bar",
      data: {
        labels: versions.map(function (v) { return v.key; }),
        datasets: [
          {
            label: "Promedio",
            data: versions.map(function (v) { return v.avg; }),
            backgroundColor: accent,
          },
        ],
      },
      options: Object.assign({}, baseOptions, {
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              afterLabel: function (ctx) {
                var v = versions[ctx.dataIndex];
                return v.count + " reseñas, " + v.low + " de 1-2 ★";
              },
            },
          },
        },
        scales: { y: { min: 0, max: 5 } },
      }),
    });
  }

  function appendRow(tbody, review) {
    var tr = document.createElement("tr");

    var date = document.createElement("td");
    date.textContent = formatDate(review.time);

    var os = document.createElement("td");
    os.textContent = OS_LABEL[review.os] || review.os;

    var version = document.createElement("td");
    version.textContent = review.version || "–";

    var rating = document.createElement("td");
    rating.className = "stars" + (review.rating <= 2 ? " low" : "");
    rating.textContent = stars(review.rating);
    rating.title = review.rating + " de 5";

    var comment = document.createElement("td");
    comment.className = "comment";
    if (review.title) {
      var title = document.createElement("strong");
      title.textContent = review.title;
      comment.appendChild(title);
    }
    comment.appendChild(document.createTextNode(review.comment));

    [date, os, version, rating, comment].forEach(function (td) {
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }

  function renderTable(filtered, reset) {
    var tbody = $("t-body");
    if (reset) {
      tbody.textContent = "";
      visibleRows = 0;
    }
    var next = filtered.slice(visibleRows, visibleRows + PAGE_SIZE);
    next.forEach(function (review) {
      appendRow(tbody, review);
    });
    visibleRows += next.length;
    $("t-count").textContent = "(" + visibleRows + " de " + filtered.length + ")";
    $("t-more").hidden = visibleRows >= filtered.length;
  }

  function render() {
    var filtered = D.filterReviews(allReviews, currentFilters());
    renderKpis(filtered);
    renderCharts(filtered);
    renderTable(filtered, true);
  }

  function showMore() {
    renderTable(D.filterReviews(allReviews, currentFilters()), false);
  }

  function fillVersions() {
    var select = $("f-version");
    D.uniqueVersions(allReviews).forEach(function (version) {
      var option = document.createElement("option");
      option.value = version;
      option.textContent = version;
      select.appendChild(option);
    });
  }

  function debounce(fn, ms) {
    var timer;
    return function () {
      clearTimeout(timer);
      timer = setTimeout(fn, ms);
    };
  }

  function showError(message) {
    var el = $("error");
    el.textContent = message;
    el.hidden = false;
    $("updated").textContent = "";
  }

  function init() {
    // no-store: evita ver datos viejos tras la actualización diaria.
    fetch("data/reviews.csv", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.text();
      })
      .then(function (text) {
        allReviews = D.toReviews(D.parseCsv(text));
        if (allReviews.length === 0) {
          showError("Todavía no hay reseñas para mostrar.");
          return;
        }
        $("updated").textContent = "Última reseña: " + formatDate(allReviews[0].time);
        fillVersions();
        ["f-os", "f-version", "f-rating"].forEach(function (id) {
          $(id).addEventListener("change", render);
        });
        $("f-text").addEventListener("input", debounce(render, 250));
        $("t-more").addEventListener("click", showMore);
        render();
      })
      .catch(function (error) {
        showError("No se pudo cargar data/reviews.csv (" + error.message + ").");
      });
  }

  init();
})();
