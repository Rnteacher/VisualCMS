/*!
 * runtime/modal.js — #14 overlay (modal / off-canvas) enhancement.
 *
 * The open/close BASELINE is pure CSS: an overlay section is `id="<anchorId>"`
 * and shown only while `:target`, so a link to `#<anchorId>` opens it and the
 * backdrop/close links (to `#`) close it — all with ZERO JS. This runtime is a
 * progressive enhancement over that baseline:
 *   - Escape closes the open overlay.
 *   - body scroll-lock (.vc-overlay-scroll-lock) while an overlay is open.
 *   - focus moves into the panel on open and restores on close.
 *
 * It animates nothing (the open animation is CSS, already reduced-motion-gated),
 * so it needs no reduced-motion guard. Zero dependencies, no framework. JS-off ⇒
 * the CSS baseline still opens/closes the overlay.
 */
(function () {
  "use strict";

  var lastFocus = null;

  // The currently-open overlay element (the URL fragment names a .vc-overlay), or null.
  function openOverlay() {
    var id = location.hash.slice(1);
    if (!id) return null;
    var el = document.getElementById(id);
    return el && el.classList.contains("vc-overlay") ? el : null;
  }

  function sync() {
    var overlay = openOverlay();
    if (overlay) {
      document.body.classList.add("vc-overlay-scroll-lock");
      var panel = overlay.querySelector(".vc-overlay-panel");
      if (panel && !panel.contains(document.activeElement)) {
        lastFocus = document.activeElement;
        var focusable = panel.querySelector(
          "a[href],button,input,textarea,select,[tabindex]"
        );
        var target = focusable || panel;
        if (target && target.focus) target.focus();
      }
    } else {
      document.body.classList.remove("vc-overlay-scroll-lock");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      lastFocus = null;
    }
  }

  function close() {
    if (!openOverlay()) return;
    if (history.pushState) {
      history.pushState("", document.title, location.pathname + location.search);
    } else {
      location.hash = "";
    }
    sync();
  }

  window.addEventListener("hashchange", sync);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.key === "Esc") close();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", sync);
  } else {
    sync();
  }
})();
