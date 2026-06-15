/*!
 * runtime/forms.js — Phase F2 (conditional fields) + F3 (multi-step wizard)
 *
 * F2 — conditional fields: shows/hides form fields whose visibility depends on
 * another field's value. Each conditional field wrapper carries:
 *   data-form-cond            (marker)
 *   data-form-cond-field="<controlling field name>"
 *   data-form-cond-value="<value the controlling field must equal>"
 * The server renders ALL fields visible (fail-open), so JS-off ⇒ the whole form
 * still works. When the runtime decides a field is hidden it sets inline
 * `display:none` AND disables the field's inputs so they neither submit nor
 * block native `required` validation. Re-evaluated on every input/change.
 *
 * F3 — multi-step: a form marked `data-form-multistep` holds step containers
 *   data-form-step="<0-based index>"
 * plus runtime-only nav buttons (`data-form-prev` / `data-form-next`, rendered
 * `hidden`), a real submit (`data-form-submit`), and progress dots
 * (`data-form-step-dot`). The runtime shows one step at a time, validates the
 * current step before advancing, and reveals the nav. With JS off every step is
 * visible and the single submit posts the whole form — so it degrades cleanly.
 * The two systems compose: step visibility toggles the STEP CONTAINER, condition
 * visibility toggles the inner FIELD wrapper, so they never fight.
 *
 * Zero dependencies, no framework.
 */
(function () {
  "use strict";

  function escapeName(name) {
    return String(name).replace(/["\\]/g, "\\$&");
  }

  // The current value of the controlling field within this form.
  function controllingValue(form, name) {
    var els = form.querySelectorAll('[name="' + escapeName(name) + '"]');
    if (!els.length) return "";
    var radios = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.type === "radio") {
        radios.push(el);
        continue;
      }
      if (el.type === "checkbox") return el.checked ? el.value || "on" : "";
      return el.value != null ? String(el.value) : "";
    }
    for (var j = 0; j < radios.length; j++) {
      if (radios[j].checked) return radios[j].value;
    }
    return "";
  }

  // --- F2: conditional fields ------------------------------------------------
  function applyConditions(form) {
    var conds = form.querySelectorAll("[data-form-cond]");
    for (var i = 0; i < conds.length; i++) {
      var wrap = conds[i];
      var field = wrap.getAttribute("data-form-cond-field") || "";
      var target = wrap.getAttribute("data-form-cond-value") || "";
      var show = field ? controllingValue(form, field) === target : true;
      wrap.style.display = show ? "" : "none";
      var inputs = wrap.querySelectorAll("input, select, textarea");
      for (var k = 0; k < inputs.length; k++) {
        inputs[k].disabled = !show;
      }
    }
  }

  // --- F3: multi-step wizard -------------------------------------------------
  function setupSteps(form) {
    var steps = form.querySelectorAll("[data-form-step]");
    if (steps.length < 2) return;
    var prev = form.querySelector("[data-form-prev]");
    var next = form.querySelector("[data-form-next]");
    var submit = form.querySelector("[data-form-submit]");
    var dots = form.querySelectorAll("[data-form-step-dot]");
    var current = 0;
    var last = steps.length - 1;

    function show(index) {
      current = index < 0 ? 0 : index > last ? last : index;
      for (var i = 0; i < steps.length; i++) {
        steps[i].style.display = i === current ? "" : "none";
      }
      for (var d = 0; d < dots.length; d++) {
        if (d === current) dots[d].setAttribute("data-form-active", "");
        else dots[d].removeAttribute("data-form-active");
      }
      if (prev) prev.hidden = current === 0;
      if (next) next.hidden = current === last;
      if (submit) submit.hidden = current !== last;
    }

    // Validate the visible step's enabled controls before advancing.
    function stepValid() {
      var controls = steps[current].querySelectorAll("input, select, textarea");
      for (var i = 0; i < controls.length; i++) {
        var c = controls[i];
        if (c.disabled) continue;
        if (typeof c.checkValidity === "function" && !c.checkValidity()) {
          if (typeof c.reportValidity === "function") c.reportValidity();
          return false;
        }
      }
      return true;
    }

    if (prev) {
      prev.addEventListener("click", function () {
        show(current - 1);
      });
    }
    if (next) {
      next.addEventListener("click", function () {
        if (stepValid()) show(current + 1);
      });
    }
    // Enter key (or any submit) on a non-final step advances instead of posting.
    form.addEventListener("submit", function (e) {
      if (current < last) {
        e.preventDefault();
        if (stepValid()) show(current + 1);
      }
    });

    show(0);
  }

  function init() {
    var forms = document.querySelectorAll('form[data-widget="form"]');
    for (var i = 0; i < forms.length; i++) {
      (function (form) {
        applyConditions(form);
        form.addEventListener("input", function () {
          applyConditions(form);
        });
        form.addEventListener("change", function () {
          applyConditions(form);
        });
        if (form.hasAttribute("data-form-multistep")) setupSteps(form);
      })(forms[i]);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
