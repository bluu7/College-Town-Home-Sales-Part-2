/* Map of the cities and towns in the Explore section. Each dot is one city. Its
   size shows the number of sales (valid-price rows) and its shade shows the
   median sale price. Selecting a dot sets the Explore city filter to that city,
   so the table and key numbers follow it. Positions and numbers come from
   data/site_numbers.json, which scripts/compute_site_numbers.py writes. */
(function () {
  "use strict";

  var COLORS = window.Theme.colors;
  var SHADES = [0.35, 0.6, 0.9];   // lighter = lower median price
  var places = [];
  var markers = {};
  var cuts = [];                    // two median prices that split the places into thirds
  var map = null;

  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function count(n) { return Math.round(n).toLocaleString("en-US"); }

  function shadeOf(price) {
    if (price < cuts[0]) return 0;
    if (price < cuts[1]) return 1;
    return 2;
  }

  function radiusOf(sales, maxSales) {
    return 6 + 22 * Math.sqrt(sales / maxSales);
  }

  function selectedCity() {
    return document.getElementById("ex-city").value;
  }

  function styleMarker(place) {
    var marker = markers[place.city];
    var selected = selectedCity() === place.city;
    marker.setStyle({
      color: selected ? COLORS.ink : COLORS.muted,
      weight: selected ? 3 : 1,
      fillColor: COLORS.accent,
      fillOpacity: SHADES[shadeOf(place.median_price)]
    });
  }

  function restyleAll() {
    places.forEach(styleMarker);
    var city = selectedCity();
    document.getElementById("ex-map-status").textContent = city
      ? "Showing " + city + " in the Explore section."
      : "Showing all " + places.length + " places.";
  }

  function choose(city) {
    var select = document.getElementById("ex-city");
    if (select.disabled) return;
    select.value = city;
    // Dispatching change runs the Explore update, which also rewrites the address.
    select.dispatchEvent(new Event("change"));
  }

  function drawMap(rows) {
    places = rows;
    var sorted = rows.map(function (p) { return p.median_price; }).sort(function (a, b) { return a - b; });
    cuts = [sorted[Math.floor(sorted.length / 3)], sorted[Math.floor((2 * sorted.length) / 3)]];
    var maxSales = Math.max.apply(null, rows.map(function (p) { return p.sales; }));

    document.getElementById("ex-map-legend").textContent =
      "Dot size shows the number of sales. Shade shows the median sale price: lighter dots are below " +
      money(cuts[0]) + ", medium dots are " + money(cuts[0]) + " to " + money(cuts[1]) +
      ", and darker dots are above " + money(cuts[1]) + ".";

    map = L.map("ex-map", { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    var bounds = [];
    rows.forEach(function (p) {
      bounds.push([p.latitude, p.longitude]);
      var marker = L.circleMarker([p.latitude, p.longitude], {
        radius: radiusOf(p.sales, maxSales),
        interactive: true
      });
      marker.bindTooltip(
        "<strong>" + p.city + "</strong><br>" + count(p.sales) + " sales<br>Median " + money(p.median_price),
        { direction: "top" }
      );
      marker.on("click", function () { choose(p.city); });
      marker.addTo(map);
      markers[p.city] = marker;
    });
    map.fitBounds(bounds, { padding: [20, 20] });

    restyleAll();
  }

  // If the map cannot appear, say so where it would be, so the space is never blank.
  function fail(message) {
    var box = document.getElementById("ex-map");
    box.textContent = message;
    box.classList.add("map-error");
    document.getElementById("ex-map-status").textContent = message;
  }

  function start() {
    // Keep the dots in step with the Explore city list, whichever one changed.
    document.getElementById("ex-city").addEventListener("change", restyleAll);
    document.getElementById("ex-map-all").addEventListener("click", function () { choose(""); });
    window.Theme.onChange(function () { places.forEach(styleMarker); });
    document.getElementById("ex-map-status").textContent = "Loading the map…";

    if (!window.L) {
      fail("The map could not load its map library. The city list above still filters the sales.");
      return;
    }
    window.SalesData.ready.then(function () {
      fetch("data/site_numbers.json")
        .then(function (response) {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.json();
        })
        .then(function (data) { drawMap(data.Map.rows); })
        .catch(function (error) {
          fail("The map could not be loaded (" + error.message + ").");
        });
    }, function () {
      fail("The map could not be loaded because the sales data did not load.");
    });
  }

  start();
})();
