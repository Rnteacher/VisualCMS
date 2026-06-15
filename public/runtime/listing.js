/*!
 * runtime/listing.js — Phase H3 (listing search + pagination)
 *
 * Progressive enhancement for `listing` widgets that opt into search/pagination.
 * The server SSRs every card (up to the widget's limit), so JS-off shows them all
 * (page 1 = everything). This runtime reveals the (SSR-hidden) search box + pager
 * and wires client-side title-filtering + paging over the existing cards.
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  function initListing(root) {
    var grid = root.querySelector("[data-listing-grid]");
    if (!grid) return;
    var cards = Array.prototype.slice.call(root.querySelectorAll("[data-listing-card]"));
    var search = root.querySelector("[data-listing-search]");
    var pager = root.querySelector("[data-listing-pager]");
    var prev = root.querySelector("[data-listing-prev]");
    var next = root.querySelector("[data-listing-next]");
    var pageInfo = root.querySelector("[data-listing-pageinfo]");
    var pageSize = parseInt(root.getAttribute("data-listing-page-size") || "0", 10) || 0;

    var query = "";
    var page = 0;

    if (search) search.classList.remove("hidden");

    function matched() {
      if (!query) return cards;
      return cards.filter(function (c) {
        return (c.getAttribute("data-listing-title") || "").indexOf(query) !== -1;
      });
    }

    function render() {
      var visible = matched();
      var total = visible.length;
      var pages = pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;
      if (page >= pages) page = pages - 1;
      if (page < 0) page = 0;

      // Hide everything, then show the current page's slice of matched cards.
      for (var i = 0; i < cards.length; i++) cards[i].style.display = "none";
      var start = pageSize > 0 ? page * pageSize : 0;
      var end = pageSize > 0 ? start + pageSize : total;
      for (var j = start; j < end && j < total; j++) visible[j].style.display = "";

      if (pager && pageSize > 0) {
        pager.classList.toggle("hidden", pages <= 1);
        pager.style.display = pages <= 1 ? "" : "flex";
        if (prev) prev.disabled = page <= 0;
        if (next) next.disabled = page >= pages - 1;
        if (pageInfo) pageInfo.textContent = page + 1 + " / " + pages;
      }
    }

    if (search) {
      search.addEventListener("input", function () {
        query = (search.value || "").trim().toLowerCase();
        page = 0;
        render();
      });
    }
    if (prev) prev.addEventListener("click", function () { page -= 1; render(); });
    if (next) next.addEventListener("click", function () { page += 1; render(); });

    render();
  }

  function init() {
    var nodes = document.querySelectorAll("[data-listing]");
    for (var i = 0; i < nodes.length; i++) initListing(nodes[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
