/* Quote form UX: clear validation, async submit to Web3Forms, redirect on success, inline error on failure. */
(function () {
  "use strict";
  var ENDPOINT = "https://api.web3forms.com/submit";
  var TIMEOUT_MS = 15000;
  var forms = document.querySelectorAll("form[data-quote-form]");
  Array.prototype.forEach.call(forms, function (form) {
    var btn = form.querySelector('button[type="submit"]');
    var label = btn ? btn.querySelector(".btn-label") : null;
    var status = form.querySelector(".form-status");
    var originalLabel = label ? label.textContent : "";
    // Use custom validation UI when JS is available; without JS the browser validates natively.
    form.setAttribute("novalidate", "novalidate");
    var sending = false;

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
      if (btn) { btn.disabled = false; btn.classList.remove("is-sending"); btn.removeAttribute("aria-busy"); }
      if (label) label.textContent = originalLabel;
    }

    function fail(msg) {
      resetButton();
      setStatus(msg, "error");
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

    function thanksUrl() {
      var r = form.querySelector('input[name="redirect"]');
      return (r && r.value) ? r.value : "thanks.html";
    }

    form.addEventListener("submit", function (e) {
      if (sending) { e.preventDefault(); return; }
      clearInvalid();
      if (!form.checkValidity()) {
        e.preventDefault();
        showInvalid();
        return;
      }
      if (!window.fetch || !window.FormData || !window.AbortController) return; // fall back to native POST
      e.preventDefault();
      sending = true;
      if (btn) { btn.disabled = true; btn.classList.add("is-sending"); btn.setAttribute("aria-busy", "true"); }
      if (label) label.textContent = "Sending...";
      setStatus("Sending your request...", "info");

      var controller = new AbortController();
      var timedOut = false;
      var timer = setTimeout(function () { timedOut = true; controller.abort(); }, TIMEOUT_MS);
      var fd = new FormData(form);
      // The redirect field is only for the no-JS fallback; remove it so the AJAX call returns JSON.
      fd.delete("redirect");

      fetch(ENDPOINT, { method: "POST", body: fd, headers: { "Accept": "application/json" }, signal: controller.signal })
        .then(function (res) {
          // Web3Forms returns JSON for JSON bodies, but an HTML page for multipart FormData.
          // Parse JSON when possible; otherwise fall back to the HTTP status (200 = delivered).
          return res.text().then(function (text) {
            var data = null;
            try { data = JSON.parse(text); } catch (err) { data = null; }
            return { ok: res.ok, data: data };
          });
        })
        .then(function (r) {
          clearTimeout(timer);
          var succeeded = r.ok && (r.data ? r.data.success === true : true);
          if (succeeded) {
            setStatus("Sent! Taking you to the confirmation page...", "info");
            window.location.href = thanksUrl();
          } else {
            fail("Sorry, your request could not be sent" + (r.data && r.data.message && typeof r.data.message === "string" ? " (" + r.data.message + ")" : "") + ". Please check your details and tap Send again.");
          }
        })
        .catch(function () {
          clearTimeout(timer);
          fail(timedOut
            ? "Sorry, sending timed out. Please check your connection and tap Send again."
            : "Sorry, your request could not be sent because of a network error. Please check your connection and tap Send again.");
        });
    });

    // If the user comes back with the Back button, restore the form.
    window.addEventListener("pageshow", function (ev) {
      if (ev.persisted) { resetButton(); setStatus("", ""); }
    });
  });
})();
