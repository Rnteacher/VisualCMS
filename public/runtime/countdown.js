/*!
 * runtime/countdown.js — Phase W2
 *
 * Ticks every `[data-countdown-target]` widget once a second, reproducing the
 * server's time-remaining breakdown. Updates each `[data-countdown-unit]` span;
 * on completion it hides the units block and reveals the `[data-countdown-ended]`
 * message. Dependency-free. With JS disabled the SSR snapshot simply stays put.
 */
(function () {
  "use strict";

  function parts(targetMs, nowMs) {
    var ended = !isFinite(targetMs) || targetMs <= nowMs;
    var diff = ended ? 0 : targetMs - nowMs;
    var days = Math.floor(diff / 86400000);
    diff -= days * 86400000;
    var hours = Math.floor(diff / 3600000);
    diff -= hours * 3600000;
    var minutes = Math.floor(diff / 60000);
    diff -= minutes * 60000;
    var seconds = Math.floor(diff / 1000);
    return { days: days, hours: hours, minutes: minutes, seconds: seconds, ended: ended };
  }

  function pad(n) {
    n = Math.max(0, Math.floor(n));
    return n < 10 ? "0" + n : "" + n;
  }

  function tick(el) {
    var targetMs = Date.parse(el.getAttribute("data-countdown-target"));
    if (isNaN(targetMs)) return true; // nothing to do; stop
    var p = parts(targetMs, Date.now());
    var units = el.querySelector("[data-countdown-units]");
    var ended = el.querySelector("[data-countdown-ended]");

    if (p.ended) {
      if (units) units.hidden = true;
      if (ended) ended.hidden = false;
      return true; // done — caller stops ticking this element
    }

    if (units) units.hidden = false;
    if (ended) ended.hidden = true;
    var spans = el.querySelectorAll("[data-countdown-unit]");
    for (var i = 0; i < spans.length; i++) {
      var key = spans[i].getAttribute("data-countdown-unit");
      if (key in p) spans[i].textContent = pad(p[key]);
    }
    return false;
  }

  function init() {
    var nodes = document.querySelectorAll("[data-countdown-target]");
    if (!nodes.length) return;
    var live = [];
    for (var i = 0; i < nodes.length; i++) {
      if (!tick(nodes[i])) live.push(nodes[i]);
    }
    if (!live.length) return;
    var timer = setInterval(function () {
      for (var j = live.length - 1; j >= 0; j--) {
        if (tick(live[j])) live.splice(j, 1);
      }
      if (!live.length) clearInterval(timer);
    }, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
