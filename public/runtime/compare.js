/*!
 * runtime/compare.js — Phase W2 (image comparison slider)
 *
 * Makes each [data-compare] divider draggable by updating the `--vc-pos` CSS
 * variable (0–100%) the widget keys its clip-path + handle off. The SSR markup
 * is a static split at the authored start position, so JS-off leaves a usable
 * (non-draggable) comparison.
 *
 * Zero dependencies, no framework. Pointer events cover mouse + touch.
 */
(function () {
  "use strict";

  function clamp(n, lo, hi) {
    return n < lo ? lo : n > hi ? hi : n;
  }

  function initCompare(el) {
    var dragging = false;
    var vertical = el.getAttribute("data-compare-orientation") === "vertical";

    function setFromPointer(e) {
      var rect = el.getBoundingClientRect();
      var pct;
      if (vertical) {
        if (rect.height <= 0) return;
        pct = ((e.clientY - rect.top) / rect.height) * 100;
      } else {
        if (rect.width <= 0) return;
        pct = ((e.clientX - rect.left) / rect.width) * 100;
      }
      el.style.setProperty("--vc-pos", clamp(pct, 0, 100).toFixed(2) + "%");
    }

    el.addEventListener("pointerdown", function (e) {
      dragging = true;
      if (el.setPointerCapture) {
        try {
          el.setPointerCapture(e.pointerId);
        } catch (err) {
          /* ignore */
        }
      }
      setFromPointer(e);
      e.preventDefault();
    });

    el.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      setFromPointer(e);
    });

    function end() {
      dragging = false;
    }
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  function init() {
    var nodes = document.querySelectorAll("[data-compare]");
    for (var i = 0; i < nodes.length; i++) initCompare(nodes[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
