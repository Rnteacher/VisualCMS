/*!
 * runtime/sticky.js — `advanced.sticky.mode = "until"` (M1) + `"page"` (M4)
 *
 * Pins a widget cell (across sections) until a sentinel element — referenced by id
 * via `data-sticky-until` — reaches the top of the viewport. `data-sticky-page`
 * cells have NO sentinel and stay pinned for the whole page (never release). The
 * cell also carries `data-sticky-offset` (rem). While pinned, the cell becomes
 * `position: fixed` at
 * `top: <offset>` with its box (left/width) frozen to its in-flow rect, and a
 * same-size placeholder holds its place so nothing reflows.
 *
 * Degradation: with JS off (or no sentinel found) the cell stays in normal flow —
 * the renderer emits NO sticky CSS for this mode, so JS-off = plain flow (the
 * documented, accepted fallback). Honours `prefers-reduced-motion` by simply not
 * engaging (the pin is a scroll-position jump, not an animation, but motion-averse
 * users get the calm plain-flow layout).
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  if (
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return; // calm plain-flow layout for motion-averse users
  }

  var REM = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

  function setup(el) {
    var untilId = el.getAttribute("data-sticky-until");
    var isPage = el.hasAttribute("data-sticky-page");
    // `until` needs a sentinel id; `page` needs none (pins for the whole page).
    if (!untilId && !isPage) return;
    var offsetPx = (parseFloat(el.getAttribute("data-sticky-offset")) || 0) * REM;

    var placeholder = document.createElement("div");
    placeholder.setAttribute("aria-hidden", "true");
    placeholder.style.visibility = "hidden";
    var pinned = false;
    var raf = 0;

    function pin() {
      var rect = el.getBoundingClientRect();
      placeholder.style.width = rect.width + "px";
      placeholder.style.height = rect.height + "px";
      el.parentNode.insertBefore(placeholder, el);
      el.style.position = "fixed";
      el.style.top = offsetPx + "px";
      el.style.left = rect.left + "px";
      el.style.width = rect.width + "px";
      el.style.zIndex = el.style.zIndex || "5";
      pinned = true;
    }

    function unpin() {
      el.style.position = "";
      el.style.top = "";
      el.style.left = "";
      el.style.width = "";
      if (placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
      pinned = false;
    }

    function update() {
      raf = 0;
      var sentinel = document.getElementById(untilId);
      var anchor = pinned ? placeholder : el;
      var top = anchor.getBoundingClientRect().top;
      // The sentinel "arrives" when its top reaches the pinned band (offset + height).
      var sentinelTop = sentinel ? sentinel.getBoundingClientRect().top : Infinity;
      var reached = sentinelTop <= offsetPx + el.offsetHeight;
      var shouldPin = !reached && top <= offsetPx;
      if (shouldPin && !pinned) pin();
      else if (!shouldPin && pinned) unpin();
    }

    function onScroll() {
      if (!raf) raf = window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () {
      if (pinned) unpin(); // recompute box on next scroll tick
      onScroll();
    });
    update();
  }

  function init() {
    var nodes = document.querySelectorAll("[data-sticky-until],[data-sticky-page]");
    for (var i = 0; i < nodes.length; i++) setup(nodes[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
