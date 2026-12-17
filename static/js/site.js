/* Colour-mode toggle and language choice. The initial mode and language are set in <head>. */
(function () {
  var root = document.documentElement;
  function save(key, value) { try { window.localStorage.setItem(key, value); } catch (e) { /* private mode: choice lasts for this page only */ } }
  function saved(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }

  var toggle = document.getElementById("theme-toggle");
  if (toggle) {
    var sync = function () { toggle.setAttribute("aria-pressed", root.getAttribute("data-mode") === "dark" ? "true" : "false"); };
    sync();
    toggle.addEventListener("click", function () {
      var next = root.getAttribute("data-mode") === "dark" ? "light" : "dark";
      root.setAttribute("data-mode", next);
      save("mode", next);
      sync();
    });
    // Follow the system setting live, until the visitor picks a mode themselves.
    if (window.matchMedia) {
      var media = window.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function (e) { if (!saved("mode")) { root.setAttribute("data-mode", e.matches ? "dark" : "light"); sync(); } };
      if (media.addEventListener) media.addEventListener("change", onChange); else if (media.addListener) media.addListener(onChange);
    }
  }

  // Lazy-loaded images (lozad) stay hidden until their real file has loaded. An image that is
  // ready before its block animates in simply moves in with the text; one that arrives after
  // (slow connection) fades in gently instead of popping. Without JavaScript nothing is hidden.
  root.classList.add("img-fade");
  function reveal(img) {
    var src = img.currentSrc || img.src || "";
    if (!src || src.indexOf("data:") === 0) return;
    var block = img.closest ? img.closest(".rad-fade-down, .rad-fade-in") : null;
    if (!block || block.classList.contains("rad-animate")) img.classList.add("is-late");
    img.classList.add("is-loaded");
  }
  function onImage(e) {
    var img = e.target;
    if (img && img.tagName === "IMG" && img.classList.contains("lozad")) {
      if (e.type === "error") img.classList.add("is-loaded"); else reveal(img);
    }
  }
  document.addEventListener("load", onImage, true);
  document.addEventListener("error", onImage, true);
  var lazy = document.querySelectorAll("img.lozad");
  for (var j = 0; j < lazy.length; j++) {
    if (lazy[j].complete && lazy[j].naturalWidth > 0) reveal(lazy[j]);
  }

  // E-mail address and form endpoint are stored encoded in the HTML (params.protection.hideEmail)
  // and only put together here, in the visitor's browser.
  function decode(v) { try { return window.atob(v); } catch (e) { return ""; } }
  var mails = document.querySelectorAll("a.js-email[data-e]");
  for (var k = 0; k < mails.length; k++) {
    var address = decode(mails[k].getAttribute("data-e"));
    if (address) { mails[k].href = "mailto:" + address; mails[k].textContent = address; }
  }
  var forms = document.querySelectorAll("form[data-action]");
  for (var f = 0; f < forms.length; f++) {
    var action = decode(forms[f].getAttribute("data-action"));
    if (action) forms[f].setAttribute("action", action);
  }

  // Back from the form service (?sent=1): show the confirmation and clean the address bar.
  if (/[?&]sent=1(&|$)/.test(window.location.search)) {
    var sent = document.querySelector(".contact__sent");
    if (sent) sent.hidden = false;
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
  }

  // Remember an explicit language choice so the browser-language redirect no longer applies.
  var links = document.querySelectorAll(".lang-switch a[data-lang]");
  for (var i = 0; i < links.length; i++) {
    links[i].addEventListener("click", function () { save("lang", this.getAttribute("data-lang")); });
  }
})();
