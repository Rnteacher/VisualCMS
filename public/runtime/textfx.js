/*!
 * runtime/textfx.js — Phase W1 (Heading v2 rotating text)
 *
 * Cycles the words of a heading's rotating span. Each target is
 * `[data-textfx-rotate]` ("fade" | "type") carrying `data-textfx-words` (a JSON
 * array). The SSR markup already shows the first word, so with JS disabled (or
 * reduced motion) the heading is fully readable — this only animates the swap.
 *
 *   - fade: cross-fades the text via a short opacity transition, then swaps.
 *   - type: a typewriter effect (delete the current word, type the next).
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  var reduce =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function words(el) {
    try {
      var list = JSON.parse(el.getAttribute("data-textfx-words") || "[]");
      return Array.isArray(list) ? list.filter(function (w) { return typeof w === "string"; }) : [];
    } catch (e) {
      return [];
    }
  }

  function startFade(el, list) {
    var i = 0;
    el.style.transition = "opacity 280ms ease";
    window.setInterval(function () {
      el.style.opacity = "0";
      window.setTimeout(function () {
        i = (i + 1) % list.length;
        el.textContent = list[i];
        el.style.opacity = "1";
      }, 280);
    }, 2400);
  }

  function startType(el, list) {
    var i = 0;
    var caret = document.createElement("span");
    caret.className = "vc-textfx-caret";
    caret.setAttribute("aria-hidden", "true");
    caret.textContent = "|";
    el.after(caret);

    function typeWord() {
      var next = list[(i + 1) % list.length];
      var current = el.textContent || "";
      // Delete current, then type the next, char by char.
      var del = window.setInterval(function () {
        current = current.slice(0, -1);
        el.textContent = current;
        if (current.length === 0) {
          window.clearInterval(del);
          var j = 0;
          var add = window.setInterval(function () {
            j++;
            el.textContent = next.slice(0, j);
            if (j >= next.length) {
              window.clearInterval(add);
              i = (i + 1) % list.length;
              window.setTimeout(typeWord, 1600);
            }
          }, 80);
        }
      }, 45);
    }

    window.setTimeout(typeWord, 1600);
  }

  function init() {
    var nodes = document.querySelectorAll("[data-textfx-rotate]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var list = words(el);
      if (list.length < 2 || reduce) continue;
      // Ensure the span starts on the first word.
      el.textContent = list[0];
      if (el.getAttribute("data-textfx-rotate") === "type") startType(el, list);
      else startFade(el, list);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
