/*!
 * runtime/conditions.js — Phase B3b
 *
 * Hides elements whose client-only visibility condition is not met against the
 * VISITOR's local clock. A target may carry:
 *   - data-cond-time="<from>-<to>" ("HH:MM" 24h; empty side = open bound; from>to
 *     is an overnight window), and/or
 *   - data-cond-days="0,6" — the weekdays (0=Sun … 6=Sat) it is visible on (M1.5).
 * Both must pass (AND). The server renders these visible (it cannot know the
 * visitor's timezone), so JS-off ⇒ content stays visible (fail-open, by design).
 * When the runtime decides a target fails it sets inline `display:none`
 * (overriding the `display:contents` wrapper); it re-checks each minute so the
 * element appears/disappears at the boundary without a reload.
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  function parseHHMM(value) {
    if (!value) return undefined;
    var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
    if (!m) return undefined;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  // Mirror of evaluateTimeOfDayWindow in conditions.ts (kept in lockstep).
  function inWindow(from, to, now) {
    if (from === undefined && to === undefined) return true;
    if (from === undefined) return now <= to;
    if (to === undefined) return now >= from;
    if (from <= to) return now >= from && now <= to;
    return now >= from || now <= to; // overnight
  }

  function inDays(raw, dow) {
    if (!raw) return true; // no day condition ⇒ pass
    var parts = raw.split(",");
    for (var i = 0; i < parts.length; i++) {
      if (Number(parts[i]) === dow) return true;
    }
    return false;
  }

  function evaluate(el) {
    var d = new Date();
    var visible = true;

    var timeRaw = el.getAttribute("data-cond-time");
    if (timeRaw) {
      var parts = timeRaw.split("-");
      var now = d.getHours() * 60 + d.getMinutes();
      visible = visible && inWindow(parseHHMM(parts[0]), parseHHMM(parts[1]), now);
    }
    if (visible) {
      visible = inDays(el.getAttribute("data-cond-days"), d.getDay());
    }
    el.style.display = visible ? "" : "none";
  }

  function tick() {
    var nodes = document.querySelectorAll("[data-cond-time],[data-cond-days]");
    for (var i = 0; i < nodes.length; i++) evaluate(nodes[i]);
  }

  function init() {
    tick();
    window.setInterval(tick, 60000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
