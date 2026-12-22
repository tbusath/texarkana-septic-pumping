/* Quote form UX: clear validation, instant sending feedback, native POST to FormSubmit as-is. */
(function () {
  "use strict";
  var forms = document.querySelectorAll("form[data-quote-form]");
  Array.prototype.forEach.call(forms, function (form) {
    var btn = form.querySelector('button[type="submit"]');
    var label = btn ? btn.querySelector(".btn-label") : null;
    var status = form.querySelector(".form-status");
    var originalLabel = label ? label.textContent : "";
    // Use custom validation UI when JS is available; without JS the browser validates natively.
    form.setAttribute("novalidate", "novalidate");
    var slowTimer = null, verySlowTimer = null, sending = false;

    function setStatus(msg, kind) {
      if (!status) return;
      status.textContent = msg || "";
      status.hidden = !msg;
      status.className = "form-status" + (kind ? " is-" + kind : "");
    }

    function fieldName(el) {
      var lab = el.closest("label");
      var t = lab ? lab.childNodes[0].textContent : (el.name || "This field");
      return t.replace("*", "").trim();
    }

    function clearInvalid() {
      Array.prototype.forEach.call(form.querySelectorAll(".field-invalid"), function (el) {
        el.classList.remove("field-invalid");
        el.removeAttribute("aria-invalid");
      });
    }

    function resetButton() {
      sending = false;
      clearTimeout(slowTimer); clearTimeout(verySlowTimer);
      if (btn) { btn.disabled = false; btn.classList.remove("is-sending"); btn.removeAttribute("aria-busy"); }
      if (label) label.textContent = originalLabel;
    }

    form.addEventListener("input", function (e) {
      if (e.target.classList && e.target.classList.contains("field-invalid") && e.target.checkValidity()) {
        e.target.classList.remove("field-invalid");
        e.target.removeAttribute("aria-invalid");
      }
    });
    form.addEventListener("change", function (e) {
      if (e.target.classList && e.target.classList.contains("field-invalid") && e.target.checkValidity()) {
        e.target.classList.remove("field-invalid");
        e.target.removeAttribute("aria-invalid");
      }
    });

    // Native constraint validation blocks the submit event, so check on the button click / Enter key first.
    function showInvalid() {
      clearInvalid();
      var invalid = Array.prototype.filter.call(form.elements, function (el) {
        return el.willValidate && !el.checkValidity();
      });
      invalid.forEach(function (el) {
        el.classList.add("field-invalid");
        el.setAttribute("aria-invalid", "true");
      });
      var first = invalid[0];
      if (!first) return;
      setStatus("Please complete: " + invalid.map(fieldName).join(", ") + ".", "error");
      try { first.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (err) { first.scrollIntoView(); }
      setTimeout(function () {
        try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); }
        if (typeof first.reportValidity === "function") { try { first.reportValidity(); } catch (err) {} }
      }, 350);
    }

    if (btn) {
      btn.addEventListener("click", function (e) {
        if (!form.checkValidity()) { e.preventDefault(); showInvalid(); }
      });
    }
    form.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target && e.target.tagName !== "TEXTAREA" && !form.checkValidity()) {
        e.preventDefault(); showInvalid();
      }
    });

    form.addEventListener("submit", function (e) {
      if (sending) { e.preventDefault(); return; }
      clearInvalid();

      if (!form.checkValidity()) {
        e.preventDefault();
        showInvalid();
        return;
      }
      // Valid: let the browser do the normal POST to FormSubmit, but show feedback immediately.
      sending = true;
      if (btn) {
        btn.classList.add("is-sending");
        btn.setAttribute("aria-busy", "true");
        // Disable after the submit has been dispatched so the button still counts as the submitter.
        setTimeout(function () { if (sending && btn) btn.disabled = true; }, 0);
      }
      if (label) label.textContent = "Sending your request...";
      setStatus("Sending your request...", "info");
      slowTimer = setTimeout(function () {
        setStatus("Still sending. Our form service can take up to a minute to respond, so please keep this page open.", "info");
      }, 8000);
      verySlowTimer = setTimeout(function () {
        setStatus("This is taking longer than usual. If the page hasn't changed after a couple of minutes, check your connection and tap Send again.", "error");
        if (btn) btn.disabled = false;
        sending = false;
        if (label) label.textContent = originalLabel;
        if (btn) btn.classList.remove("is-sending");
      }, 60000);
    });

    // If the user comes back with the Back button, restore the form.
    window.addEventListener("pageshow", function (ev) {
      if (ev.persisted) { resetButton(); setStatus("", ""); }
    });
  });
})();
