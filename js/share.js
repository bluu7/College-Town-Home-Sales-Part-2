/* Shareable views: control settings are kept in the page address (the part
   after the "?"), so a copied link opens the same view. A setting that is at
   its default is left out of the address, so the plain address stays clean. */
(function () {
  "use strict";

  function current() {
    return new URLSearchParams(window.location.search);
  }

  // Sets a control from the address, if the address has a value for it.
  function restore(id) {
    var el = document.getElementById(id);
    var value = current().get(id);
    if (!el || value === null) return;
    if (el.tagName === "SELECT") {
      var found = Array.prototype.some.call(el.options, function (o) { return o.value === value; });
      if (found) el.value = value;
    } else if (el.type === "number") {
      if (value !== "" && isFinite(Number(value))) el.value = value;
    } else {
      el.value = value;
    }
  }

  // pairs: { controlId: { value: currentValue, def: defaultValue } }
  function write(pairs) {
    var params = current();
    Object.keys(pairs).forEach(function (id) {
      var p = pairs[id];
      var value = String(p.value);
      if (value === "" || value === String(p.def)) {
        params.delete(id);
      } else {
        params.set(id, value);
      }
    });
    var query = params.toString();
    var url = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    window.history.replaceState(null, "", url);
  }

  window.Share = { restore: restore, write: write };
})();
