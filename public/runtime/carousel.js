/*!
 * runtime/carousel.js — Phase W2 (carousel container widget)
 *
 * Progressive enhancement for `[data-carousel]` widgets. The slides live in a
 * horizontal CSS scroll-snap track (`[data-carousel-track]`) that is fully
 * usable by scroll/swipe even with JS disabled. This reveals the prev/next
 * buttons and dots (hidden at SSR so there's no inert control), wires them to
 * scroll the active slide into view, keeps the active dot in sync via an
 * IntersectionObserver, and optionally auto-advances.
 *
 * RTL-safe: navigation uses `scrollIntoView` on the target slide rather than a
 * signed scroll delta, so it works the same in LTR and RTL.
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  function setup(root) {
    var track = root.querySelector("[data-carousel-track]");
    if (!track) return;
    var slides = Array.prototype.slice.call(
      track.querySelectorAll("[data-carousel-slide]")
    );
    if (slides.length < 2) return;

    var prev = root.querySelector("[data-carousel-prev]");
    var next = root.querySelector("[data-carousel-next]");
    var dotsWrap = root.querySelector("[data-carousel-dots]");
    var dots = dotsWrap
      ? Array.prototype.slice.call(dotsWrap.querySelectorAll("[data-carousel-dot]"))
      : [];
    var loop = root.hasAttribute("data-carousel-loop");
    var current = 0;

    function reveal(el) {
      if (el) el.removeAttribute("hidden");
    }
    reveal(prev);
    reveal(next);
    reveal(dotsWrap);

    function goTo(index) {
      if (index < 0) index = loop ? slides.length - 1 : 0;
      if (index >= slides.length) index = loop ? 0 : slides.length - 1;
      current = index;
      slides[index].scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "start",
      });
      syncDots();
    }

    function syncDots() {
      for (var i = 0; i < dots.length; i++) {
        dots[i].setAttribute("aria-selected", i === current ? "true" : "false");
      }
    }

    if (prev) prev.addEventListener("click", function () { goTo(current - 1); });
    if (next) next.addEventListener("click", function () { goTo(current + 1); });
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () { goTo(i); });
    });

    // Keep `current` + active dot in sync with manual scrolling/swiping.
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(
        function (entries) {
          for (var i = 0; i < entries.length; i++) {
            if (entries[i].isIntersecting) {
              var idx = slides.indexOf(entries[i].target);
              if (idx !== -1) {
                current = idx;
                syncDots();
              }
            }
          }
        },
        { root: track, threshold: 0.6 }
      );
      slides.forEach(function (s) { io.observe(s); });
    }

    syncDots();

    // Optional autoplay — pauses on hover/focus, respects reduced motion.
    if (
      root.hasAttribute("data-carousel-autoplay") &&
      !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      var seconds = parseInt(root.getAttribute("data-carousel-interval") || "5", 10);
      if (!isFinite(seconds) || seconds < 2) seconds = 5;
      var timer = null;
      function start() {
        stop();
        timer = window.setInterval(function () { goTo(current + 1); }, seconds * 1000);
      }
      function stop() {
        if (timer) { window.clearInterval(timer); timer = null; }
      }
      root.addEventListener("mouseenter", stop);
      root.addEventListener("mouseleave", start);
      root.addEventListener("focusin", stop);
      root.addEventListener("focusout", start);
      start();
    }
  }

  function init() {
    var roots = document.querySelectorAll("[data-carousel]");
    for (var i = 0; i < roots.length; i++) setup(roots[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
