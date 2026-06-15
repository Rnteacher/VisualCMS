/*!
 * runtime/animations.js — Phases B2b / B2c
 *
 * Plays runtime-triggered entrance animations. Each target renders fully visible
 * at rest (no keyframe class) and carries one of:
 *   - data-anim-viewport="<presetId>" — plays once on scroll into view (B2b);
 *       with data-anim-replay it re-plays on every re-entry (reset on exit),
 *   - data-anim-click="<presetId>"    — plays each time the element is clicked,
 *                                        re-armed on animationend (B2c),
 *   - data-anim-time="<presetId>" + data-anim-after="<ms>" — plays once after a
 *                                        fixed delay from load (B2c),
 *   - data-anim-exit="<presetId>"  — plays the keyframe IN REVERSE on viewport-
 *                                        leave (`vc-anim-out`), cleared on re-entry.
 *   - data-canvas-anim="<entrance>" — a multi-canvas document segment: adds the
 *                                        `vc-canvas-enter vc-canvas-enter-<entrance>`
 *                                        classes once when it scrolls into view (M2).
 * On the matching event this adds `vc-anim vc-anim-<presetId>`, which runs the
 * curated CSS keyframe (timing comes from the element's inline style).
 *
 * Zero dependencies, no framework. With JS disabled (or IntersectionObserver
 * unsupported) content stays visible — the class is simply never added. The
 * `prefers-reduced-motion` guard in the stylesheet neutralises the keyframe even
 * if the class is added, so reduced-motion users always see content at rest.
 */
(function () {
  "use strict";

  function addClass(el, preset) {
    el.classList.add("vc-anim", "vc-anim-" + preset);
  }

  // --- viewport: play on scroll into view (optionally replay on re-entry) --
  function playViewport(el) {
    var preset = el.getAttribute("data-anim-viewport");
    if (!preset) return;
    // Reset first so a replay restarts the keyframe cleanly.
    el.classList.remove("vc-anim", "vc-anim-" + preset);
    void el.offsetWidth; // force reflow
    addClass(el, preset);
  }

  function resetViewport(el) {
    var preset = el.getAttribute("data-anim-viewport");
    if (preset) el.classList.remove("vc-anim", "vc-anim-" + preset);
  }

  function initViewport() {
    var nodes = document.querySelectorAll("[data-anim-viewport]");
    if (!nodes.length) return;

    if (!("IntersectionObserver" in window)) {
      for (var i = 0; i < nodes.length; i++) {
        addClass(nodes[i], nodes[i].getAttribute("data-anim-viewport"));
        nodes[i].removeAttribute("data-anim-viewport");
      }
      return;
    }

    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i];
          var replay = entry.target.hasAttribute("data-anim-replay");
          if (entry.isIntersecting) {
            playViewport(entry.target);
            if (!replay) {
              entry.target.removeAttribute("data-anim-viewport");
              io.unobserve(entry.target);
            }
          } else if (replay) {
            // Left the viewport — reset so the next entry re-plays.
            resetViewport(entry.target);
          }
        }
      },
      { threshold: 0.12 }
    );

    for (var j = 0; j < nodes.length; j++) io.observe(nodes[j]);
  }

  // --- click: replayable attention effect ---------------------------------
  function initClick() {
    var nodes = document.querySelectorAll("[data-anim-click]");
    for (var i = 0; i < nodes.length; i++) {
      (function (el) {
        var preset = el.getAttribute("data-anim-click");
        if (!preset) return;
        var cls = "vc-anim-" + preset;
        el.addEventListener("click", function () {
          // Remove first so a rapid second click restarts the keyframe.
          el.classList.remove("vc-anim", cls);
          // Force reflow so re-adding the class re-triggers the animation.
          void el.offsetWidth;
          addClass(el, preset);
        });
        el.addEventListener("animationend", function () {
          el.classList.remove("vc-anim", cls);
        });
      })(nodes[i]);
    }
  }

  // --- time: play once after a fixed delay from load ----------------------
  function initTime() {
    var nodes = document.querySelectorAll("[data-anim-time]");
    for (var i = 0; i < nodes.length; i++) {
      (function (el) {
        var preset = el.getAttribute("data-anim-time");
        if (!preset) return;
        var after = parseInt(el.getAttribute("data-anim-after") || "0", 10);
        if (!isFinite(after) || after < 0) after = 0;
        window.setTimeout(function () {
          addClass(el, preset);
          el.removeAttribute("data-anim-time");
        }, after);
      })(nodes[i]);
    }
  }

  // --- exit: play (the keyframe in reverse) on viewport-leave, clear on enter -
  function initExit() {
    var nodes = document.querySelectorAll("[data-anim-exit]");
    if (!nodes.length || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var el = entries[i].target;
          var preset = el.getAttribute("data-anim-exit");
          if (!preset) continue;
          var cls = "vc-anim-out-" + preset;
          if (!entries[i].isIntersecting) {
            el.classList.add("vc-anim-out", cls);
          } else {
            el.classList.remove("vc-anim-out", cls);
          }
        }
      },
      { threshold: 0.4 }
    );
    for (var j = 0; j < nodes.length; j++) io.observe(nodes[j]);
  }

  // --- canvas: play a canvas-segment entrance on scroll into view (once) ---
  function initCanvas() {
    var nodes = document.querySelectorAll("[data-canvas-anim]");
    if (!nodes.length) return;

    function play(el) {
      var entrance = el.getAttribute("data-canvas-anim");
      if (!entrance) return;
      el.classList.add("vc-canvas-enter", "vc-canvas-enter-" + entrance);
      el.removeAttribute("data-canvas-anim");
    }

    if (!("IntersectionObserver" in window)) {
      for (var i = 0; i < nodes.length; i++) play(nodes[i]);
      return;
    }

    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            play(entries[i].target);
            io.unobserve(entries[i].target);
          }
        }
      },
      { threshold: 0.12 }
    );
    for (var j = 0; j < nodes.length; j++) io.observe(nodes[j]);
  }

  function init() {
    initViewport();
    initClick();
    initTime();
    initExit();
    initCanvas();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
