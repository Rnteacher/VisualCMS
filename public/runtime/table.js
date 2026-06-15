/*!
 * runtime/table.js — Phase W2 (table sort/search)
 *
 * Progressive enhancement for table widgets rendered with the `sortable` /
 * `searchable` options. Each enhanced widget is a `[data-table]` container:
 *   - `[data-table-search-wrap]` is `hidden` at SSR; this reveals it and wires
 *     `[data-table-search]` to filter body rows by text (case-insensitive).
 *     `[data-table-empty]` shows when nothing matches.
 *   - `table[data-table-sortable]` headers (`th[data-sort-index]`) become
 *     clickable/keyboard-operable and sort body rows by that column (asc ⇄ desc,
 *     numeric-aware). `aria-sort` + a caret reflect the state.
 *
 * Zero dependencies, no framework. With JS disabled the table is a plain static
 * table (search box stays hidden; headers are plain) — fully readable.
 */
(function () {
  "use strict";

  function bodyRows(table) {
    var tbody = table.tBodies && table.tBodies[0];
    return tbody ? Array.prototype.slice.call(tbody.rows) : [];
  }

  function rowText(row) {
    return (row.textContent || "").toLowerCase();
  }

  function cellText(row, index) {
    var cell = row.children[index];
    return cell ? (cell.textContent || "").trim() : "";
  }

  function compare(a, b) {
    var na = parseFloat(a.replace(/[^\d.\-]/g, ""));
    var nb = parseFloat(b.replace(/[^\d.\-]/g, ""));
    var bothNumeric = a !== "" && b !== "" && isFinite(na) && isFinite(nb) &&
      /^[\d.\-\s,%₪$]+$/.test(a) && /^[\d.\-\s,%₪$]+$/.test(b);
    if (bothNumeric) return na - nb;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  }

  function caret(dir) {
    return dir === "asc" ? " ▲" : dir === "desc" ? " ▼" : "";
  }

  function setupSort(container) {
    var table = container.querySelector("table[data-table-sortable]");
    if (!table) return;
    var headers = Array.prototype.slice.call(
      table.querySelectorAll("thead th[data-sort-index]")
    );

    headers.forEach(function (th) {
      th.setAttribute("tabindex", "0");
      th.setAttribute("role", "button");
      var caretEl = document.createElement("span");
      caretEl.setAttribute("data-sort-caret", "");
      caretEl.setAttribute("aria-hidden", "true");
      th.appendChild(caretEl);

      function activate() {
        var index = parseInt(th.getAttribute("data-sort-index"), 10);
        var current = th.getAttribute("aria-sort");
        var dir = current === "ascending" ? "desc" : "asc";

        headers.forEach(function (other) {
          other.setAttribute("aria-sort", "none");
          var c = other.querySelector("[data-sort-caret]");
          if (c) c.textContent = "";
        });

        th.setAttribute("aria-sort", dir === "asc" ? "ascending" : "descending");
        caretEl.textContent = caret(dir);

        var rows = bodyRows(table);
        rows.sort(function (r1, r2) {
          var res = compare(cellText(r1, index), cellText(r2, index));
          return dir === "asc" ? res : -res;
        });
        var tbody = table.tBodies[0];
        rows.forEach(function (r) {
          tbody.appendChild(r);
        });
      }

      th.addEventListener("click", activate);
      th.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  function setupSearch(container) {
    var wrap = container.querySelector("[data-table-search-wrap]");
    var input = container.querySelector("[data-table-search]");
    var table = container.querySelector("table");
    if (!wrap || !input || !table) return;
    wrap.removeAttribute("hidden");
    var empty = container.querySelector("[data-table-empty]");

    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      var rows = bodyRows(table);
      var visible = 0;
      rows.forEach(function (row) {
        var match = q === "" || rowText(row).indexOf(q) !== -1;
        row.style.display = match ? "" : "none";
        if (match) visible++;
      });
      if (empty) {
        if (visible === 0) empty.removeAttribute("hidden");
        else empty.setAttribute("hidden", "");
      }
    });
  }

  function init() {
    var containers = document.querySelectorAll("[data-table]");
    for (var i = 0; i < containers.length; i++) {
      setupSort(containers[i]);
      setupSearch(containers[i]);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
