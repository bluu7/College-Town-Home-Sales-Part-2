/* Reads data/site_numbers.json, writes each answer from it, and draws the charts.
   Nothing on the page is typed in by hand: the numbers come from the file. */
(function () {
  "use strict";

  // Chart colours come from the light or dark theme (see js/theme.js).
  var COLORS = window.Theme.colors;
  var charts = {};

  // Replaces any chart already on this canvas, so a redraw never stacks two.
  function drawChart(canvasId, config) {
    if (charts[canvasId]) charts[canvasId].destroy();
    charts[canvasId] = new Chart(document.getElementById(canvasId), config);
    return charts[canvasId];
  }

  // ---- formatting ---------------------------------------------------------

  function money(n) {
    return "$" + Math.round(n).toLocaleString("en-US");
  }

  function count(n) {
    return Math.round(n).toLocaleString("en-US");
  }

  function percent(n) {
    return n.toFixed(1) + "%";
  }

  function signedPercent(n) {
    return (n > 0 ? "+" : "") + n.toFixed(1) + "%";
  }

  function days(n) {
    return count(n) + (Math.round(n) === 1 ? " day" : " days");
  }

  function ordinal(n) {
    var last = n % 10;
    var teen = n % 100 >= 11 && n % 100 <= 13;
    if (!teen && last === 1) return n + "st";
    if (!teen && last === 2) return n + "nd";
    if (!teen && last === 3) return n + "rd";
    return n + "th";
  }

  // "a", "a and b", "a, b, and c"
  function joinNames(items) {
    if (items.length === 0) return "";
    if (items.length === 1) return items[0];
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }

  function find(rows, key, value) {
    for (var i = 0; i < rows.length; i++) {
      if (rows[i][key] === value) return rows[i];
    }
    return null;
  }

  function includes(list, value) {
    return list.indexOf(value) !== -1;
  }

  function setText(selector, text) {
    document.querySelector(selector).textContent = text;
  }

  // ---- tables -------------------------------------------------------------

  function buildTable(container, headers, rows, numericColumns) {
    container.innerHTML = "";
    var table = document.createElement("table");
    var head = document.createElement("thead");
    var headRow = document.createElement("tr");
    headers.forEach(function (text, i) {
      var th = document.createElement("th");
      th.scope = "col";
      th.textContent = text;
      if (includes(numericColumns, i)) th.className = "num";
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
        if (includes(numericColumns, i)) td.className = "num";
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    container.appendChild(table);
  }

  // ---- answers ------------------------------------------------------------

  function answerQ1(q) {
    var top = q.highest_median_cities;
    var topRow = find(q.rows, "city", top[0]);
    var next = q.rows.filter(function (r) { return !includes(top, r.city); })[0];
    var text = top.length === 1
      ? top[0] + " has the highest median sale price: " + money(topRow.median_price) +
        ", across " + count(topRow.sales) + " sales with a valid price."
      : joinNames(top) + " tie for the highest median sale price, at " + money(topRow.median_price) + ".";
    text += " The next highest is " + next.city + ", at " + money(next.median_price) +
      " (" + count(next.sales) + " sales). Every city's median is in the chart.";
    return text;
  }

  function answerQ2(q) {
    var d = q.top_city_drivers;
    var row = find(q.rows, "city", d.city);
    return d.city + " has the largest gap: its mean sale price is " + money(row.mean_price) +
      ", against a median of " + money(row.median_price) + ", which is " + percent(row.gap_pct) +
      " above the median. The gap comes from a few very large sales: the " + count(d.sales_at_or_above_1m) +
      " sales of $1,000,000 or more are " + percent(d.share_of_sales_at_or_above_1m_pct) +
      " of its sales but " + percent(d.share_of_dollars_from_sales_at_or_above_1m_pct) +
      " of its total dollars, and without its largest sale of " + money(d.largest_sale) +
      ", the mean would be " + money(d.mean_without_largest_sale) + ".";
  }

  function answerQ3(q) {
    var changed = q.rows.filter(function (r) { return r.rank_change !== 0; });
    var words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
    var lead = changed.length === 1
      ? "One city changes rank. "
      : (words[changed.length] || String(changed.length)) + " cities change rank. ";
    var parts = changed.map(function (r) {
      var dir = r.rank_change > 0 ? "up" : "down";
      var moved = Math.abs(r.rank_change);
      return r.city + " goes from " + ordinal(r.rank_all_rows) + " to " + ordinal(r.rank_valid_price) +
        " (" + dir + " " + moved + (moved === 1 ? " position" : " positions") + ")";
    });
    return lead + "Ranks are by mean sale price, 1 being the highest. " +
      joinNames(parts) + ". The other cities keep their rank.";
  }

  function answerQ4(q) {
    var up = find(q.rows, "campus", q.largest_increase);
    var downs = q.decreases.map(function (name) {
      var r = find(q.rows, "campus", name);
      return name + " (" + signedPercent(r.pct_change) + ")";
    });
    var text = q.largest_increase + " had the largest increase: its median sale price rose from " +
      money(up.median_2024) + " in 2024 to " + money(up.median_2025) + " in 2025, " +
      signedPercent(up.pct_change) + ".";
    if (downs.length) {
      text += " Medians fell in " + joinNames(downs) + ".";
    }
    return text;
  }

  function answerQ5(q) {
    var slow = find(q.rows, "campus", q.slowest_campuses[0]);
    var fast = find(q.rows, "campus", q.fastest_campuses[0]);
    var slowText = q.slowest_campuses.length === 1
      ? "The slowest is " + q.slowest_campuses[0] + ", with a median of " + daysOne(slow.median_days) +
        " (" + count(slow.sales) + " sales)."
      : "The slowest are " + joinNames(q.slowest_campuses) + ", with a median of " + daysOne(slow.median_days) + ".";
    var fastText = q.fastest_campuses.length === 1
      ? "The fastest is " + q.fastest_campuses[0] + ", with a median of " + daysOne(fast.median_days) +
        " (" + count(fast.sales) + " sales)."
      : "The fastest are " + joinNames(q.fastest_campuses) + ", tied at a median of " +
        daysOne(fast.median_days) + ".";
    return slowText + " " + fastText;
  }

  function answerQ6(q) {
    var high = find(q.rows, "campus", q.highest_tax_burden[0]);
    var low = find(q.rows, "campus", q.lowest_tax_burden[0]);
    return "Tax is highest as a share of sale price in " + joinNames(q.highest_tax_burden) +
      " (" + percent(high.tax_share_pct) + ", " + count(high.sales_used) + " sales used). It is lowest in " +
      joinNames(q.lowest_tax_burden) + " (" + percent(low.tax_share_pct) + ", " +
      count(low.sales_used) + " sales used).";
  }

  // ---- charts -------------------------------------------------------------

  function setHeight(canvasId, rowCount) {
    var box = document.getElementById(canvasId).parentNode;
    // Phones get more room per row, so two-line labels do not touch.
    var perRow = window.innerWidth < 640 ? 42 : 28;
    box.style.height = Math.max(260, rowCount * perRow + 90) + "px";
  }

  function horizontalBars(canvasId, labels, values, colors, tooltipText, axisTitle, axisFormat, categoryTitle) {
    return drawChart(canvasId, {
      type: "bar",
      data: {
        labels: labels.map(function (text) { return window.ChartText.wrap(text, 18); }),
        datasets: [{
          data: values,
          backgroundColor: colors,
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
              // The label already names the place, so the tooltip has no title line.
              title: function () { return ""; },
              label: function (ctx) { return tooltipText(ctx.dataIndex); }
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: axisTitle, color: COLORS.muted },
            ticks: { callback: function (v) { return axisFormat(v); } },
            grid: { color: COLORS.grid }
          },
          y: {
            title: { display: !!categoryTitle, text: categoryTitle || "", color: COLORS.muted },
            grid: { display: false },
            ticks: { autoSkip: false, color: COLORS.ink }
          }
        }
      }
    });
  }

  function drawQ1(q) {
    var rows = q.rows;
    setHeight("q1-chart", rows.length);
    horizontalBars(
      "q1-chart",
      rows.map(function (r) { return r.city; }),
      rows.map(function (r) { return r.median_price; }),
      rows.map(function (r) { return includes(q.highest_median_cities, r.city) ? COLORS.accent : COLORS.neutral; }),
      function (i) {
        var r = rows[i];
        return r.city + ": median " + money(r.median_price) + " from " + count(r.sales) + " sales";
      },
      "Median sale price (valid prices only)",
      money,
      "City"
    );
  }

  function drawQ2(q) {
    var rows = q.rows;
    var topIndex = 0;
    rows.forEach(function (r, i) { if (r.city === q.top_city_drivers.city) topIndex = i; });
    var lo = Math.min.apply(null, rows.map(function (r) { return Math.min(r.median_price, r.mean_price); }));
    var hi = Math.max.apply(null, rows.map(function (r) { return Math.max(r.median_price, r.mean_price); }));
    document.getElementById("q2-chart").parentNode.style.height = "460px";

    var labelTop = {
      id: "labelTop",
      afterDatasetsDraw: function (chart) {
        var point = chart.getDatasetMeta(0).data[topIndex];
        if (!point) return;
        var ctx = chart.ctx;
        ctx.save();
        ctx.fillStyle = COLORS.ink;
        ctx.font = "600 13px " + Chart.defaults.font.family;
        ctx.textAlign = "left";
        ctx.fillText(rows[topIndex].city, point.x + 9, point.y + 4);
        ctx.restore();
      }
    };

    drawChart("q2-chart", {
      type: "scatter",
      data: {
        datasets: [
          {
            label: "Cities",
            data: rows.map(function (r) { return { x: r.median_price, y: r.mean_price }; }),
            backgroundColor: rows.map(function (r, i) { return i === topIndex ? COLORS.accent : COLORS.neutral; }),
            pointRadius: rows.map(function (r, i) { return i === topIndex ? 7 : 5; }),
            pointHoverRadius: 8
          },
          {
            label: "Mean equals median",
            data: [{ x: lo, y: lo }, { x: hi, y: hi }],
            showLine: true,
            borderColor: COLORS.muted,
            borderDash: [5, 5],
            borderWidth: 1,
            pointRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                if (ctx.datasetIndex !== 0) return "Mean equals median";
                var r = rows[ctx.dataIndex];
                return r.city + ": mean " + money(r.mean_price) + ", median " + money(r.median_price) +
                  ", gap " + percent(r.gap_pct);
              }
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: "Median sale price (all rows)", color: COLORS.muted },
            ticks: { callback: function (v) { return money(v); } },
            grid: { color: COLORS.grid }
          },
          y: {
            title: { display: true, text: "Mean sale price (all rows)", color: COLORS.muted },
            ticks: { callback: function (v) { return money(v); } },
            grid: { color: COLORS.grid }
          }
        }
      },
      plugins: [labelTop]
    });

    buildTable(
      document.getElementById("q2-table"),
      ["City", "Mean sale price", "Median sale price", "Gap above median", "Sales"],
      rows.map(function (r) {
        return [r.city, money(r.mean_price), money(r.median_price), percent(r.gap_pct), count(r.sales)];
      }),
      [1, 2, 3, 4]
    );
  }

  function drawQ3(q) {
    var rows = q.rows;
    var names = ["All rows", "Valid price only"];
    var datasets = rows.map(function (r) {
      var changed = r.rank_change !== 0;
      var color = changed ? COLORS.accent : COLORS.neutral;
      return {
        label: r.city,
        data: [r.rank_all_rows, r.rank_valid_price],
        borderColor: color,
        backgroundColor: color,
        borderWidth: changed ? 2.5 : 1.25,
        pointRadius: changed ? 4 : 2.5,
        pointHoverRadius: 6,
        highlight: changed
      };
    });

    var endLabels = {
      id: "endLabels",
      afterDatasetsDraw: function (chart) {
        // On a phone there is no room beside the lines; the table lists the cities.
        if (window.innerWidth < 640) return;
        var ctx = chart.ctx;
        ctx.save();
        ctx.font = "600 12px " + Chart.defaults.font.family;
        chart.data.datasets.forEach(function (ds, i) {
          if (!ds.highlight) return;
          var meta = chart.getDatasetMeta(i);
          var left = meta.data[0];
          var right = meta.data[1];
          ctx.fillStyle = COLORS.ink;
          ctx.textAlign = "right";
          ctx.fillText(ds.label, left.x - 10, left.y + 4);
          ctx.textAlign = "left";
          ctx.fillText(ds.label, right.x + 10, right.y + 4);
        });
        ctx.restore();
      }
    };

    setHeight("q3-chart", rows.length);
    document.getElementById("q3-chart").parentNode.style.height = "520px";
    drawChart("q3-chart", {
      type: "line",
      data: { labels: names, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { left: 8, right: 8 } },
        interaction: { mode: "nearest", intersect: true },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: function (items) { return items[0].dataset.label; },
              label: function (ctx) { return "Rank " + ctx.parsed.y + " (" + names[ctx.dataIndex] + ")"; }
            }
          }
        },
        scales: {
          y: {
            reverse: true,
            min: 1,
            max: rows.length,
            ticks: { stepSize: 1 },
            title: { display: true, text: "Rank by mean sale price (1 = highest)", color: COLORS.muted },
            grid: { color: COLORS.grid }
          },
          x: {
            // Inset the two points, so the city names have room between
            // the rank axis and the lines.
            offset: true,
            title: { display: true, text: "Rows counted", color: COLORS.muted },
            grid: { display: false },
            ticks: { color: COLORS.ink, font: { weight: "600" } }
          }
        }
      },
      plugins: [endLabels]
    });

    buildTable(
      document.getElementById("q3-table"),
      ["City", "Rank, all rows", "Mean, all rows", "Rank, valid price", "Mean, valid price", "Change"],
      rows.map(function (r) {
        var change = r.rank_change === 0 ? "No change" :
          (r.rank_change > 0 ? "Up " : "Down ") + Math.abs(r.rank_change);
        return [
          r.city,
          String(r.rank_all_rows),
          money(r.mean_all_rows),
          String(r.rank_valid_price),
          money(r.mean_valid_price),
          change
        ];
      }),
      [1, 2, 3, 4]
    );
  }

  function drawQ4(q) {
    var rows = q.rows;
    setHeight("q4-chart", rows.length);
    horizontalBars(
      "q4-chart",
      rows.map(function (r) { return r.campus; }),
      rows.map(function (r) { return r.pct_change; }),
      rows.map(function (r) { return r.pct_change < 0 ? COLORS.warm : COLORS.accent; }),
      function (i) {
        var r = rows[i];
        return r.campus + ": " + signedPercent(r.pct_change) + " (2024 " + money(r.median_2024) +
          ", 2025 " + money(r.median_2025) + ")";
      },
      "Change in median sale price, 2024 to 2025",
      function (v) { return signedPercent(v); },
      "Campus area"
    );
  }

  function drawQ5(q) {
    var rows = q.rows;
    var highlighted = q.slowest_campuses.concat(q.fastest_campuses);
    setHeight("q5-chart", rows.length);
    horizontalBars(
      "q5-chart",
      rows.map(function (r) { return r.campus; }),
      rows.map(function (r) { return r.median_days; }),
      rows.map(function (r) { return includes(highlighted, r.campus) ? COLORS.accent : COLORS.neutral; }),
      function (i) {
        var r = rows[i];
        return r.campus + ": median " + daysOne(r.median_days) + " from " + count(r.sales) + " sales";
      },
      "Median days from listing to contract",
      function (v) { return count(v); },
      "Campus area"
    );
  }

  function drawQ6(q) {
    var rows = q.rows;
    var highlighted = q.highest_tax_burden.concat(q.lowest_tax_burden);
    setHeight("q6-chart", rows.length);
    horizontalBars(
      "q6-chart",
      rows.map(function (r) { return r.campus; }),
      rows.map(function (r) { return r.tax_share_pct; }),
      rows.map(function (r) { return includes(highlighted, r.campus) ? COLORS.accent : COLORS.neutral; }),
      function (i) {
        var r = rows[i];
        return r.campus + ": " + percent(r.tax_share_pct) + " of sale price (" + count(r.sales_used) + " sales used)";
      },
      "Annual property tax as a percent of total sale price",
      function (v) { return v.toFixed(1) + "%"; },
      "Campus area"
    );
  }

  // ---- P1: days on market needs both dates ---------------------------------

  function daysOne(n) {
    return n.toFixed(1) + (n.toFixed(1) === "1.0" ? " day" : " days");
  }

  function answerP1Overview(p) {
    var share = percent(100 * p.no_list_date_sales / p.total_rows);
    return "Of " + count(p.total_rows) + " sales, " + count(p.no_list_date_sales) + " (" + share +
      ") have no list date, so they have no days on market. The other " + count(p.both_dates_sales) +
      " have both dates, and their median is " + daysOne(p.median_days) + ". " +
      count(p.over_one_year_sales) + " of them took more than a year to go under contract.";
  }

  function answerP1Effect(p) {
    var worst = p.rows[0];
    var least = p.rows[p.rows.length - 1];
    return worst.city + ": " + count(worst.no_list_date_sales) + " of its " + count(worst.sales) +
      " sales (" + percent(worst.no_list_date_share_pct) + ") have no list date. Its median from the listed homes is " +
      daysOne(worst.median_days_listed) + ". If the blanks were counted as zero, the median would drop to " +
      daysOne(worst.median_days_if_blank_as_zero) + ", which would wrongly suggest homes there sell almost at once. " +
      "The share is not even across cities: it runs from " + percent(least.no_list_date_share_pct) + " in " +
      least.city + " to " + percent(worst.no_list_date_share_pct) + " in " + worst.city +
      ", so the blanks are not spread evenly through the data.";
  }

  // "A, B and C" for a list of names.
  function listNames(names) {
    if (names.length === 1) return names[0];
    return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
  }

  function answerP1Campus(c) {
    var same = listNames(c.fastest_if_zero) === listNames(c.fastest_listed);
    var fastestText = c.fastest_listed.length === 1
      ? c.fastest_listed[0] + ", at " + daysOne(c.fastest_listed_days)
      : "a tie between " + listNames(c.fastest_listed) + ", all at " + daysOne(c.fastest_listed_days);
    var slowestSame = listNames(c.slowest_if_zero) === listNames(c.slowest_listed);
    var slowestText = slowestSame
      ? "The slowest stays " + listNames(c.slowest_listed) + ", though its median would fall from " +
        daysOne(c.slowest_listed_days) + " to " + daysOne(c.slowest_if_zero_days) + "."
      : "The slowest would change to " + listNames(c.slowest_if_zero) + ".";
    // Lowercase a leading "The" so the name reads correctly mid-sentence.
    var fastestName = listNames(c.fastest_if_zero).replace(/^The /, "the ");
    return "Counting blanks as zero would change the Q5 answer for the fastest campus area. It would be " +
      fastestName + ", at " + daysOne(c.fastest_if_zero_days) + ", instead of " +
      fastestText + ". " + slowestText + (same ? "" : "");
  }

  function drawP1(p) {
    var rows = p.rows;
    setHeight("p1-chart", rows.length);
    horizontalBars(
      "p1-chart",
      rows.map(function (r) { return r.city; }),
      rows.map(function (r) { return r.no_list_date_share_pct; }),
      rows.map(function (r, i) { return i < 5 ? COLORS.accent : COLORS.neutral; }),
      function (i) {
        var r = rows[i];
        return r.city + ": " + percent(r.no_list_date_share_pct) + " of sales with no list date (" +
          count(r.no_list_date_sales) + " of " + count(r.sales) + ")";
      },
      "Share of the city's sales with no list date",
      function (v) { return v.toFixed(0) + "%"; },
      "City"
    );

    var picked = rows.slice(0, 5).concat(rows.slice(-3));
    buildTable(
      document.getElementById("p1-table"),
      ["City", "Sales", "No list date", "Median days (listed homes)", "Median if blanks were zero"],
      picked.map(function (r) {
        return [r.city, count(r.sales), percent(r.no_list_date_share_pct), daysOne(r.median_days_listed),
          daysOne(r.median_days_if_blank_as_zero)];
      }),
      [1, 2, 3, 4]
    );
  }

  // ---- start --------------------------------------------------------------

  // The last loaded data, so the charts can be drawn again when the theme changes.
  var lastData = null;

  function render(d) {
    lastData = d;
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.color = COLORS.muted;

    var rules = { Q1: d.Q1, Q2: d.Q2, Q3: d.Q3, Q4: d.Q4, Q5: d.Q5, Q6: d.Q6 };
    Object.keys(rules).forEach(function (key) {
      setText('[data-rule="' + key + '"]', "Rule: " + rules[key].rule + ".");
    });

    setText('[data-answer="Q1"]', answerQ1(d.Q1));
    setText('[data-answer="Q2"]', answerQ2(d.Q2));
    setText('[data-answer="Q3"]', answerQ3(d.Q3));
    setText('[data-answer="Q4"]', answerQ4(d.Q4));
    setText('[data-answer="Q5"]', answerQ5(d.Q5));
    setText('[data-answer="Q6"]', answerQ6(d.Q6));

    drawQ1(d.Q1);
    drawQ2(d.Q2);
    drawQ3(d.Q3);
    drawQ4(d.Q4);
    drawQ5(d.Q5);
    drawQ6(d.Q6);

    setText('[data-rule="P1"]', "Rule: " + d.P1.rule + ".");
    setText('[data-p1="overview"]', answerP1Overview(d.P1));
    setText('[data-p1="effect"]', answerP1Effect(d.P1));
    setText('[data-p1="campus"]', answerP1Campus(d.P1_campus));
    drawP1(d.P1);

    // Counts in the Data and methods section come from the same file.
    document.querySelectorAll("[data-count]").forEach(function (el) {
      el.textContent = count(d.methods[el.getAttribute("data-count")]);
    });

    document.getElementById("status").hidden = true;
  }

  function fail(error) {
    var status = document.getElementById("status");
    status.classList.add("error");
    status.textContent = "The numbers could not be loaded from data/site_numbers.json (" +
      error.message + "). Reload the page to try again.";
  }

  window.Theme.onChange(function () {
    if (lastData) render(lastData);
  });

  fetch("data/site_numbers.json")
    .then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(render)
    .catch(fail);
})();
