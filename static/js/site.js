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
  // The top of "About" (the photo) already shows under the hero on first load: start its entrance
  // animation as soon as the page has loaded, instead of waiting for the visitor to scroll.
  var startAbout = function () {
    var about = document.getElementById("about");
    if (!about) return;
    var nodes = about.querySelectorAll(".rad-waiting:not(.rad-animate)");
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].style.animationDelay = (0.1 + 0.2 * i) + "s";
      nodes[i].classList.add("rad-animate");
    }
  };
  if (document.readyState === "complete") startAbout();
  else window.addEventListener("load", startAbout);

  var lazy = document.querySelectorAll("img.lozad");
  for (var j = 0; j < lazy.length; j++) {
    if (lazy[j].complete && lazy[j].naturalWidth > 0) reveal(lazy[j]);
  }

  // E-mail address and form endpoint are stored encoded in the HTML (params.protection.hideEmail)
  // and only put together here, in the visitor's browser.
  function decode(v) { try { return window.atob(v); } catch (e) { return ""; } }
  function revealContacts(scope) {
    var mails = scope.querySelectorAll("a.js-email[data-e]");
    for (var k = 0; k < mails.length; k++) {
      var address = decode(mails[k].getAttribute("data-e"));
      if (address) { mails[k].href = "mailto:" + address; mails[k].textContent = address; }
    }
    var forms = scope.querySelectorAll("form[data-action]");
    for (var f = 0; f < forms.length; f++) {
      var action = decode(forms[f].getAttribute("data-action"));
      if (action) forms[f].setAttribute("action", action);
    }
  }
  revealContacts(document);

  // Back from the form service (?sent=1): show the confirmation and clean the address bar.
  if (/[?&]sent=1(&|$)/.test(window.location.search)) {
    var sent = document.querySelector(".contact__sent");
    if (sent) sent.hidden = false;
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
  }

  // Contact form sent in the background (Web3Forms answers in JSON): the visitor stays on the page
  // and sees the confirmation, or an error message with the form kept as typed. Without fetch the
  // form posts normally and Web3Forms sends the visitor back with ?sent=1.
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (!form || !window.fetch || !window.FormData || !/api\.web3forms\.com/.test(form.action)) return;
    e.preventDefault();
    if (form.getAttribute("aria-busy") === "true") return;
    var box = form.parentNode;
    var sent = box.querySelector(".contact__sent"), failed = box.querySelector(".contact__error");
    var button = form.querySelector('button[type="submit"]');
    var label = button ? button.innerHTML : "";
    if (sent) sent.hidden = true;
    if (failed) failed.hidden = true;
    form.setAttribute("aria-busy", "true");
    if (button) { button.disabled = true; if (button.getAttribute("data-sending")) button.textContent = button.getAttribute("data-sending"); }
    var data = new FormData(form);
    data.delete("redirect");
    function done(ok) {
      form.removeAttribute("aria-busy");
      if (button) { button.disabled = false; button.innerHTML = label; }
      var note = ok ? sent : failed;
      if (ok) form.reset();
      if (note) {
        note.hidden = false;
        if (note.getBoundingClientRect().top < 60) note.scrollIntoView({ block: "center" });
      }
    }
    window.fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: data })
      .then(function (r) { return r.json().catch(function () { return { success: false }; }); })
      .then(function (json) { done(!!(json && json.success)); })
      .catch(function () { done(false); });
  });

  // Language switch without reloading: fetch the other language's page and swap the content in
  // place, keeping the scroll position, colour mode and header. Each language is still a real page
  // (for search engines, shared links and the back button). Any failure falls back to a normal load.
  var pages = {};
  function getPage(url) {
    if (!pages[url]) {
      pages[url] = window.fetch(url, { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      }).then(function (html) { return new DOMParser().parseFromString(html, "text/html"); });
      pages[url].catch(function () { delete pages[url]; });
    }
    return pages[url];
  }
  function contentBlocks(doc) {
    return Array.prototype.filter.call(doc.body.children, function (el) {
      return el.tagName !== "SCRIPT" && el.tagName !== "HEADER";
    });
  }
  function copyAttr(doc, selector, attr) {
    var from = doc.querySelector(selector), to = document.querySelector(selector);
    if (from && to) to.setAttribute(attr, from.getAttribute(attr));
  }
  var swapTo = function (url, push) {
    return getPage(url).then(function (doc) {
      var oldBlocks = contentBlocks(document), newBlocks = contentBlocks(doc);
      var header = document.getElementById("header"), newHeader = doc.getElementById("header");
      if (!header || !newHeader || oldBlocks.length !== newBlocks.length) throw new Error("layout");
      // Address first: relative links and images in the new content resolve against it.
      if (push) window.history.pushState({ lang: doc.documentElement.getAttribute("lang") }, "", url);

      // Remember which block is at the top of the screen, and where, to land at the same place.
      var top = header.getBoundingClientRect().height, anchor = 0, offset = 0;
      for (var i = 0; i < oldBlocks.length; i++) {
        var r = oldBlocks[i].getBoundingClientRect();
        if (r.bottom > top) { anchor = i; offset = r.top; break; }
      }

      // Header: menu, language switch, brand link and toggle label (the header element itself stays).
      var swaps = ["#navbarSupportedContent", ".lang-switch"];
      for (var h = 0; h < swaps.length; h++) {
        var a = header.querySelector(swaps[h]), b = newHeader.querySelector(swaps[h]);
        if (a && b) a.innerHTML = b.innerHTML;
      }
      copyAttr(doc, ".navbar-brand", "href");
      copyAttr(doc, "#theme-toggle", "aria-label");
      copyAttr(doc, "#theme-toggle", "title");

      // Content: new blocks shown as they are, without replaying the entrance animations.
      for (var n = 0; n < newBlocks.length; n++) {
        var block = document.importNode(newBlocks[n], true);
        var animated = [block].concat(Array.prototype.slice.call(block.querySelectorAll("[class*='rad-']")));
        for (var m = 0; m < animated.length; m++) {
          animated[m].classList.remove("rad-fade-down", "rad-fade-in", "rad-fade-in-long", "rad-scale-down", "rad-waiting", "rad-animate");
        }
        var imgs = block.querySelectorAll("img.lozad[data-src]");
        for (var q = 0; q < imgs.length; q++) {
          if (imgs[q].getAttribute("data-srcset")) imgs[q].setAttribute("srcset", imgs[q].getAttribute("data-srcset"));
          imgs[q].setAttribute("src", imgs[q].getAttribute("data-src"));
          imgs[q].setAttribute("data-loaded", "true");
          imgs[q].classList.add("is-loaded");
        }
        oldBlocks[n].parentNode.replaceChild(block, oldBlocks[n]);
      }
      revealContacts(document);

      // Page-level details: language, title, description and link-preview tags.
      root.setAttribute("lang", doc.documentElement.getAttribute("lang"));
      document.title = doc.title;
      var metas = ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]',
        'meta[property="og:url"]', 'meta[property="og:locale"]', 'meta[name="twitter:title"]', 'meta[name="twitter:description"]'];
      for (var t = 0; t < metas.length; t++) copyAttr(doc, metas[t], "content");
      copyAttr(doc, 'link[rel="canonical"]', "href");

      var target = contentBlocks(document)[anchor];
      if (target) window.scrollTo(0, window.pageYOffset + target.getBoundingClientRect().top - offset);
    });
  };

  var canSwap = !!(window.fetch && window.DOMParser && window.history && window.history.pushState && window.Promise);
  document.addEventListener("click", function (e) {
    var link = e.target.closest ? e.target.closest(".lang-switch a[data-lang]") : null;
    if (!link) return;
    // Remember an explicit choice, so the browser-language redirect no longer applies.
    save("lang", link.getAttribute("data-lang"));
    if (!canSwap || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    var url = link.href;
    swapTo(url, true).catch(function () { window.location.href = url; });
  });
  // Start fetching the other language as soon as the visitor shows interest in the switch.
  function prefetch(e) {
    var link = e.target.closest ? e.target.closest(".lang-switch a[data-lang]") : null;
    if (link && canSwap) getPage(link.href).catch(function () {});
  }
  document.addEventListener("pointerover", prefetch);
  document.addEventListener("focusin", prefetch);
  document.addEventListener("touchstart", prefetch, { passive: true });
  // Back and forward buttons: show the language of the address now in the bar. The language of an
  // address comes from the page's alternate links (the same list in every language).
  // Resolved once at load: after pushState, relative addresses would resolve against the new URL.
  var altPages = Array.prototype.map.call(document.querySelectorAll('link[rel="alternate"][data-lang]'), function (l) {
    return { lang: l.getAttribute("data-lang"), url: l.href.split("#")[0] };
  });
  function langOf(url) {
    var bare = String(url).split("#")[0].split("?")[0];
    for (var i = 0; i < altPages.length; i++) {
      if (altPages[i].url === bare) return altPages[i].lang;
    }
    return null;
  }
  var shownLang = langOf(window.location.href);
  var swapToBase = swapTo;
  swapTo = function (url, push) {
    return swapToBase(url, push).then(function () { shownLang = langOf(url) || shownLang; });
  };
  if (canSwap) {
    window.addEventListener("popstate", function () {
      var wanted = langOf(window.location.href);
      if (!wanted || wanted === shownLang) return;
      var url = window.location.href.split("#")[0];
      swapTo(url, false).catch(function () { window.location.reload(); });
    });
  }

  // Home links (brand, HOME in the menu and footer) point to the page itself: scroll back to the
  // top instead of reloading it. Without JavaScript they stay plain links to the home page.
  document.addEventListener("click", function (e) {
    var link = e.target.closest ? e.target.closest("a.js-top") : null;
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (link.pathname !== window.location.pathname) return;
    e.preventDefault();
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    if (window.location.hash && window.history.replaceState) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  });

  // Menu links scroll smoothly (theme's smooth-scroll). Images that load during the scroll make the
  // page longer, so the scroll can stop short of its section: once it stops, settle on the section.
  function settle(anchor, tries) {
    var margin = parseFloat(window.getComputedStyle(anchor).scrollMarginTop) || 0;
    var gap = anchor.getBoundingClientRect().top - margin;
    if (Math.abs(gap) <= 2 || tries <= 0) return;
    window.scrollTo({ top: window.pageYOffset + gap, behavior: "smooth" });
    window.setTimeout(function () { settle(anchor, tries - 1); }, 900);
  }
  document.addEventListener("scrollStop", function (e) {
    var anchor = e.detail && e.detail.anchor;
    if (anchor && anchor.getBoundingClientRect && anchor !== document.documentElement) {
      window.setTimeout(function () { settle(anchor, 3); }, 150);
    }
  });
})();

/* Mobile menu (below 1080px): opens and closes without jQuery or Bootstrap JS.
   Same classes as Bootstrap's collapse (collapse / collapsing / show), so the CSS is unchanged.
   Clicks are delegated to the document, so links swapped in by the language switch keep working. */
(function () {
  var DURATION = 350;
  var busy = false;

  function parts() {
    return { button: document.querySelector(".navbar-toggler"), menu: document.getElementById("navbarSupportedContent"), header: document.getElementById("header") };
  }

  function setOpen(open) {
    var p = parts();
    if (!p.button || !p.menu || busy) return;
    var isOpen = p.menu.classList.contains("show");
    if (open === isOpen) return;
    busy = true;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var targets = [p.menu, p.header];
    p.button.setAttribute("aria-expanded", open ? "true" : "false");
    p.button.classList.toggle("collapsed", !open);

    if (open) {
      targets.forEach(function (el) { el.classList.remove("collapse"); el.classList.add("collapsing"); el.style.height = "0px"; });
      var h = p.menu.scrollHeight;
      targets.forEach(function (el) { el.style.height = (el === p.menu ? h : el.scrollHeight) + "px"; });
    } else {
      targets.forEach(function (el) { el.style.height = el.getBoundingClientRect().height + "px"; });
      void p.menu.offsetHeight;
      targets.forEach(function (el) { el.classList.remove("collapse", "show"); el.classList.add("collapsing"); });
      void p.menu.offsetHeight;
      targets.forEach(function (el) { el.style.height = ""; });
    }

    window.setTimeout(function () {
      targets.forEach(function (el) {
        el.classList.remove("collapsing");
        el.classList.add("collapse");
        el.classList.toggle("show", open);
        el.style.height = "";
      });
      busy = false;
    }, reduce ? 0 : DURATION);
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    if (t.closest(".navbar-toggler")) {
      var menu = document.getElementById("navbarSupportedContent");
      setOpen(!(menu && menu.classList.contains("show")));
    } else if (t.closest("#navbarSupportedContent a.nav-link")) {
      setOpen(false);
    }
  });
})();
