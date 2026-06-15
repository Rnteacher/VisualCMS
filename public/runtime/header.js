/*!
 * runtime/header.js — Phase H1 (auto-hide header)
 *
 * Enhances a sticky header slot marked `.vc-header-autohide`: hide it (slide up)
 * when the visitor scrolls DOWN past a threshold, reveal it when they scroll UP.
 * The header is already `position: sticky` via CSS, so with JS disabled it simply
 * stays sticky — this only adds the hide-on-scroll-down nicety. Respects
 * `prefers-reduced-motion` (no transform animation; the header just stays put).
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  if (
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return; // keep the header static-sticky; never auto-hide under reduced motion
  }

  function init() {
    var el = document.querySelector(".vc-header-autohide");
    if (!el) return;

    var lastY = window.pageYOffset || 0;
    var threshold = 80;
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.pageYOffset || 0;
      // Near the top: always show.
      if (y <= threshold) {
        el.classList.remove("vc-header-hidden");
      } else if (y > lastY + 4) {
        el.classList.add("vc-header-hidden"); // scrolling down
      } else if (y < lastY - 4) {
        el.classList.remove("vc-header-hidden"); // scrolling up
      }
      lastY = y;
    }

    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
