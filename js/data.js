/* Loads data/college_town_home_sales.csv once, for every section that needs the
   sales rows. Other scripts wait on window.SalesData.ready. */
(function () {
  "use strict";

  var PRICE_MIN = 10000;
  var PRICE_MAX = 5000000;
  var DAY_MS = 86400000;

  // A small CSV parser that handles quoted fields, such as
  // "University of California, Davis".
  function parseCsv(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    var i = 0;
    while (i < text.length) {
      var c = text.charAt(i);
      if (inQuotes) {
        if (c === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i += 2; continue; }
          inQuotes = false;
          i += 1;
          continue;
        }
        field += c;
        i += 1;
        continue;
      }
      if (c === '"') { inQuotes = true; i += 1; continue; }
      if (c === ",") { row.push(field); field = ""; i += 1; continue; }
      if (c === "\r") { i += 1; continue; }
      if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; i += 1; continue; }
      field += c;
      i += 1;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function parseDay(text) {
    if (!text) return null;
    var t = Date.parse(text + "T00:00:00Z");
    return isNaN(t) ? null : t;
  }

  // 1 = yes, 0 = no, NaN = blank (unknown).
  function flag(text) {
    if (text === "1") return 1;
    if (text === "0") return 0;
    return NaN;
  }

  function toRecords(table) {
    var head = table[0];
    var col = {};
    head.forEach(function (name, i) { col[name] = i; });
    var out = [];
    for (var r = 1; r < table.length; r++) {
      var row = table[r];
      if (row.length < head.length) continue;
      var list = parseDay(row[col.list_date]);
      var contract = parseDay(row[col.contract_date]);
      var sale = parseDay(row[col.sale_date]);
      var sqft = row[col.living_area_sqft] === "" ? NaN : Number(row[col.living_area_sqft]);
      out.push({
        city: row[col.city] + ", " + row[col.state],
        price: Number(row[col.sale_price]),
        beds: row[col.beds] === "" ? NaN : Number(row[col.beds]),
        campus: row[col.university],
        miles: row[col.miles_to_campus] === "" ? NaN : Number(row[col.miles_to_campus]),
        days: list !== null && contract !== null ? Math.round((contract - list) / DAY_MS) : NaN,
        // The data sheet says a living area of 0 is impossible, so it counts as missing.
        sqft: sqft > 0 ? sqft : NaN,
        garage: flag(row[col.has_garage]),
        basement: flag(row[col.has_basement]),
        fireplace: flag(row[col.has_fireplace]),
        saleYear: sale !== null ? new Date(sale).getUTCFullYear() : null,
        saleMonth: sale !== null ? new Date(sale).getUTCMonth() : null
      });
    }
    return out;
  }

  function uniqueSorted(values) {
    var seen = {};
    values.forEach(function (v) { if (v !== null && v !== "") seen[v] = true; });
    return Object.keys(seen).sort();
  }

  function isValidPrice(r) {
    return r.price >= PRICE_MIN && r.price <= PRICE_MAX;
  }

  var ready = fetch("data/college_town_home_sales.csv")
    .then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.text();
    })
    .then(function (text) {
      var records = toRecords(parseCsv(text));
      return {
        records: records,
        cities: uniqueSorted(records.map(function (r) { return r.city; })),
        campuses: uniqueSorted(records.map(function (r) { return r.campus; })),
        years: uniqueSorted(records.map(function (r) { return r.saleYear; })).map(Number)
      };
    });

  window.SalesData = {
    ready: ready,
    PRICE_MIN: PRICE_MIN,
    PRICE_MAX: PRICE_MAX,
    isValidPrice: isValidPrice
  };
})();
