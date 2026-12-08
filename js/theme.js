/* Light and dark modes. The visitor's choice is remembered in this browser, and
   the first visit follows the device setting. Every chart reads its colours from
   window.Theme.colors, and redraws when the mode changes. */
(function () {
  "use strict";

  var KEY = "home-sales-theme";
  var mode = "light";
  var applied = false;
  var listeners = [];
  var colors = { accent: "", neutral: "", warm: "", grid: "", muted: "", ink: "", surface: "", rule: "" };

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function remember(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* private browsing: just don't remember */ }
  }

  function readColors() {
    var style = getComputedStyle(document.documentElement);
    function value(name) { return style.getPropertyValue(name).trim(); }
    colors.accent = value("--chart-accent");
    colors.neutral = value("--chart-neutral");
    colors.warm = value("--chart-warm");
    colors.grid = value("--chart-grid");
    colors.muted = value("--muted");
    colors.ink = value("--ink");
    colors.surface = value("--surface");
    colors.rule = value("--rule");
  }

  function setButton() {
    var button = document.getElementById("theme-toggle");
    if (!button) return;
    button.textContent = mode === "dark" ? "Light mode" : "Dark mode";
    button.setAttribute("aria-pressed", String(mode === "dark"));
  }

  function applyMode(next) {
    var changed = applied && next !== mode;
    mode = next;
    applied = true;
    document.documentElement.setAttribute("data-theme", mode);
    readColors();
    if (window.Chart) {
      Chart.defaults.color = colors.muted;
      Chart.defaults.borderColor = colors.grid;
      Chart.defaults.font.size = window.innerWidth < 640 ? 11 : 12;
      Chart.defaults.plugins.tooltip.backgroundColor = colors.surface;
      Chart.defaults.plugins.tooltip.titleColor = colors.ink;
      Chart.defaults.plugins.tooltip.bodyColor = colors.ink;
      Chart.defaults.plugins.tooltip.borderColor = colors.rule;
      Chart.defaults.plugins.tooltip.borderWidth = 1;
      Chart.defaults.plugins.tooltip.cornerRadius = 8;
      Chart.defaults.plugins.tooltip.padding = 10;
    }
    setButton();
    if (changed) listeners.forEach(function (fn) { fn(); });
  }

  var initial = stored() ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyMode(initial);

  document.addEventListener("DOMContentLoaded", function () {
    var button = document.getElementById("theme-toggle");
    if (button) {
      button.addEventListener("click", function () {
        var next = mode === "dark" ? "light" : "dark";
        remember(next);
        applyMode(next);
      });
    }
    setButton();
  });

  window.Theme = {
    colors: colors,
    mode: function () { return mode; },
    onChange: function (fn) { listeners.push(fn); }
  };

  // Long names on a narrow screen are split over two or three lines, so the
  // category labels on the bar charts are not cut off at the left edge.
  window.ChartText = {
    wrap: function (text, maxChars) {
      if (window.innerWidth >= 640 || text.length <= maxChars) return text;
      var words = text.split(" "), lines = [], line = "";
      words.forEach(function (word) {
        if (line && (line + " " + word).length > maxChars) { lines.push(line); line = word; }
        else { line = line ? line + " " + word : word; }
      });
      if (line) lines.push(line);
      return lines;
    }
  };
})();
