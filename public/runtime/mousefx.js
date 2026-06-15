/*!
 * runtime/mousefx.js — Phase M3 (mouse-parallax)
 *
 * Subtle "the foreground follows the pointer" effect. Each target renders at rest
 * (no transform) and carries:
 *   - data-mousefx="<maxPx>" — the bounded max travel for its depth.
 * On pointer move the runtime sets the element's `--mfx-x` / `--mfx-y` custom
 * properties to `offset * maxPx`, where offset is the pointer's distance from the
 * viewport centre normalised to [-1, 1] per axis. The `.vc-mousefx` class (in the
 * stylesheet) consumes those vars via the INDEPENDENT CSS `translate` property, so
 * the parallax never fights an entrance keyframe's `transform`.
 *
 * Zero dependencies, no framework. No-ops — leaving every element at rest — when:
 *   - the user prefers reduced motion, or
 *   - there is no fine pointer (touch / coarse input), or
 *   - there are no parallax targets.
 * With JS disabled the vars are never set, so `translate` resolves to its 0
 * fallback and content sits exactly where it rendered (no layout shift).
 */
(function () {
  "use strict";

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function hasFinePointer() {
    // Only engage for a fine pointer (mouse/trackpad). Touch devices have no
    // hover pointer to follow, so the effect is meaningless (and we avoid
    // listening to pointer events that never fire usefully).
    return (
      typeof window.matchMedia !== "function" ||
      window.matchMedia("(pointer: fine)").matches
    );
  }

  function init() {
    if (prefersReducedMotion() || !hasFinePointer()) return;

    var nodes = document.querySelectorAll("[data-mousefx]");
    if (!nodes.length) return;

    // Cache each target with its bounded max travel.
    var targets = [];
    for (var i = 0; i < nodes.length; i++) {
      var max = parseInt(nodes[i].getAttribute("data-mousefx") || "0", 10);
      if (!isFinite(max) || max <= 0) continue;
      if (max > 200) max = 200; // hard ceiling, defensive
      targets.push({ el: nodes[i], max: max });
    }
    if (!targets.length) return;

    var nx = 0;
    var ny = 0;
    var raf = 0;

    function apply() {
      raf = 0;
      for (var i = 0; i < targets.length; i++) {
        var t = targets[i];
        t.el.style.setProperty("--mfx-x", (nx * t.max).toFixed(2) + "px");
        t.el.style.setProperty("--mfx-y", (ny * t.max).toFixed(2) + "px");
      }
    }

    function onMove(e) {
      var w = window.innerWidth || 1;
      var h = window.innerHeight || 1;
      // Offset from centre, normalised to [-1, 1].
      nx = (e.clientX / w - 0.5) * 2;
      ny = (e.clientY / h - 0.5) * 2;
      if (nx < -1) nx = -1; else if (nx > 1) nx = 1;
      if (ny < -1) ny = -1; else if (ny > 1) ny = 1;
      if (!raf) raf = window.requestAnimationFrame(apply);
    }

    window.addEventListener("mousemove", onMove, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
