/*!
 * runtime/tabs.js — Phase P2 (server-safe Tabs interactivity)
 *
 * Adds ARIA Tabs behavior (selection + keyboard navigation) over fully
 * server-rendered tabs. Each tabs widget is:
 *   <div data-widget="tabs" dir="rtl">
 *     <div data-tabs-tablist>
 *       <button role="tab" data-tabs-tab="<panelId>" aria-selected="..." ...>
 *     <div data-tabs-panel="<panelId>"> ... </div>
 *
 * The server renders ALL panels visible (fail-open), so JS-off shows everything
 * stacked. On load this runtime hides the inactive panels and wires clicks +
 * arrow/Home/End keys (RTL-aware). Active-tab STYLING is pure CSS via
 * `[role="tab"][aria-selected="true"]`, so it follows the aria state we set.
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  function setup(root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"][data-tabs-tab]'));
    if (!tabs.length) return;
    var rtl = (root.getAttribute("dir") || "rtl") === "rtl";

    function panelFor(id) {
      return root.querySelector('[data-tabs-panel="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    }

    function activate(id, focus) {
      for (var i = 0; i < tabs.length; i++) {
        var tab = tabs[i];
        var on = tab.getAttribute("data-tabs-tab") === id;
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
        var panel = panelFor(tab.getAttribute("data-tabs-tab"));
        if (panel) panel.hidden = !on;
        if (on && focus) tab.focus();
      }
    }

    function indexOfActive() {
      for (var i = 0; i < tabs.length; i++) {
        if (tabs[i].getAttribute("aria-selected") === "true") return i;
      }
      return 0;
    }

    for (var i = 0; i < tabs.length; i++) {
      (function (tab, index) {
        tab.addEventListener("click", function () {
          activate(tab.getAttribute("data-tabs-tab"), false);
        });
        tab.addEventListener("keydown", function (e) {
          var last = tabs.length - 1;
          var forward = rtl ? "ArrowLeft" : "ArrowRight";
          var backward = rtl ? "ArrowRight" : "ArrowLeft";
          var next = null;
          if (e.key === forward) next = index === last ? 0 : index + 1;
          else if (e.key === backward) next = index === 0 ? last : index - 1;
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = last;
          if (next !== null) {
            e.preventDefault();
            activate(tabs[next].getAttribute("data-tabs-tab"), true);
          }
        });
      })(tabs[i], i);
    }

    // Hide the inactive panels (the server rendered them all visible).
    activate(tabs[indexOfActive()].getAttribute("data-tabs-tab"), false);
  }

  function init() {
    var roots = document.querySelectorAll('[data-widget="tabs"]');
    for (var i = 0; i < roots.length; i++) setup(roots[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
