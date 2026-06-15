/*!
 * runtime/scroll-modes.js — Phase M2 (page flow modes)
 *
 * Progressive enhancement for non-vertical multi-canvas flow. The SSR markup is
 * always a vertical stack of full-height canvas segments, so JS-off (and
 * prefers-reduced-motion) leave a readable, top-to-bottom document.
 *
 *   data-flow-mode="horizontal"   → lay canvases in a row; map vertical wheel to
 *                                   horizontal scroll. The runtime opts the
 *                                   document into the row layout by setting
 *                                   `data-flow-active` (the CSS keys off it).
 *   data-flow-mode="splitParallel"→ two columns (even-index canvases = left,
 *                                   odd-index = right). The runtime gives the
 *                                   RIGHT column a subtle independent scroll rate
 *                                   (a small CLAMPED upward parallax offset) so
 *                                   the columns drift apart slightly as you
 *                                   scroll. The offset is bounded (≤ SPLIT_MAX px)
 *                                   and only upward, so it can never open a gap at
 *                                   the top or drift unboundedly on a long page.
 *
 * Zero dependencies, no framework. reduced-motion → no-op (the early return
 * below), leaving the synced two-column scroll (or, JS-off, the vertical stack).
 */
(function () {
  "use strict";

  if (
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return; // honour reduced motion — keep the vertical stack
  }

  function initHorizontal(doc) {
    doc.setAttribute("data-flow-active", "");
    doc.addEventListener(
      "wheel",
      function (e) {
        // Only hijack predominantly-vertical wheel gestures.
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        if (doc.scrollWidth <= doc.clientWidth) return;
        doc.scrollLeft += e.deltaY;
        e.preventDefault();
      },
      { passive: false }
    );
  }

  // splitParallel independent scroll rate: the RIGHT column (odd-index canvases)
  // gets a small clamped UPWARD parallax offset proportional to scroll, so it
  // appears to scroll a touch faster. Bounded + upward-only ⇒ no top gap, no
  // unbounded drift; saturates after SPLIT_MAX/SPLIT_RATE px.
  var SPLIT_MAX = 40; // px — the most the column may drift
  var SPLIT_RATE = 0.06; // fraction of scroll distance

  function initSplitParallax(doc) {
    doc.setAttribute("data-flow-active", "");
    if (window.innerWidth <= 640) return; // single column on mobile — no parallax

    var canvases = Array.prototype.slice.call(doc.querySelectorAll("[data-canvas]"));
    // Right column = odd source index (the 2-col grid fills row-major).
    var right = canvases.filter(function (_, i) {
      return i % 2 === 1;
    });
    if (!right.length) return;

    var raf = 0;
    function apply() {
      raf = 0;
      var offset = Math.min(SPLIT_MAX, window.scrollY * SPLIT_RATE);
      var transform = "translate3d(0," + -offset.toFixed(2) + "px,0)";
      for (var i = 0; i < right.length; i++) right[i].style.transform = transform;
    }
    window.addEventListener(
      "scroll",
      function () {
        if (!raf) raf = window.requestAnimationFrame(apply);
      },
      { passive: true }
    );
    apply();
  }

  function init() {
    var horizontal = document.querySelectorAll('[data-flow-mode="horizontal"]');
    for (var i = 0; i < horizontal.length; i++) initHorizontal(horizontal[i]);

    // splitParallel: two columns (CSS keys off data-flow-active) + a bounded
    // independent scroll rate on the right column. JS-off ⇒ vertical stack.
    var split = document.querySelectorAll('[data-flow-mode="splitParallel"]');
    for (var j = 0; j < split.length; j++) initSplitParallax(split[j]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
