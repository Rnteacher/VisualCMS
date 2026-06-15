/*!
 * runtime/bg-crossfade.js — Phase M2 (canvas background crossfade)
 *
 * Progressive enhancement for a multi-canvas document that opts into a background
 * crossfade (`data-bg-crossfade` on `.grid-cms-document`). As you scroll, a FIXED
 * two-layer background stage smoothly crossfades to the dominant canvas's
 * background (colour or image).
 *
 * Degradation: with JS off OR prefers-reduced-motion, the runtime never
 * activates — the per-canvas backgrounds (SSR inline styles) show exactly as
 * before. Activation sets `data-bg-crossfade-active` on the document, which the
 * stylesheet keys off to (a) transparent-out the per-canvas backgrounds and
 * (b) reveal the fixed stage. So this is purely additive.
 *
 * Each canvas carries its background via `data-canvas-bg-color` /
 * `data-canvas-bg-image`. Zero dependencies, no framework.
 */
(function () {
  "use strict";

  if (
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return; // honour reduced motion — keep the per-canvas backgrounds
  }

  function bgValueFor(canvas) {
    var image = canvas.getAttribute("data-canvas-bg-image");
    var color = canvas.getAttribute("data-canvas-bg-color");
    return {
      color: color || "",
      image: image ? 'url("' + image + '")' : "",
    };
  }

  function applyToLayer(layer, bg) {
    layer.style.backgroundColor = bg.color;
    if (bg.image) {
      layer.style.backgroundImage = bg.image;
      layer.style.backgroundSize = "cover";
      layer.style.backgroundPosition = "center";
    } else {
      layer.style.backgroundImage = "none";
    }
  }

  function initDocument(doc) {
    var stage = doc.querySelector(".grid-cms-bg-stage");
    if (!stage) return;
    var layers = stage.querySelectorAll(".grid-cms-bg-layer");
    if (layers.length < 2) return;
    var canvases = Array.prototype.slice.call(doc.querySelectorAll("[data-canvas]"));
    if (!canvases.length) return;

    // Activate: the stylesheet now transparents the per-canvas backgrounds and
    // shows the stage. (Before this point, JS-off-identical.)
    doc.setAttribute("data-bg-crossfade-active", "");

    var front = 0; // index of the currently-visible layer
    var currentCanvas = null;

    // Seed the front layer with the first canvas's background, shown instantly.
    applyToLayer(layers[0], bgValueFor(canvases[0]));
    layers[0].style.opacity = "1";
    layers[1].style.opacity = "0";
    currentCanvas = canvases[0];

    function crossfadeTo(canvas) {
      if (canvas === currentCanvas) return;
      currentCanvas = canvas;
      var back = front === 0 ? 1 : 0;
      applyToLayer(layers[back], bgValueFor(canvas));
      layers[back].style.opacity = "1";
      layers[front].style.opacity = "0";
      front = back;
    }

    if (!("IntersectionObserver" in window)) {
      return; // stage stays on the first canvas's bg — still readable
    }

    // Track the most-visible canvas and crossfade to it.
    var ratios = {};
    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var id = entries[i].target.getAttribute("data-canvas") || "";
          ratios[id] = entries[i].isIntersecting ? entries[i].intersectionRatio : 0;
        }
        var bestCanvas = null;
        var best = 0;
        for (var j = 0; j < canvases.length; j++) {
          var r = ratios[canvases[j].getAttribute("data-canvas") || ""] || 0;
          if (r > best) {
            best = r;
            bestCanvas = canvases[j];
          }
        }
        if (bestCanvas) crossfadeTo(bestCanvas);
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    for (var k = 0; k < canvases.length; k++) io.observe(canvases[k]);
  }

  function init() {
    var docs = document.querySelectorAll(".grid-cms-document[data-bg-crossfade]");
    for (var i = 0; i < docs.length; i++) initDocument(docs[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
