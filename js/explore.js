/* Explore: filters that change the key numbers, and a sortable table of results
   by city. Q1 to Q6 always use all rows, and Q7 to Q10 have their own settings,
   so these filters never change those answers. */
(function () {
  "use strict";

  var SQFT_MAX_SLIDER = 6000;
  var SQFT_STEP = 50;

  var records = [];
  var PRICE_MIN;
  var PRICE_MAX;
  var isValidPrice;

  var sort = { key: "sales", direction: "descending" };
  var lastRows = [];
  var COLORS = window.Theme.colors;
  var exploreChart = null;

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

  function fillSelect(id, values) {
    var select = document.getElementById(id);
    values.forEach(function (v) {
      var option = document.createElement("option");
      option.value = String(v);
      option.textContent = String(v);
      select.appendChild(option);
    });
  }

  function matchesBeds(beds, choice) {
    if (choice === "") return true;
    if (choice === "5+") return beds >= 5;
    return beds === Number(choice);
  }

  // A feature is yes (1), no (0) or unknown (NaN, a blank in the data).
  function matchesFeature(value, choice) {
    if (choice === "") return true;
    if (choice === "unknown") return isNaN(value);
    if (choice === "yes") return value === 1;
    return value === 0;
  }

  // ---- living area: slider and number inputs stay in step -----------------

  function sqftInput(id) { return document.getElementById(id); }

  // A slider at its end means "no limit", as does a blank number box.
  function syncSliderFromNumber(which) {
    var numberBox = sqftInput(which === "lo" ? "ex-sqft-min" : "ex-sqft-max");
    var slider = sqftInput(which === "lo" ? "ex-sqft-lo" : "ex-sqft-hi");
    var value = numberBox.value === "" ? (which === "lo" ? 0 : SQFT_MAX_SLIDER) : Number(numberBox.value);
    slider.value = String(Math.min(Math.max(value, 0), SQFT_MAX_SLIDER));
  }

  function syncNumberFromSlider(which) {
    var slider = sqftInput(which === "lo" ? "ex-sqft-lo" : "ex-sqft-hi");
    var numberBox = sqftInput(which === "lo" ? "ex-sqft-min" : "ex-sqft-max");
    var value = Number(slider.value);
    if (which === "lo") {
      numberBox.value = value === 0 ? "" : String(value);
    } else {
      numberBox.value = value === SQFT_MAX_SLIDER ? "" : String(value);
    }
  }

  function readSqft() {
    var minText = sqftInput("ex-sqft-min").value;
    var maxText = sqftInput("ex-sqft-max").value;
    return {
      lo: minText === "" ? null : Number(minText),
      hi: maxText === "" ? null : Number(maxText)
    };
  }

  // ---- filters -----------------------------------------------------------

  function readFilters() {
    var minText = document.getElementById("ex-min").value;
    var maxText = document.getElementById("ex-max").value;
    var sq = readSqft();
    return {
      campus: document.getElementById("ex-campus").value,
      city: document.getElementById("ex-city").value,
      year: document.getElementById("ex-year").value,
      beds: document.getElementById("ex-beds").value,
      garage: document.getElementById("ex-garage").value,
      basement: document.getElementById("ex-basement").value,
      fireplace: document.getElementById("ex-fireplace").value,
      // The price rule always applies: the boxes can only narrow it.
      lo: minText === "" ? PRICE_MIN : Math.max(Number(minText), PRICE_MIN),
      hi: maxText === "" ? PRICE_MAX : Math.min(Number(maxText), PRICE_MAX),
      sqftLo: sq.lo,
      sqftHi: sq.hi
    };
  }

  function filterRows(f) {
    return records.filter(function (r) {
      if (!isValidPrice(r)) return false;
      if (r.price < f.lo || r.price > f.hi) return false;
      if (f.campus !== "" && r.campus !== f.campus) return false;
      if (f.city !== "" && r.city !== f.city) return false;
      if (f.year !== "" && String(r.saleYear) !== f.year) return false;
      if (!matchesBeds(r.beds, f.beds)) return false;
      if (!matchesFeature(r.garage, f.garage)) return false;
      if (!matchesFeature(r.basement, f.basement)) return false;
      if (!matchesFeature(r.fireplace, f.fireplace)) return false;
      if (f.sqftLo !== null || f.sqftHi !== null) {
        if (isNaN(r.sqft)) return false;
        if (f.sqftLo !== null && r.sqft < f.sqftLo) return false;
        if (f.sqftHi !== null && r.sqft > f.sqftHi) return false;
      }
      return true;
    });
  }

  // ---- results by city and sorting ---------------------------------------

  function cityRows(rows) {
    var byCity = {};
    rows.forEach(function (r) {
      if (!byCity[r.city]) byCity[r.city] = [];
      byCity[r.city].push(r);
    });
    return Object.keys(byCity).map(function (city) {
      var list = byCity[city];
      var withSqft = list.filter(function (r) { return !isNaN(r.sqft); });
      var withDays = list.filter(function (r) { return !isNaN(r.days); });
      return {
        city: city,
        sales: list.length,
        medianPrice: median(list.map(function (r) { return r.price; })),
        medianSqft: withSqft.length ? median(withSqft.map(function (r) { return r.sqft; })) : null,
        medianDays: withDays.length ? median(withDays.map(function (r) { return r.days; })) : null
      };
    });
  }

  var COLUMNS = [
    { key: "city", label: "City", type: "text" },
    { key: "sales", label: "Sales", type: "number" },
    { key: "medianPrice", label: "Median sale price", type: "number" },
    { key: "medianSqft", label: "Median living area", type: "number" },
    { key: "medianDays", label: "Median days on market", type: "number" }
  ];

  function compareRows(a, b) {
    var dir = sort.direction === "ascending" ? 1 : -1;
    var av = a[sort.key];
    var bv = b[sort.key];
    // Missing values always go last, whichever way the column is sorted.
    if (av === null && bv === null) return a.city < b.city ? -1 : 1;
    if (av === null) return 1;
    if (bv === null) return -1;
    if (av === bv) return a.city < b.city ? -1 : 1;
    if (typeof av === "string") return dir * (av < bv ? -1 : 1);
    return dir * (av - bv);
  }

  function renderTable(rows) {
    var container = document.getElementById("ex-table");
    container.innerHTML = "";
    if (rows.length === 0) return;

    var table = document.createElement("table");
    var head = document.createElement("thead");
    var headRow = document.createElement("tr");
    COLUMNS.forEach(function (column) {
      var th = document.createElement("th");
      th.scope = "col";
      if (column.type === "number") th.className = "num";
      var isSorted = sort.key === column.key;
      th.setAttribute("aria-sort", isSorted ? sort.direction : "none");

      var button = document.createElement("button");
      button.type = "button";
      button.className = "sort-button";
      button.textContent = column.label;
      button.addEventListener("click", function () {
        if (sort.key === column.key) {
          sort.direction = sort.direction === "ascending" ? "descending" : "ascending";
        } else {
          sort.key = column.key;
          sort.direction = column.type === "text" ? "ascending" : "descending";
        }
        writeUrl();
        renderTable(lastRows);
      });

      var icon = document.createElement("span");
      icon.className = "sort-icon";
      icon.setAttribute("aria-hidden", "true");
      button.appendChild(icon);
      th.appendChild(button);
      headRow.appendChild(th);
    });
    head.appendChild(headRow);
    table.appendChild(head);

    var sorted = rows.slice().sort(compareRows);
    var body = document.createElement("tbody");
    sorted.forEach(function (r) {
      var tr = document.createElement("tr");
      var cells = [
        r.city,
        count(r.sales),
        r.medianPrice === null ? "–" : money(r.medianPrice),
        r.medianSqft === null ? "–" : sqft(r.medianSqft),
        r.medianDays === null ? "–" : days(r.medianDays)
      ];
      cells.forEach(function (text, i) {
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

  // ---- updating the section ----------------------------------------------

  // The sliders are left out: they always follow the number boxes.
  var URL_IDS = ["ex-campus", "ex-city", "ex-year", "ex-beds", "ex-min", "ex-max",
    "ex-sqft-min", "ex-sqft-max", "ex-garage", "ex-basement", "ex-fireplace"];

  // Saves every setting in the page address, so the view can be shared.
  function writeUrl() {
    var pairs = {};
    URL_IDS.forEach(function (id) {
      pairs[id] = { value: document.getElementById(id).value, def: "" };
    });
    pairs["ex-sort"] = { value: sort.key + "-" + sort.direction, def: "sales-descending" };
    window.Share.write(pairs);
  }

  // Bar chart of the cities in the results. The city chosen on the map or in the
  // City list is highlighted; with no city chosen, every bar is the accent colour.
  function drawExploreChart(rows) {
    var box = document.getElementById("ex-chart-box");
    if (exploreChart) { exploreChart.destroy(); exploreChart = null; }
    if (!rows.length) { box.style.display = "none"; return; }
    box.style.display = "";
    var sorted = rows.slice().sort(function (a, b) { return b.medianPrice - a.medianPrice; });
    var chosen = document.getElementById("ex-city").value;
    box.style.height = Math.max(260, sorted.length * (window.innerWidth < 640 ? 42 : 28) + 90) + "px";
    exploreChart = new Chart(document.getElementById("ex-chart"), {
      type: "bar",
      data: {
        labels: sorted.map(function (r) { return window.ChartText.wrap(r.city, 18); }),
        datasets: [{
          data: sorted.map(function (r) { return r.medianPrice; }),
          backgroundColor: sorted.map(function (r) {
            return !chosen || r.city === chosen ? COLORS.accent : COLORS.neutral;
          }),
          borderRadius: 3,
          maxBarThickness: 22
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: function () { return ""; },
              label: function (ctx) {
                var r = sorted[ctx.dataIndex];
                return r.city + ": median " + money(r.medianPrice) + " from " + count(r.sales) + " sales";
              }
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: "Median sale price (valid prices only)", color: COLORS.muted },
            ticks: { callback: function (v) { return money(v); } },
            grid: { color: COLORS.grid }
          },
          y: {
            title: { display: true, text: "City", color: COLORS.muted },
            grid: { display: false },
            ticks: { autoSkip: false, color: COLORS.ink }
          }
        }
      }
    });
  }

  function clearNumbers() {
    if (exploreChart) { exploreChart.destroy(); exploreChart = null; }
    document.getElementById("ex-chart-box").style.display = "none";
    ["ex-sales", "ex-price", "ex-days", "ex-miles"].forEach(function (id) { setText(id, "–"); });
    ["ex-sales-note", "ex-price-note", "ex-days-note", "ex-miles-note"].forEach(function (id) { setText(id, ""); });
    lastRows = [];
    renderTable([]);
  }

  function update() {
    writeUrl();
    var f = readFilters();
    if (f.lo > f.hi) {
      setText("ex-summary", "The price boxes leave no valid prices. Use a minimum no higher than the maximum.");
      clearNumbers();
      return;
    }
    if (f.sqftLo !== null && f.sqftHi !== null && f.sqftLo > f.sqftHi) {
      setText("ex-summary", "The living area range is empty. Use a minimum no higher than the maximum.");
      clearNumbers();
      return;
    }

    var rows = filterRows(f);
    if (rows.length === 0) {
      setText("ex-summary", "No sales match these filters. Try a wider price range or living area, or choose Any for the other filters.");
      clearNumbers();
      return;
    }

    var prices = rows.map(function (r) { return r.price; });
    var withDays = rows.filter(function (r) { return !isNaN(r.days); });
    var withMiles = rows.filter(function (r) { return !isNaN(r.miles); });
    var medianPrice = median(prices);
    var medianDays = withDays.length ? median(withDays.map(function (r) { return r.days; })) : null;
    var medianMiles = withMiles.length ? median(withMiles.map(function (r) { return r.miles; })) : null;

    setText("ex-sales", count(rows.length));
    setText("ex-sales-note", "sales with a valid price");
    setText("ex-price", money(medianPrice));
    setText("ex-price-note", "median sale price");
    setText("ex-days", medianDays === null ? "–" : days(medianDays));
    setText("ex-days-note", "median, from " + count(withDays.length) + " sales with both dates");
    setText("ex-miles", medianMiles === null ? "–" : miles(medianMiles));
    setText("ex-miles-note", "median, from " + count(withMiles.length) + " sales");

    var summary = count(rows.length) + " sales match these filters, with a median sale price of " +
      money(medianPrice) + ".";
    if (medianDays !== null) summary += " Median days on market is " + days(medianDays) + ".";
    setText("ex-summary", summary);

    lastRows = cityRows(rows);
    renderTable(lastRows);
    drawExploreChart(lastRows);
  }

  // ---- setup -------------------------------------------------------------

  var FILTER_IDS = ["ex-campus", "ex-city", "ex-year", "ex-beds", "ex-min", "ex-max",
    "ex-sqft-min", "ex-sqft-max", "ex-sqft-lo", "ex-sqft-hi",
    "ex-garage", "ex-basement", "ex-fireplace"];

  function setFiltersEnabled(enabled) {
    FILTER_IDS.forEach(function (id) { document.getElementById(id).disabled = !enabled; });
  }

  function start(data) {
    records = data.records;
    PRICE_MIN = window.SalesData.PRICE_MIN;
    PRICE_MAX = window.SalesData.PRICE_MAX;
    isValidPrice = window.SalesData.isValidPrice;

    fillSelect("ex-campus", data.campuses);
    fillSelect("ex-city", data.cities);
    fillSelect("ex-year", data.years);

    // Settings from a shared link, then the sliders follow the number boxes.
    URL_IDS.forEach(function (id) { window.Share.restore(id); });
    syncSliderFromNumber("lo");
    syncSliderFromNumber("hi");
    var sortParam = new URLSearchParams(window.location.search).get("ex-sort");
    if (sortParam) {
      var parts = sortParam.split("-");
      var validKey = COLUMNS.some(function (c) { return c.key === parts[0]; });
      if (validKey && (parts[1] === "ascending" || parts[1] === "descending")) {
        sort.key = parts[0];
        sort.direction = parts[1];
      }
    }

    ["ex-campus", "ex-city", "ex-year", "ex-beds", "ex-garage", "ex-basement", "ex-fireplace"]
      .forEach(function (id) { document.getElementById(id).addEventListener("change", update); });
    ["ex-min", "ex-max", "ex-sqft-min", "ex-sqft-max"]
      .forEach(function (id) {
        document.getElementById(id).addEventListener("input", function () {
          if (id === "ex-sqft-min") syncSliderFromNumber("lo");
          if (id === "ex-sqft-max") syncSliderFromNumber("hi");
          update();
        });
      });
    document.getElementById("ex-sqft-lo").addEventListener("input", function () {
      syncNumberFromSlider("lo");
      update();
    });
    document.getElementById("ex-sqft-hi").addEventListener("input", function () {
      syncNumberFromSlider("hi");
      update();
    });

    setFiltersEnabled(true);
    window.Theme.onChange(function () { drawExploreChart(lastRows); });
    update();
  }

  function fail(error) {
    setText("ex-summary", "The sales data could not be loaded (" + error.message + "). Reload the page to try again.");
  }

  setFiltersEnabled(false);
  window.SalesData.ready.then(start).catch(fail);
})();
