(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Reveal on scroll */
  var revealables = Array.prototype.slice.call(document.querySelectorAll(".rp-reveal"));
  if (revealables.length && "IntersectionObserver" in window && !reduce) {
    revealables.forEach(function (el) { el.classList.add("rp-pre"); });
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          ro.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    revealables.forEach(function (el) { ro.observe(el); });
    /* safety: nothing may stay hidden if intersection never fires */
    window.setTimeout(function () {
      revealables.forEach(function (el) { el.classList.add("is-in"); });
    }, 2500);
  }

  /* Headline numbers count up once, when they enter view */
  var counters = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));
  if (counters.length) {
    var settle = function (el) {
      el.textContent = parseFloat(el.dataset.count).toFixed(+(el.dataset.decimals || 0));
    };
    var run = function (el) {
      var target = parseFloat(el.dataset.count);
      var dec = +(el.dataset.decimals || 0);
      if (reduce) { settle(el); return; }
      var t0 = null;
      var dur = 1100;
      var step = function (ts) {
        if (t0 === null) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * e).toFixed(dec);
        if (p < 1) requestAnimationFrame(step); else settle(el);
      };
      requestAnimationFrame(step);
    };
    if ("IntersectionObserver" in window) {
      var co = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { run(en.target); co.unobserve(en.target); }
        });
      }, { threshold: 0.4 });
      counters.forEach(function (el) { co.observe(el); });
      window.setTimeout(function () { counters.forEach(settle); }, 2600);
    } else {
      counters.forEach(settle);
    }
  }

  /* Publication filter + search */
  var list = document.getElementById("rp-list");
  if (list) {
    var cards = Array.prototype.slice.call(list.querySelectorAll(".paper-card"));
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".rp-tab"));
    var input = document.getElementById("rp-search");
    var count = document.getElementById("rp-count");
    var empty = document.getElementById("rp-empty");
    var filter = "all";

    tabs.forEach(function (tab) {
      var key = tab.dataset.filter;
      var n = key === "all" ? cards.length : cards.filter(function (c) { return c.dataset.topic === key; }).length;
      var b = tab.querySelector("b");
      if (b) b.textContent = n;
      tab.addEventListener("click", function () {
        filter = key;
        tabs.forEach(function (t) { t.setAttribute("aria-pressed", String(t === tab)); });
        apply();
      });
    });

    function apply() {
      var q = input ? input.value.trim().toLowerCase() : "";
      var shown = 0;
      cards.forEach(function (c) {
        var okTopic = filter === "all" || c.dataset.topic === filter;
        var okQuery = !q || (c.dataset.search || "").indexOf(q) !== -1;
        var show = okTopic && okQuery;
        c.hidden = !show;
        if (show) shown++;
      });
      if (count) count.textContent = shown + " / " + cards.length + " papers";
      if (empty) empty.hidden = shown !== 0;
    }

    if (input) input.addEventListener("input", apply);
    apply();
  }

  /* Paper page scrollspy */
  var toc = document.querySelector(".paper-toc");
  if (toc && "IntersectionObserver" in window) {
    var links = Array.prototype.slice.call(toc.querySelectorAll("a"));
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var sections = Array.prototype.slice.call(document.querySelectorAll(".paper-body section[id]"));
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && map[e.target.id]) {
          links.forEach(function (a) { a.classList.remove("is-active"); });
          map[e.target.id].classList.add("is-active");
        }
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* MathJax typesets after the browser's initial anchor jump and shifts layout;
     re-align hash targets once typesetting settles. */
  function alignHash() {
    if (!location.hash) return;
    var el = document.getElementById(location.hash.slice(1));
    if (el) el.scrollIntoView({ block: "start", behavior: "auto" });
  }
  var mathPending = window.MathJax && window.MathJax.startup && window.MathJax.startup.promise;
  if (mathPending) {
    mathPending.then(function () { window.setTimeout(alignHash, 60); });
    window.addEventListener("hashchange", function () {
      mathPending.then(function () { window.setTimeout(alignHash, 60); });
    });
  }

  /* BibTeX copy */
  Array.prototype.slice.call(document.querySelectorAll(".rp-copy")).forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = btn.dataset.copy ? document.getElementById(btn.dataset.copy) : null;
      var text = btn.dataset.copyValue || (target ? target.textContent : "");
      if (!text) return;
      function done() {
        btn.classList.add("is-done");
        var old = btn.textContent;
        btn.textContent = "Copied";
        window.setTimeout(function () {
          btn.classList.remove("is-done");
          btn.textContent = old;
        }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(); });
      } else {
        fallback();
      }
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { /* noop */ }
        document.body.removeChild(ta);
      }
    });
  });

  /* Figure lightbox */
  var zoomables = Array.prototype.slice.call(document.querySelectorAll("img[data-zoom]"));
  if (zoomables.length) {
    var box = document.createElement("div");
    box.className = "rp-lightbox";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Enlarged figure");
    var big = document.createElement("img");
    var cap = document.createElement("p");
    cap.className = "rp-lightbox__cap";
    var close = document.createElement("button");
    close.className = "rp-lightbox__close";
    close.type = "button";
    close.setAttribute("aria-label", "Close enlarged figure");
    close.textContent = "✕";
    box.appendChild(big);
    box.appendChild(cap);
    box.appendChild(close);
    document.body.appendChild(box);

    function shut() {
      box.hidden = true;
      document.body.style.overflow = "";
    }
    function open(img) {
      big.src = img.currentSrc || img.src;
      big.alt = img.alt || "";
      var fig = img.closest("figure");
      var fc = fig ? fig.querySelector("figcaption") : null;
      cap.textContent = fc ? fc.textContent : (img.alt || "");
      box.hidden = false;
      document.body.style.overflow = "hidden";
      close.focus();
    }
    zoomables.forEach(function (img) {
      img.addEventListener("click", function () { open(img); });
    });
    box.addEventListener("click", function (e) { if (e.target === box || e.target === big) shut(); });
    close.addEventListener("click", shut);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !box.hidden) shut();
    });
  }

  /* Back to top */
  if (document.querySelector(".rp-hero, .paper-hero, .pg-hero")) {
    var top = document.createElement("button");
    top.className = "rp-top";
    top.type = "button";
    top.setAttribute("aria-label", "Back to top");
    top.textContent = "↑";
    document.body.appendChild(top);
    window.addEventListener("scroll", function () {
      top.classList.toggle("is-on", window.scrollY > 620);
    }, { passive: true });
    top.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  }
})();