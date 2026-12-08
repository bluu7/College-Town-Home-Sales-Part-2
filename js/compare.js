/* Compare two places side by side: two campus areas or two cities. Uses every
   valid-price sale (from $10,000 to $5,000,000), and the choices are kept in
   the page address, like the other sections. */
(function () {
  "use strict";

  // Chart colours come from the light or dark theme (see js/theme.js).
  var COLORS = window.Theme.colors;

  var DEFAULT_PLACES = {
    campus: ["Purdue University", "University of Illinois Urbana-Champaign"],
    city: ["Champaign, IL", "Urbana, IL"]
  };

  var records = [];
  var campusList = [];
  var cityList = [];
  var chart = null;

  // ---- formatting and statistics -----------------------------------------

  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function count(n) { return Math.round(n).toLocaleString("en-US"); }
  function days(n) { return n.toFixed(1) + (Math.round(n) === 1 ? " day" : " days"); }
  function miles(n) { return n.toFixed(1) + " miles"; }
  function sqft(n) { return Math.round(n).toLocaleString("en-US") + " sq ft"; }

  function median(values) {
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function fillSelect(id, values, selected) {
    var select = document.getElementById(id);
    select.innerHTML = "";
    values.forEach(function (v) {
      var option = document.createElement("option");
      option.value = v;
      option.textContent = v;
      if (v === selected) option.selected = true;
      select.appendChild(option);
    });
  }

  function mode() { return document.getElementById("cmp-type").value; }

  function placeKey(r) { return mode() === "campus" ? r.campus : r.city; }

  // The metrics for one place, from its valid-price sales.
  function summarise(name) {
    var rows = records.filter(function (r) {
      return window.SalesData.isValidPrice(r) && placeKey(r) === name;
    });
    var withSqft = rows.filter(function (r) { return !isNaN(r.sqft); });
    var withDays = rows.filter(function (r) { return !isNaN(r.days); });
    var withMiles = rows.filter(function (r) { return !isNaN(r.miles); });
    return {
      name: name,
      sales: rows.length,
      medianPrice: rows.length ? median(rows.map(function (r) { return r.price; })) : null,
      medianSqft: withSqft.length ? median(withSqft.map(function (r) { return r.sqft; })) : null,
      medianDays: withDays.length ? median(withDays.map(function (r) { return r.days; })) : null,
      medianMiles: withMiles.length ? median(withMiles.map(function (r) { return r.miles; })) : null
    };
  }

  // ---- the section ---------------------------------------------------------

  function renderTable(a, b) {
    var container = document.getElementById("cmp-table");
    container.innerHTML = "";
    var table = document.createElement("table");
    var head = document.createElement("thead");
    var headRow = document.createElement("tr");
    ["Measure", a.name, b.name].forEach(function (text, i) {
      var th = document.createElement("th");
      th.scope = "col";
      th.textContent = text;
      if (i > 0) th.className = "num";
      headRow.appendChild(th);
    });
    head.appendChild(headRow);
    table.appendChild(head);

    function dash(value, format) { return value === null ? "–" : format(value); }
    var measures = [
      ["Sales", count(a.sales), count(b.sales)],
      ["Median sale price", dash(a.medianPrice, money), dash(b.medianPrice, money)],
      ["Median living area", dash(a.medianSqft, sqft), dash(b.medianSqft, sqft)],
      ["Median days on market", dash(a.medianDays, days), dash(b.medianDays, days)],
      ["Median miles to campus", dash(a.medianMiles, miles), dash(b.medianMiles, miles)]
    ];
    var body = document.createElement("tbody");
    measures.forEach(function (row) {
      var tr = document.createElement("tr");
      row.forEach(function (text, i) {
        var td = document.createElement("td");
        td.textContent = text;
        if (i > 0) td.className = "num";
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    container.appendChild(table);
  }

  function drawChart(a, b) {
    var canvas = document.getElementById("cmp-chart");
    canvas.parentNode.style.height = "200px";
    var values = [a.medianPrice || 0, b.medianPrice || 0];
    var labels = [a.name, b.name];
    var colors = [COLORS.accent, COLORS.neutral];
    if (chart) chart.destroy();
    chart = new Chart(canvas, {
      type: "bar",
      data: { labels: labels, datasets: [{ data: values, backgroundColor: colors, borderRadius: 3, maxBarThickness: 34 }] },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (ctx) {
            var place = ctx.dataIndex === 0 ? a : b;
            return place.name + ": median " + (place.medianPrice === null ? "no sales" : money(place.medianPrice)) +
              " from " + count(place.sales) + " sales";
          } } }
        },
        scales: {
          x: {
            title: { display: true, text: "Median sale price (valid prices only)", color: COLORS.muted },
            ticks: { callback: function (v) { return money(v); } },
            grid: { color: COLORS.grid }
          },
          y: {
            title: { display: true, text: "Place", color: COLORS.muted },
            grid: { display: false },
            ticks: { autoSkip: false, color: COLORS.ink }
          }
        }
      }
    });
  }

  function update() {
    var a = document.getElementById("cmp-a").value;
    var b = document.getElementById("cmp-b").value;

    window.Share.write({
      "cmp-type": { value: mode(), def: "campus" },
      "cmp-a": { value: a, def: DEFAULT_PLACES[mode()][0] },
      "cmp-b": { value: b, def: DEFAULT_PLACES[mode()][1] }
    });

    if (a === "" || b === "") return;
    if (a === b) {
      setText("cmp-summary", "Choose two different " + (mode() === "campus" ? "campus areas" : "cities") + " to compare.");
      document.getElementById("cmp-table").innerHTML = "";
      if (chart) { chart.destroy(); chart = null; }
      return;
    }

    var pa = summarise(a);
    var pb = summarise(b);
    var text;
    if (pa.sales === 0 || pb.sales === 0) {
      text = (pa.sales === 0 ? a : b) + " has no valid-price sales in the data, so the comparison is not available.";
    } else {
      var diff = pa.medianPrice - pb.medianPrice;
      var higher = diff >= 0 ? pa : pb;
      var lower = diff >= 0 ? pb : pa;
      var gap = Math.abs(diff);
      var pct = lower.medianPrice === 0 ? 0 : gap / lower.medianPrice * 100;
      text = a + " has a median sale price of " + money(pa.medianPrice) + " from " + count(pa.sales) +
        " sales. " + b + " has " + money(pb.medianPrice) + " from " + count(pb.sales) + " sales. " +
        higher.name + " is higher by " + money(gap) + " (" + pct.toFixed(1) + "% above " + lower.name + ").";
    }
    setText("cmp-summary", text);
    renderTable(pa, pb);
    if (pa.sales > 0 && pb.sales > 0) {
      drawChart(pa, pb);
    } else if (chart) {
      chart.destroy();
      chart = null;
    }
  }

  function populatePlaces(selectedA, selectedB) {
    var names = mode() === "campus" ? campusList : cityList;
    fillSelect("cmp-a", names, selectedA);
    fillSelect("cmp-b", names, selectedB);
  }

  function changeMode() {
    var type = mode();
    populatePlaces(DEFAULT_PLACES[type][0], DEFAULT_PLACES[type][1]);
    update();
  }

  function setEnabled(enabled) {
    ["cmp-type", "cmp-a", "cmp-b"].forEach(function (id) { document.getElementById(id).disabled = !enabled; });
  }

  function start(data) {
    records = data.records;
    campusList = data.campuses;
    cityList = data.cities;

    // Settings from a shared link: the type first, then the two places.
    window.Share.restore("cmp-type");
    populatePlaces(DEFAULT_PLACES[mode()][0], DEFAULT_PLACES[mode()][1]);
    window.Share.restore("cmp-a");
    window.Share.restore("cmp-b");

    document.getElementById("cmp-type").addEventListener("change", changeMode);
    document.getElementById("cmp-a").addEventListener("change", update);
    document.getElementById("cmp-b").addEventListener("change", update);
    setEnabled(true);
    window.Theme.onChange(update);
    update();
  }

  function fail(error) {
    setText("cmp-summary", "The sales data could not be loaded (" + error.message + "). Reload the page to try again.");
  }

  setEnabled(false);
  window.SalesData.ready.then(start).catch(fail);
})();
