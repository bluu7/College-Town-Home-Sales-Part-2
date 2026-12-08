/* Explore: filters that change the key numbers in this section. Q1 to Q6 always
   use all rows, and Q7 to Q10 have their own settings, so these filters never
   change those answers. */
(function () {
  "use strict";

  var records = [];
  var PRICE_MIN;
  var PRICE_MAX;
  var isValidPrice;

  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function count(n) { return Math.round(n).toLocaleString("en-US"); }
  function days(n) { return n.toFixed(1) + (Math.round(n) === 1 ? " day" : " days"); }
  function miles(n) { return n.toFixed(1) + " miles"; }

  function median(values) {
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function fillSelect(id, values, labelFn) {
    var select = document.getElementById(id);
    values.forEach(function (v) {
      var option = document.createElement("option");
      option.value = String(v);
      option.textContent = labelFn ? labelFn(v) : String(v);
      select.appendChild(option);
    });
  }

  function matchesBeds(beds, choice) {
    if (choice === "") return true;
    if (choice === "5+") return beds >= 5;
    return beds === Number(choice);
  }

  function readFilters() {
    var minText = document.getElementById("ex-min").value;
    var maxText = document.getElementById("ex-max").value;
    return {
      campus: document.getElementById("ex-campus").value,
      city: document.getElementById("ex-city").value,
      year: document.getElementById("ex-year").value,
      beds: document.getElementById("ex-beds").value,
      // The price rule always applies: the boxes can only narrow it.
      lo: minText === "" ? PRICE_MIN : Math.max(Number(minText), PRICE_MIN),
      hi: maxText === "" ? PRICE_MAX : Math.min(Number(maxText), PRICE_MAX)
    };
  }

  function update() {
    var f = readFilters();
    if (f.lo > f.hi) {
      setText("ex-summary", "The price boxes leave no valid prices. Use a minimum no higher than the maximum.");
      ["ex-sales", "ex-price", "ex-days", "ex-miles"].forEach(function (id) { setText(id, "–"); });
      ["ex-sales-note", "ex-price-note", "ex-days-note", "ex-miles-note"].forEach(function (id) { setText(id, ""); });
      return;
    }

    var rows = records.filter(function (r) {
      return isValidPrice(r) &&
        r.price >= f.lo && r.price <= f.hi &&
        (f.campus === "" || r.campus === f.campus) &&
        (f.city === "" || r.city === f.city) &&
        (f.year === "" || String(r.saleYear) === f.year) &&
        matchesBeds(r.beds, f.beds);
    });

    if (rows.length === 0) {
      setText("ex-summary", "No sales match these filters. Try a wider price range, or choose Any for bedrooms and All for the other filters.");
      ["ex-sales", "ex-price", "ex-days", "ex-miles"].forEach(function (id) { setText(id, "–"); });
      ["ex-sales-note", "ex-price-note", "ex-days-note", "ex-miles-note"].forEach(function (id) { setText(id, ""); });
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
  }

  function start(data) {
    records = data.records;
    PRICE_MIN = window.SalesData.PRICE_MIN;
    PRICE_MAX = window.SalesData.PRICE_MAX;
    isValidPrice = window.SalesData.isValidPrice;

    fillSelect("ex-campus", data.campuses);
    fillSelect("ex-city", data.cities);
    fillSelect("ex-year", data.years);

    ["ex-campus", "ex-city", "ex-year", "ex-beds"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", update);
    });
    ["ex-min", "ex-max"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", update);
    });

    ["ex-campus", "ex-city", "ex-year", "ex-beds", "ex-min", "ex-max"].forEach(function (id) {
      document.getElementById(id).disabled = false;
    });
    update();
  }

  function fail(error) {
    setText("ex-summary", "The sales data could not be loaded (" + error.message + "). Reload the page to try again.");
  }

  ["ex-campus", "ex-city", "ex-year", "ex-beds", "ex-min", "ex-max"].forEach(function (id) {
    document.getElementById(id).disabled = true;
  });
  window.SalesData.ready.then(start).catch(fail);
})();
