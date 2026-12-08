/* Q7 to Q10. These answers depend on settings a visitor chooses, so they are
   computed here, in the browser, from the sales rows loaded by js/data.js.
   Every control change recomputes the answer, the chart and the table. */
(function () {
  "use strict";

  // Chart colours come from the light or dark theme (see js/theme.js).
  var COLORS = window.Theme.colors;

  var DAY_MS = 86400000;
  var MONTHS = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];

  var charts = {};
  var records = [];
  var cities = [];
  var campuses = [];
  var PRICE_MIN;
  var PRICE_MAX;
  var isValidPrice;

  // ---- formatting and statistics -----------------------------------------

  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function count(n) { return Math.round(n).toLocaleString("en-US"); }
  function oneDecimal(n) { return n.toFixed(1); }
  function days(n) { return oneDecimal(n) + (Math.round(n) === 1 ? " day" : " days"); }
  function miles(n) { return oneDecimal(n) + " miles"; }

  function median(values) {
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function joinNames(items) {
    if (items.length === 0) return "";
    if (items.length === 1) return items[0];
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }

  function includes(list, value) { return list.indexOf(value) !== -1; }

  function setText(selector, text) {
    var el = document.querySelector(selector);
    if (el) el.textContent = text;
  }

  function missingNote(n) {
    if (n === 0) return "";
    return " " + (n === 1 ? "One city has" : count(n) + " cities have") +
      " no matching sales and " + (n === 1 ? "is" : "are") + " left out of the chart.";
  }

  // ---- charts and tables -------------------------------------------------

  function setHeight(canvasId, rowCount) {
    var box = document.getElementById(canvasId).parentNode;
    box.style.height = Math.max(240, rowCount * 28 + 90) + "px";
  }

  function drawChart(canvasId, config) {
    if (charts[canvasId]) charts[canvasId].destroy();
    charts[canvasId] = new Chart(document.getElementById(canvasId), config);
  }

  function barConfig(labels, values, colors, tooltip, axisTitle, axisFormat, horizontal, xTitle) {
    if (horizontal) {
      labels = labels.map(function (text) { return window.ChartText.wrap(text, 18); });
    }
    return {
      type: "bar",
      data: {
        labels: labels,
        datasets: [{ data: values, backgroundColor: colors, borderRadius: 3, maxBarThickness: 26 }]
      },
      options: {
        indexAxis: horizontal ? "y" : "x",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { title: function () { return ""; }, label: function (ctx) { return tooltip(ctx.dataIndex); } } }
        },
        scales: {
          x: {
            title: { display: true, text: horizontal ? axisTitle : (xTitle || ""), color: COLORS.muted },
            ticks: { autoSkip: false, color: COLORS.ink, callback: function (v) {
              return horizontal ? axisFormat(v) : this.getLabelForValue(v);
            } },
            grid: { color: horizontal ? COLORS.grid : "transparent", display: horizontal }
          },
          y: {
            title: { display: true, text: horizontal ? "City" : axisTitle, color: COLORS.muted },
            ticks: { autoSkip: false, color: COLORS.ink, callback: function (v) {
              return horizontal ? this.getLabelForValue(v) : axisFormat(v);
            } },
            grid: { color: horizontal ? "transparent" : COLORS.grid, display: !horizontal }
          }
        }
      }
    };
  }

  function buildTable(containerId, headers, rows) {
    var container = document.getElementById(containerId);
    container.innerHTML = "";
    if (!headers.length) return;
    var table = document.createElement("table");
    var head = document.createElement("thead");
    var headRow = document.createElement("tr");
    headers.forEach(function (text, i) {
      var th = document.createElement("th");
      th.scope = "col";
      th.textContent = text;
      if (i > 0) th.className = "num";
      headRow.appendChild(th);
    });
    head.appendChild(headRow);
    table.appendChild(head);
    var body = document.createElement("tbody");
    rows.forEach(function (cells) {
      var tr = document.createElement("tr");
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

  function clearChart(canvasId) {
    if (charts[canvasId]) { charts[canvasId].destroy(); delete charts[canvasId]; }
    document.getElementById(canvasId).parentNode.style.display = "none";
  }

  function showChart(canvasId) {
    document.getElementById(canvasId).parentNode.style.display = "";
  }

  function plural(n, word) { return count(n) + " " + word + (n === 1 ? "" : "s"); }

  // ---- Q7: lowest median price for a bedroom count ------------------------

  function answerQ7() {
    var input = document.getElementById("q7-beds");
    var beds = Number(input.value);
    if (input.value === "" || !isFinite(beds) || beds < 0 || Math.floor(beds) !== beds) {
      setText('[data-answer="Q7"]', "Enter a whole number of bedrooms, such as 3.");
      clearChart("q7-chart");
      buildTable("q7-table", [], []);
      return;
    }
    var matching = records.filter(function (r) { return isValidPrice(r) && r.beds === beds; });
    var rows = cities.map(function (city) {
      var prices = matching.filter(function (r) { return r.city === city; }).map(function (r) { return r.price; });
      return { city: city, median: prices.length ? median(prices) : null, sales: prices.length };
    });
    var withSales = rows.filter(function (r) { return r.sales > 0; });
    if (withSales.length === 0) {
      setText('[data-answer="Q7"]', "No sales in the data match " + beds + " bedrooms with a valid price.");
      clearChart("q7-chart");
      buildTable("q7-table", [], []);
      return;
    }
    var lowest = Math.min.apply(null, withSales.map(function (r) { return r.median; }));
    var winners = withSales.filter(function (r) { return r.median === lowest; });
    var text = winners.length === 1
      ? winners[0].city + " has the lowest median sale price for " + beds + (beds === 1 ? " bedroom" : " bedrooms") +
        ": " + money(lowest) + ", from " + count(winners[0].sales) + " sales."
      : joinNames(winners.map(function (r) { return r.city + " (" + count(r.sales) + " sales)"; })) +
        " tie for the lowest median sale price for " + beds + (beds === 1 ? " bedroom" : " bedrooms") +
        ", at " + money(lowest) + ".";
    text += missingNote(rows.length - withSales.length);
    setText('[data-answer="Q7"]', text);

    var sorted = withSales.slice().sort(function (a, b) { return a.median - b.median; });
    showChart("q7-chart");
    setHeight("q7-chart", sorted.length);
    drawChart("q7-chart", barConfig(
      sorted.map(function (r) { return r.city; }),
      sorted.map(function (r) { return r.median; }),
      sorted.map(function (r) { return r.median === lowest ? COLORS.accent : COLORS.neutral; }),
      function (i) {
        var r = sorted[i];
        return r.city + ": median " + money(r.median) + " from " + count(r.sales) + " sales";
      },
      "Median sale price (valid prices only)",
      money,
      true
    ));
    buildTable("q7-table", ["City", "Median sale price", "Sales"],
      rows.map(function (r) {
        return [r.city, r.sales ? money(r.median) : "No sales", count(r.sales)];
      }));
  }

  // ---- Q8: shortest median days on market for a price range ---------------

  function answerQ8() {
    var minInput = document.getElementById("q8-min");
    var maxInput = document.getElementById("q8-max");
    if (minInput.value === "" || maxInput.value === "") {
      setText('[data-answer="Q8"]', "Enter a minimum and a maximum price.");
      clearChart("q8-chart");
      buildTable("q8-table", [], []);
      return;
    }
    var lo = Math.max(Number(minInput.value), PRICE_MIN);
    var hi = Math.min(Number(maxInput.value), PRICE_MAX);
    if (lo > hi) {
      setText('[data-answer="Q8"]', "The range has no valid prices. Use a minimum no higher than the maximum, and a maximum of at least $10,000.");
      clearChart("q8-chart");
      buildTable("q8-table", [], []);
      return;
    }
    var matching = records.filter(function (r) {
      return r.price >= lo && r.price <= hi && !isNaN(r.days);
    });
    var rows = cities.map(function (city) {
      var values = matching.filter(function (r) { return r.city === city; }).map(function (r) { return r.days; });
      return { city: city, median: values.length ? median(values) : null, sales: values.length };
    });
    var withSales = rows.filter(function (r) { return r.sales > 0; });
    if (withSales.length === 0) {
      setText('[data-answer="Q8"]', "No sales between " + money(lo) + " and " + money(hi) + " have both a list date and a contract date.");
      clearChart("q8-chart");
      buildTable("q8-table", [], []);
      return;
    }
    var shortest = Math.min.apply(null, withSales.map(function (r) { return r.median; }));
    var winners = withSales.filter(function (r) { return r.median === shortest; });
    var range = "for sales from " + money(lo) + " to " + money(hi);
    var text = winners.length === 1
      ? winners[0].city + " has the shortest median days on market " + range + ": " +
        days(shortest) + ", from " + count(winners[0].sales) + " sales."
      : joinNames(winners.map(function (r) { return r.city + " (" + count(r.sales) + " sales)"; })) +
        " tie for the shortest median days on market " + range + ", at " + days(shortest) + ".";
    text += missingNote(rows.length - withSales.length);
    setText('[data-answer="Q8"]', text);

    var sorted = withSales.slice().sort(function (a, b) { return a.median - b.median; });
    showChart("q8-chart");
    setHeight("q8-chart", sorted.length);
    drawChart("q8-chart", barConfig(
      sorted.map(function (r) { return r.city; }),
      sorted.map(function (r) { return r.median; }),
      sorted.map(function (r) { return r.median === shortest ? COLORS.accent : COLORS.neutral; }),
      function (i) {
        var r = sorted[i];
        return r.city + ": median " + days(r.median) + " from " + count(r.sales) + " sales";
      },
      "Median days from listing to contract",
      function (v) { return count(v); },
      true
    ));
    buildTable("q8-table", ["City", "Median days on market", "Sales used"],
      rows.map(function (r) {
        return [r.city, r.sales ? days(r.median) : "No sales", count(r.sales)];
      }));
  }

  // ---- Q9: sales per month for a city and year (all rows) -----------------

  function answerQ9() {
    var city = document.getElementById("q9-city").value;
    var year = Number(document.getElementById("q9-year").value);
    var matching = records.filter(function (r) {
      return r.city === city && r.saleYear === year;
    });
    var counts = MONTHS.map(function () { return 0; });
    matching.forEach(function (r) { counts[r.saleMonth] += 1; });
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    if (total === 0) {
      setText('[data-answer="Q9"]', "No sales in " + city + " in " + year + ".");
      clearChart("q9-chart");
      buildTable("q9-table", [], []);
      return;
    }
    var top = Math.max.apply(null, counts);
    var topMonths = MONTHS.filter(function (m, i) { return counts[i] === top; });
    var text = city + " recorded " + count(total) + " sales in " + year + ". " +
      (topMonths.length === 1 ? topMonths[0] + " had the most, with " + count(top) + " sales."
        : joinNames(topMonths) + " tie for the most, with " + count(top) + " sales each.");
    setText('[data-answer="Q9"]', text);

    showChart("q9-chart");
    document.getElementById("q9-chart").parentNode.style.height = "320px";
    drawChart("q9-chart", barConfig(
      MONTHS.map(function (m) { return m.slice(0, 3); }),
      counts,
      counts.map(function (c) { return c === top ? COLORS.accent : COLORS.neutral; }),
      function (i) { return MONTHS[i] + ": " + count(counts[i]) + " sales"; },
      "Sales recorded",
      function (v) { return count(v); },
      false,
      "Month of sale"
    ));
    buildTable("q9-table", ["Month", "Sales"],
      MONTHS.map(function (m, i) { return [m, count(counts[i])]; }));
  }

  // ---- Q10: median distance to campus for a campus, budget and bedrooms ---

  function answerQ10() {
    var campus = document.getElementById("q10-campus").value;
    var budgetInput = document.getElementById("q10-budget");
    var bedsInput = document.getElementById("q10-beds");
    var budget = Math.min(Number(budgetInput.value), PRICE_MAX);
    var minBeds = Number(bedsInput.value);
    if (budgetInput.value === "" || !isFinite(budget) || budget < PRICE_MIN) {
      setText('[data-answer="Q10"]', "Enter a maximum budget of at least $10,000.");
      clearChart("q10-chart");
      return;
    }
    if (bedsInput.value === "" || !isFinite(minBeds) || minBeds < 0) {
      setText('[data-answer="Q10"]', "Enter a minimum number of bedrooms, such as 3.");
      clearChart("q10-chart");
      return;
    }
    var matching = records.filter(function (r) {
      return r.campus === campus && isValidPrice(r) && r.price <= budget &&
        r.beds >= minBeds && !isNaN(r.miles);
    });
    if (matching.length === 0) {
      setText('[data-answer="Q10"]', "No sales in " + campus + " at or below " + money(budget) +
        " with at least " + minBeds + " bedrooms.");
      clearChart("q10-chart");
      return;
    }
    var distances = matching.map(function (r) { return r.miles; });
    setText('[data-answer="Q10"]', count(matching.length) + " sales in " + campus + " are at or below " +
      money(budget) + " and have at least " + count(minBeds) + (minBeds === 1 ? " bedroom" : " bedrooms") +
      ". Their median distance to campus is " + miles(median(distances)) + ".");

    var bins = [];
    for (var b = 0; b < 16; b++) bins.push(0);
    distances.forEach(function (d) { bins[Math.min(Math.floor(d), 15)] += 1; });
    var labels = bins.map(function (_, i) { return i + "–" + (i + 1); });
    var medianBin = Math.min(Math.floor(median(distances)), 15);
    showChart("q10-chart");
    document.getElementById("q10-chart").parentNode.style.height = "320px";
    drawChart("q10-chart", barConfig(
      labels,
      bins,
      bins.map(function (_, i) { return i === medianBin ? COLORS.accent : COLORS.neutral; }),
      function (i) { return labels[i] + " miles: " + count(bins[i]) + " sales"; },
      "Sales",
      function (v) { return count(v); },
      false,
      "Miles to campus (straight line, one-mile bands)"
    ));
  }

  // ---- setup --------------------------------------------------------------

  function fillSelect(id, values, selected) {
    var select = document.getElementById(id);
    select.innerHTML = "";
    values.forEach(function (v) {
      var option = document.createElement("option");
      option.value = v;
      option.textContent = v;
      if (String(v) === String(selected)) option.selected = true;
      select.appendChild(option);
    });
  }

  function setControlsEnabled(enabled) {
    document.querySelectorAll("#q7 .controls input, #q8 .controls input, #q9 .controls select, #q10 .controls select, #q10 .controls input")
      .forEach(function (el) { el.disabled = !enabled; });
  }

  // Saves these controls in the page address, so the view can be shared.
  // Defaults are set when the controls are first filled (see start).
  var DEFAULTS = {};

  var CONTROL_IDS = ["q7-beds", "q8-min", "q8-max", "q9-city", "q9-year",
    "q10-campus", "q10-budget", "q10-beds"];

  function persist() {
    var pairs = {};
    CONTROL_IDS.forEach(function (id) {
      pairs[id] = { value: document.getElementById(id).value, def: DEFAULTS[id] };
    });
    window.Share.write(pairs);
  }

  function on(id, type, handler) {
    document.getElementById(id).addEventListener(type, function () {
      handler();
      persist();
    });
  }

  function wire() {
    on("q7-beds", "input", answerQ7);
    on("q8-min", "input", answerQ8);
    on("q8-max", "input", answerQ8);
    on("q9-city", "change", answerQ9);
    on("q9-year", "change", answerQ9);
    on("q10-campus", "change", answerQ10);
    on("q10-budget", "input", answerQ10);
    on("q10-beds", "input", answerQ10);
  }

  function start(data) {
    records = data.records;
    cities = data.cities;
    campuses = data.campuses;
    PRICE_MIN = window.SalesData.PRICE_MIN;
    PRICE_MAX = window.SalesData.PRICE_MAX;
    isValidPrice = window.SalesData.isValidPrice;

    fillSelect("q9-city", cities, "Gainesville, FL");
    fillSelect("q9-year", data.years, 2025);
    fillSelect("q10-campus", campuses, campuses[0]);

    DEFAULTS = {
      "q7-beds": "3",
      "q8-min": "300000",
      "q8-max": "500000",
      "q9-city": "Gainesville, FL",
      "q9-year": "2025",
      "q10-campus": campuses[0],
      "q10-budget": "400000",
      "q10-beds": "3"
    };
    CONTROL_IDS.forEach(function (id) { window.Share.restore(id); });

    setControlsEnabled(true);
    wire();
    answerQ7();
    answerQ8();
    answerQ9();
    answerQ10();
  }

  function fail(error) {
    ["Q7", "Q8", "Q9", "Q10"].forEach(function (key) {
      setText('[data-answer="' + key + '"]',
        "The sales data could not be loaded (" + error.message + "). Reload the page to try again.");
    });
  }

  setControlsEnabled(false);
  ["Q7", "Q8", "Q9", "Q10"].forEach(function (key) {
    setText('[data-answer="' + key + '"]', "Loading the sales data…");
  });
  var ready = false;
  window.Theme.onChange(function () {
    if (!ready) return;
    answerQ7();
    answerQ8();
    answerQ9();
    answerQ10();
  });

  window.SalesData.ready.then(function (data) {
    start(data);
    ready = true;
  }).catch(fail);
})();
