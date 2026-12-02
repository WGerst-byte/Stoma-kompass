/* =========================================================
   StomaKompass – App-Logik
   Vanilla JS, keine Abhängigkeiten, offline-fähig.
   ========================================================= */
(function () {
  "use strict";

  const DATA = window.STOMA_DATA || {};
  const LANGS = ["de", "en", "tr", "hr"].filter(function (code) { return !!DATA[code]; });
  const ROUTES = ["start", "care", "nutrition", "skin", "daily", "emergency", "sources"];
  const LS = {
    lang: "sk.lang.v1",
    stoma: "sk.stoma.v1",
    travel: "sk.travel.v1",
    card: "sk.card.v1",
    water: "sk.water.v1"
  };
  const PHRASE_LANGS = ["de", "en", "tr", "hr"];
  const NAV = [
    { route: "start", key: "home", icon: "home" },
    { route: "care", key: "care", icon: "care" },
    { route: "nutrition", key: "nutrition", icon: "nutrition" },
    { route: "skin", key: "skin", icon: "skin" },
    { route: "daily", key: "daily", icon: "daily" },
    { route: "emergency", key: "emergency", icon: "emergency" }
  ];
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const reduceMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escAttr(value) { return esc(value).replace(/\n/g, "&#10;"); }
  function icon(name, cls) {
    return '<svg class="icon ' + (cls || "") + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }
  function list(items, cls) {
    return '<ul class="' + (cls || "check-list") + '">' + (items || []).map(function (i) {
      return "<li>" + esc(i) + "</li>";
    }).join("") + "</ul>";
  }
  function setText(id, text) {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  }
  function setHTML(id, html) {
    const node = document.getElementById(id);
    if (node) node.innerHTML = html;
  }
  function safeArray(value) { return Array.isArray(value) ? value : []; }
  function loadJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }
  function localDate() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function detectLang() {
    const saved = localStorage.getItem(LS.lang);
    if (saved && DATA[saved]) return saved;
    const requested = new URLSearchParams(location.search).get("lang");
    if (requested && DATA[requested.toLowerCase()]) return requested.toLowerCase();
    return "de";
  }
  function parseRoute() {
    const match = String(location.hash || "").match(/^#\/([a-z-]+)/);
    const route = match ? match[1] : "start";
    return ROUTES.indexOf(route) !== -1 ? route : "start";
  }
  function getD() { return DATA[state.lang] || DATA.de; }
  function stomaName(type) {
    const d = getD();
    return type && d.stoma[type] ? d.stoma[type].name : d.ui.filter.all;
  }
  function typeTag(types) {
    if (!types || types.indexOf("all") !== -1 || state.stoma !== "all") return "";
    return '<span class="type-tag">' + types.map(function (t) { return esc(stomaName(t)); }).join(" / ") + "</span>";
  }

  const state = {
    lang: detectLang(),
    stoma: (function () {
      const s = localStorage.getItem(LS.stoma);
      return ["all", "ileo", "colo", "uro"].indexOf(s) !== -1 ? s : "all";
    })(),
    route: "start",
    emergency: new Set(),
    travel: new Set(safeArray(loadJSON(LS.travel, []))),
    card: loadJSON(LS.card, {}),
    water: (function () {
      const w = loadJSON(LS.water, null);
      if (w && w.date === localDate() && Number.isFinite(w.count)) return { date: w.date, count: Math.max(0, Math.min(8, w.count)) };
      return { date: localDate(), count: 0 };
    })(),
    installPrompt: null,
    waitingWorker: null,
  };

  /* ---------------------------------------------------------
     Shell
     --------------------------------------------------------- */
  function renderShell() {
    const d = getD();
    document.documentElement.lang = d.code;
    document.documentElement.dir = d.dir;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", d.home.lead);

    setText("skip-link", d.ui.skip);
    setText("brand-tag", d.ui.tagline);
    setText("footer-tag", d.ui.tagline);
    setText("menu-label", d.ui.menu);
    setText("mobile-sources", d.ui.nav.sources);
    setText("filter-label-text", d.ui.filter.label);
    setText("filter-state", state.stoma === "all" ? "" : stomaName(state.stoma));
    setText("fab-label", d.ui.nav.emergency);
    setText("footer-disclaimer", d.ui.common.disclaimerShort);
    setText("footer-note", d.ui.common.footerNote);
    setText("footer-version", d.ui.common.version);
    setText("footer-nav-title", d.ui.common.navigation);
    setText("footer-service-title", d.ui.common.footerService);
    setText("footer-sources", d.sources.title);
    setText("footer-access", d.sources.accessTitle || "Barrierefreiheit");
    setText("footer-privacy", d.sources.privacyTitle || "Datenschutz");
    setText("footer-emergency", d.ui.nav.emergency);
    setText("footer-privacy-note", d.ui.common.noTracking);
    setText("footer-access-note", "WCAG 2.1 AA");
    setText("offline-text", d.ui.common.offline);
    setText("update-text", d.ui.common.updateReady);
    setText("lang-panel-title", d.ui.languageChoose);
    setText("mobile-sources", d.ui.nav.sources);
    setText("install-title", d.ui.common.installTitle);
    const fab = document.getElementById("emergency-fab");
    if (fab) fab.setAttribute("aria-label", d.ui.nav.emergency + " – " + d.emergency.title);

    // Navigation
    const navHTML = NAV.map(function (item) {
      const extra = item.route === "emergency" ? " nav-link--emergency" : "";
      return '<li><a class="nav-link' + extra + '" href="#/' + item.route + '" data-route="' + item.route + '">' +
        icon(item.icon) + '<span>' + esc(d.ui.nav[item.key]) + "</span></a></li>";
    }).join("");
    setHTML("desktop-links", navHTML);
    const mobileHTML = NAV.concat([{ route: "sources", key: "sources", icon: "book" }]).map(function (item) {
      return '<a class="mobile-nav__link" href="#/' + item.route + '" data-route="' + item.route + '">' +
        icon(item.icon) + "<span>" + esc(d.ui.nav[item.key]) + "</span></a>";
    }).join("");
    setHTML("mobile-links", mobileHTML);
    setHTML("footer-links", NAV.map(function (item) {
      return '<li><a href="#/' + item.route + '" data-route="' + item.route + '">' + esc(d.ui.nav[item.key]) + "</a></li>";
    }).join(""));

    // Filter labels
    $$("[data-filter-long]").forEach(function (node) {
      node.textContent = node.dataset.filterLong === "all" ? d.ui.filter.all : d.stoma[node.dataset.filterLong].name;
    });
    $$("[data-filter-short]").forEach(function (node) {
      node.textContent = d.ui.filter.short[node.dataset.filterShort];
    });
    $$(".install-label").forEach(function (node) { node.textContent = d.ui.common.install; });
    const closeBtn = document.getElementById("install-close");
    if (closeBtn) closeBtn.setAttribute("aria-label", d.ui.close);
    const menuBtn = document.getElementById("menu-toggle");
    if (menuBtn) menuBtn.setAttribute("aria-label", d.ui.menu);
    const summary = document.getElementById("lang-summary");
    if (summary) summary.setAttribute("aria-label", d.ui.languageChoose + ": " + d.name);
    const current = document.getElementById("lang-current");
    if (current) current.textContent = d.name;
    const flag = document.getElementById("lang-flag");
    if (flag) { flag.src = "assets/icons/flag-" + d.flag + ".svg"; flag.alt = ""; }

    // Language list
    setHTML("lang-options", LANGS.map(function (code) {
      const ld = DATA[code];
      return '<button class="lang-option" type="button" data-lang="' + code + '" aria-current="' + (code === state.lang ? "true" : "false") + '">' +
        '<img class="flag" src="assets/icons/flag-' + ld.flag + '.svg" width="28" height="19" alt="">' +
        '<span class="lang-option__text"><strong>' + esc(ld.name) + "</strong><small>" + esc(ld.englishName) + "</small></span>" +
        (code === state.lang ? '<span class="check">' + icon("check") + "</span>" : "") + "</button>";
    }).join(""));
    const offline = document.getElementById("offline-text");
    if (offline) offline.textContent = d.ui.common.offline;
    const reload = document.getElementById("reload-app");
    if (reload) reload.textContent = d.ui.common.reload;
    const skip = document.getElementById("skip-link");
    if (skip) skip.textContent = d.ui.skip;
    const offlineBanner = document.getElementById("offline-banner");
    if (offlineBanner) offlineBanner.classList.toggle("is-visible", !navigator.onLine);
  }

  function updateNav() {
    $$("[data-route]").forEach(function (link) {
      if (link.dataset.route === state.route) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function renderRoute(focus) {
    const d = getD();
    state.route = parseRoute();
    const host = document.getElementById("view");
    if (!host) return;
    host.innerHTML = views[state.route]();
    applyFilter();
    updateNav();
    updateCheckResult();
    updateTravelProgress();
    updateWater();
    renderPrintCard();
    const titles = {
      start: d.ui.brand + " – " + d.ui.tagline,
      care: d.care.title, nutrition: d.nutrition.title, skin: d.skin.title,
      daily: d.daily.title, emergency: d.emergency.title, sources: d.sources.title
    };
    document.title = titles[state.route] || titles.start;
    const fab = document.getElementById("emergency-fab");
    if (fab) fab.hidden = state.route === "start";
    if (focus) {
      const h1 = host.querySelector("h1");
      if (h1) {
        h1.setAttribute("tabindex", "-1");
        try { h1.focus({ preventScroll: true }); } catch (e) { h1.focus(); }
      }
      window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    }
  }

  /* ---------------------------------------------------------
     Views
     --------------------------------------------------------- */
  const views = {};

  views.start = function () {
    const d = getD();
    const st = state.stoma;
    const tipType = st === "all" ? d.ui.filter.all : d.stoma[st].name;
    const tipText = st === "all" ? d.home.tipAll : d.home.tipByType[st];
    const art = '<svg viewBox="0 0 360 360" role="img" aria-label="' + escAttr(d.ui.brand + " – " + d.ui.tagline) + '">' +
      '<circle cx="180" cy="180" r="158" fill="#ffffff" opacity=".55"/>' +
      '<circle cx="180" cy="180" r="126" fill="none" stroke="#2e9c86" stroke-opacity=".22" stroke-width="2" stroke-dasharray="3 10"/>' +
      '<path d="M62 248c44-2 55-50 94-50 38 0 52 48 92 48 27 0 42-22 54-49" fill="none" stroke="#0f6259" stroke-width="9" stroke-linecap="round"/>' +
      '<circle cx="62" cy="248" r="10" fill="#e5a13a" stroke="#ffffff" stroke-width="4"/>' +
      '<g transform="translate(302 145)">' +
      '<circle r="38" fill="#ffffff" stroke="#cfe3d9" stroke-width="2"/>' +
      '<path d="M0-27c9 13 15 25 15 36 0 7-5 14-15 24-10-10-15-17-15-24 0-11 6-23 15-36Z" fill="#0f6259"/>' +
      '<path d="M0 33c-6-10-10-18-10-27 0-6 3-11 10-18 7 7 10 12 10 18 0 9-4 17-10 27Z" fill="#e5a13a"/>' +
      '<circle cy="6" r="7" fill="#ffffff"/></g>' +
      '<path d="M100 100c19-14 38-16 55-8-7 19-25 31-48 29-9-1-13-11-7-21Z" fill="#9ed8c4" opacity=".85"/>' +
      '<path d="M100 101c15 1 31 6 47 17" fill="none" stroke="#0b4f4a" stroke-width="3" stroke-linecap="round" opacity=".5"/>' +
      '<circle cx="244" cy="248" r="5" fill="#2e9c86"/><circle cx="258" cy="248" r="5" fill="#2e9c86" opacity=".55"/><circle cx="272" cy="248" r="5" fill="#2e9c86" opacity=".3"/>' +
      "</svg>";
    return '<div class="view">' +
      '<section class="hero" aria-labelledby="view-title">' +
        '<div class="hero__text">' +
          '<p class="eyebrow">' + esc(d.home.eyebrow) + "</p>" +
          '<h1 id="view-title">' + esc(d.home.title) + "</h1>" +
          '<p class="hero__lead">' + esc(d.home.lead) + "</p>" +
          '<div class="btn-row">' +
            '<button class="btn btn--primary" type="button" data-scroll="choose">' + icon("leaf") + esc(d.home.ctaChoose) + "</button>" +
            '<a class="btn btn--danger" href="#/emergency">' + icon("emergency") + esc(d.home.ctaEmergency) + "</a>" +
          "</div>" +
          '<p class="hero__note">' + icon("check") + "<span>" + esc(d.home.heroNote) + "</span></p>" +
        "</div>" +
        '<div class="hero__art" aria-hidden="true">' + art + "</div>" +
      "</section>" +

      '<section class="choose-band" id="choose" aria-labelledby="choose-title">' +
        '<div class="section-head"><h2 id="choose-title">' + esc(d.home.chooseTitle) + "</h2><p>" + esc(d.home.chooseLead) + "</p></div>" +
        '<div class="stoma-grid">' + ["ileo", "colo", "uro"].map(function (type) {
          const s = d.stoma[type];
          return '<button class="stoma-card" type="button" data-set-stoma="' + type + '" data-stoma-type="' + type + '" aria-pressed="' + (st === type) + '">' +
            '<span class="stoma-card__top"><span class="stoma-card__icon">' + icon(type) + "</span>" +
            '<span class="stoma-card__check" aria-hidden="true">' + icon("check") + esc(d.ui.filter.active) + "</span></span>" +
            '<span class="stoma-card__title">' + esc(s.name) + '</span><span class="stoma-card__short">' + esc(s.short) + "</span>" +
            '<span class="stoma-card__desc">' + esc(s.description) + "</span></button>";
        }).join("") + "</div>" +
        '<div class="choose-all"><button class="btn btn--secondary" type="button" data-set-stoma="all" aria-pressed="' + (st === "all") + '">' +
          icon("globe") + esc(d.home.chooseAll) + "</button>" +
          '<span class="choose-hint">' + icon("lock") + esc(d.home.chooseHint) + "</span></div>" +
      "</section>" +

      '<section aria-labelledby="quick-title">' +
        '<div class="section-head"><h2 id="quick-title">' + esc(d.home.quickTitle) + "</h2><p>" + esc(d.home.quickLead) + "</p></div>" +
        '<div class="quick-grid">' + d.home.cards.map(function (card) {
          const route = card.id === "care" ? "care" : card.id === "nutrition" ? "nutrition" : card.id === "skin" ? "skin" : card.id === "daily" ? "daily" : "emergency";
          const ic = card.id === "care" ? "care" : card.id === "nutrition" ? "nutrition" : card.id === "skin" ? "skin" : card.id === "daily" ? "daily" : "emergency";
          return '<a class="quick-card' + (card.id === "emergency" ? " quick-card--danger" : "") + '" href="#/' + route + '">' +
            '<span class="quick-card__icon">' + icon(ic) + "</span><div><h3>" + esc(card.title) + "</h3><p>" + esc(card.text) + "</p></div>" +
            '<span class="arrow">' + icon("arrow") + "</span></a>";
        }).join("") + "</div>" +
      "</section>" +

      '<section aria-labelledby="tip-title"><div class="tip-card">' +
        '<span class="tip-card__icon">' + icon("leaf") + "</span>" +
        '<div><span class="tip-card__type" id="home-tip-type">' + esc(tipType) + "</span>" +
        '<h2 id="tip-title">' + esc(d.home.tipTitle) + '</h2><p id="home-tip-text">' + esc(tipText) + "</p></div>" +
      "</div></section>" +

      '<section aria-labelledby="trust-title"><div class="section-head"><h2 id="trust-title">' + esc(d.home.trustTitle) + "</h2></div>" +
        '<div class="trust-grid">' + d.home.trust.map(function (t, i) {
          return '<div class="trust-item"><span class="trust-item__icon">' + icon(["check", "wifi-off", "globe"][i] || "check") + "</span><div><h3>" + esc(t.title) + "</h3><p>" + esc(t.text) + "</p></div></div>";
        }).join("") + "</div></section>" +

      '<section aria-labelledby="how-title"><div class="section-head"><h2 id="how-title">' + esc(d.home.howTitle) + "</h2></div>" +
        '<div class="how-grid">' + d.home.howSteps.map(function (step, i) {
          return '<div class="how-step"><span class="how-step__num">' + (i + 1) + "</span><h3>" + esc(step.title) + "</h3><p>" + esc(step.text) + "</p></div>";
        }).join("") + "</div></section>" +

      '<section aria-labelledby="faq-title"><div class="section-head"><h2 id="faq-title">' + esc(d.home.faqTitle) + "</h2></div>" +
        d.home.faq.map(function (f) {
          return '<details class="accordion"><summary>' + esc(f.q) + icon("plus", "summary-icon") + '</summary><div class="accordion__body"><p>' + esc(f.a) + "</p></div></details>";
        }).join("") + "</section>" +
    "</div>";
  };

  views.care = function () {
    const d = getD();
    return '<div class="view">' +
      '<header class="view-head"><p class="eyebrow">' + esc(d.ui.nav.care) + '</p><h1 id="view-title">' + esc(d.care.title) + '</h1><p class="lead">' + esc(d.care.lead) + "</p></header>" +
      '<div class="callout callout--info"><span class="callout__icon">' + icon("info") + "</span><div><h2>" + esc(d.ui.common.tip) + "</h2><p>" + esc(d.care.intro) + "</p></div></div>" +
      '<section class="card" aria-labelledby="prep-title"><h2 id="prep-title">' + esc(d.care.prepTitle) + "</h2>" + list(d.care.prep, "check-list") + "</section>" +
      '<section aria-labelledby="steps-title"><div class="section-head"><h2 id="steps-title">' + esc(d.care.stepsTitle) + "</h2></div>" +
        '<ol class="steps">' + d.care.steps.map(function (step) {
          return '<li class="step"><span class="step__num" aria-hidden="true"></span><div class="step__body"><h3>' + esc(step.title) + "</h3><p>" + esc(step.text) + "</p>" +
            (step.tip ? '<div class="step__tip">' + icon("leaf") + "<span>" + esc(step.tip) + "</span></div>" : "") + "</div></li>";
        }).join("") + "</ol></section>" +
      '<section aria-labelledby="systems-title"><div class="section-head"><h2 id="systems-title">' + esc(d.care.systemsTitle) + "</h2><p>" + esc(d.care.systemsLead) + "</p></div>" +
        '<div class="compare">' + ["one", "two"].map(function (key) {
          const s = d.care.systems[key];
          return '<article class="compare__card' + (key === "two" ? " compare__card--accent" : "") + '"><p class="compare__label">' + esc(s.label) + "</p><h3>" + esc(s.title) + "</h3>" +
            "<dl><dt>" + esc(d.ui.common.pros) + "</dt><dd><ul>" + s.pros.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></dd>" +
            "<dt>" + esc(d.ui.common.cons) + "</dt><dd><ul>" + s.cons.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></dd>" +
            "<dt>" + esc(d.ui.common.ideal) + "</dt><dd>" + esc(s.ideal) + "</dd></dl></article>";
        }).join("") + "</div></section>" +
      '<section aria-labelledby="products-title"><div class="section-head"><h2 id="products-title">' + esc(d.care.productsTitle) + "</h2></div>" +
        '<div class="product-grid">' + d.care.products.map(function (p, i) {
          return '<div class="product"><h3><span class="product__num">' + (i + 1) + "</span>" + esc(p.name) + "</h3><p>" + esc(p.text) + "</p></div>";
        }).join("") + "</div></section>" +
      '<section class="split" aria-labelledby="odor-title"><div class="card"><h2 id="odor-title">' + esc(d.care.odorTitle) + "</h2><p>" + esc(d.care.odorLead) + "</p>" +
        '<h3>' + esc(d.ui.common.causes) + '</h3>' + list(d.care.odorCauses, "check-list check-list--cross") + "</div>" +
        '<div class="card card--soft"><h3>' + esc(d.ui.common.tip) + "</h3>" + list(d.care.odorTips, "check-list") + "</div></section>" +
      '<div class="callout callout--warn"><span class="callout__icon">' + icon("warning") + '</span><div><h2>' + esc(d.care.mistakesTitle) + "</h2>" + list(d.care.mistakes, "check-list check-list--dot") + "</div></div>" +
      '<section class="card card--danger" aria-labelledby="care-when-title"><h2 id="care-when-title">' + esc(d.care.whenTitle) + "</h2>" + list(d.care.when, "check-list check-list--dot") + "</section>" +
      '<div class="cta-band"><div><h2>' + esc(d.ui.nav.skin) + '</h2><p>' + esc(d.skin.lead) + '</p></div><a class="btn btn--secondary" href="#/skin">' + icon("skin") + esc(d.ui.nav.skin) + "</a></div>" +
    "</div>";
  };

  views.nutrition = function () {
    const d = getD();
    const ruleIcons = ["care", "leaf", "water", "check", "file", "shield"];
    return '<div class="view">' +
      '<header class="view-head"><p class="eyebrow">' + esc(d.ui.nav.nutrition) + '</p><h1 id="view-title">' + esc(d.nutrition.title) + '</h1><p class="lead">' + esc(d.nutrition.lead) + "</p></header>" +
      '<div class="callout callout--info"><span class="callout__icon">' + icon("info") + "</span><div><h2>" + esc(d.ui.common.warning) + "</h2><p>" + esc(d.nutrition.intro) + "</p></div></div>" +
      '<section aria-labelledby="rules-title"><div class="section-head"><h2 id="rules-title">' + esc(d.nutrition.rulesTitle) + "</h2></div>" +
        '<div class="rule-grid">' + d.nutrition.rules.map(function (r, i) {
          return '<div class="rule"><span class="rule__icon">' + icon(ruleIcons[i] || "check") + "</span><div><h3>" + esc(r.title) + "</h3><p>" + esc(r.text) + "</p></div></div>";
        }).join("") + "</div></section>" +
      '<section class="hydration" aria-labelledby="hydration-title"><h2 id="hydration-title">' + icon("water") + " " + esc(d.nutrition.hydrationTitle) + "</h2><p>" + esc(d.nutrition.hydrationLead) + "</p>" +
        '<div class="hydration__grid">' + ["ileo", "colo", "uro"].map(function (type) {
          const h = d.nutrition.hydrationByType[type];
          return '<div class="hydration__item" data-stoma="' + type + '"><strong>' + esc(d.stoma[type].name) + " · " + esc(h.amount) + "</strong><span>" + esc(d.stoma[type].short) + "</span><p>" + esc(h.text) + "</p></div>";
        }).join("") + "</div>" +
        '<div class="water-tracker"><div class="water-tracker__head"><strong>' + esc(d.nutrition.waterTitle) + "</strong><span>" + esc(d.nutrition.waterLead) + "</span></div>" +
          '<div class="glasses" id="water-glasses" role="img" aria-label="' + escAttr(d.nutrition.waterStatus.replace("{count}", state.water.count).replace("{goal}", 8)) + '"></div>' +
          '<div class="water-tracker__head"><span id="water-status" aria-live="polite">' + esc(d.nutrition.waterStatus.replace("{count}", state.water.count).replace("{goal}", 8)) + "</span>" +
          '<span class="btn-row" style="gap:.4rem"><button class="btn btn--small btn--primary" type="button" data-water="add">' + icon("water") + esc(d.nutrition.waterAdd) + '</button>' +
          '<button class="btn btn--small btn--secondary" type="button" data-water="reset">' + icon("reset") + esc(d.nutrition.waterReset) + "</button></span></div></div>" +
        '<div class="divider"></div><h3>' + esc(d.ui.common.tips) + "</h3>" + list(d.nutrition.hydrationTips, "check-list") + "</section>" +
      '<section aria-labelledby="type-title"><div class="section-head"><h2 id="type-title">' + esc(d.nutrition.typeTitle) + "</h2><p>" + esc(d.nutrition.typeLead) + "</p></div>" +
        ["ileo", "colo", "uro"].map(function (type) {
          const t = d.nutrition.types[type];
          return '<article class="type-block" data-stoma="' + type + '"><div class="type-block__head"><h3>' + esc(t.title) + "</h3><p>" + esc(t.intro) + "</p></div><div class=\"type-block__body\">" +
            '<div class="food-columns"><div class="food-box"><h4>' + icon("check") + " " + esc(d.ui.common.goodFor) + "</h4><ul>" + t.eat.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" +
            '<div class="food-box food-box--care"><h4>' + icon("warning") + " " + esc(d.ui.common.caution) + "</h4><ul>" + t.limit.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div></div>" +
            "<h4>" + esc(d.ui.common.practicalTips) + "</h4>" + list(t.tips, "check-list") +
            '<div class="callout callout--warn" style="margin-top:1rem"><span class="callout__icon">' + icon("warning") + "</span><div><p>" + esc(t.alert) + "</p></div></div>" +
          "</div></article>";
        }).join("") + "</section>" +
      '<section class="split" aria-labelledby="gas-title"><div class="card"><h2 id="gas-title">' + esc(d.nutrition.gasTitle) + "</h2><p>" + esc(d.nutrition.gasText) + "</p></div><div class=\"card card--soft\"><h3>" + esc(d.ui.common.tip) + "</h3>" + list(d.nutrition.gasList, "check-list") + "</div></section>" +
      '<section class="split" aria-labelledby="block-title"><div class="card card--danger"><h2 id="block-title">' + esc(d.nutrition.blockageTitle) + "</h2><p>" + esc(d.nutrition.blockageText) + "</p><h3>" + esc(d.ui.common.warningSigns) + "</h3>" + list(d.nutrition.blockageSigns, "check-list check-list--dot") + "</div>" +
        '<div class="card"><h3>' + esc(d.ui.common.do) + '</h3>' + list(d.nutrition.blockageDo, "check-list") + "<h3>" + esc(d.ui.common.dont) + "</h3>" + list(d.nutrition.blockageDont, "check-list check-list--cross") + "</div></section>" +
      '<section aria-labelledby="myths-title"><div class="section-head"><h2 id="myths-title">' + esc(d.nutrition.mythsTitle) + "</h2></div>" +
        d.nutrition.myths.map(function (m) { return '<details class="accordion"><summary>' + esc(m.q) + icon("plus", "summary-icon") + '</summary><div class="accordion__body"><p>' + esc(m.a) + "</p></div></details>"; }).join("") + "</section>" +
      '<section class="card" aria-labelledby="diary-title"><h2 id="diary-title">' + esc(d.nutrition.diaryTitle) + "</h2><p>" + esc(d.nutrition.diaryText) + "</p>" +
        '<div class="table-wrap" style="overflow-x:auto" tabindex="0" role="group" aria-label="' + escAttr(d.nutrition.diaryTitle) + '"><table class="cost-table"><thead><tr>' + d.nutrition.diaryCols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        '<tr><td>–</td><td>–</td><td>–</td><td>–</td></tr><tr><td>–</td><td>–</td><td>–</td><td>–</td></tr><tr><td>–</td><td>–</td><td>–</td><td>–</td></tr></tbody></table></div></section>' +
    "</div>";
  };

  views.skin = function () {
    const d = getD();
    return '<div class="view">' +
      '<header class="view-head"><p class="eyebrow">' + esc(d.ui.nav.skin) + '</p><h1 id="view-title">' + esc(d.skin.title) + '</h1><p class="lead">' + esc(d.skin.lead) + "</p></header>" +
      '<div class="callout callout--info"><span class="callout__icon">' + icon("info") + "</span><div><h2>" + esc(d.ui.common.tip) + "</h2><p>" + esc(d.skin.intro) + "</p></div></div>" +
      '<section aria-labelledby="healthy-title"><div class="section-head"><h2 id="healthy-title">' + esc(d.skin.healthyTitle) + "</h2></div>" +
        '<div class="grid grid--4">' + d.skin.healthySteps.map(function (s, i) {
          return '<div class="card card--flat"><span class="how-step__num">' + (i + 1) + "</span><h3>" + esc(s.title) + "</h3><p>" + esc(s.text) + "</p></div>";
        }).join("") + "</div></section>" +
      '<section aria-labelledby="problems-title"><div class="section-head"><h2 id="problems-title">' + esc(d.skin.problemsTitle) + "</h2><p>" + esc(d.skin.problemsLead) + "</p></div>" +
        d.skin.problems.map(function (p) {
          return '<details class="accordion"><summary>' + esc(p.name) + icon("plus", "summary-icon") + '</summary><div class="accordion__body">' +
            "<h3>" + esc(d.ui.common.signs) + "</h4>" + list(p.signs, "check-list check-list--dot") +
            "<h3>" + esc(d.ui.common.cause) + "</h4><p>" + esc(p.cause) + "</p>" +
            "<h3>" + esc(d.ui.common.action) + "</h4>" + list(p.action, "check-list") +
            '<div class="callout callout--warn" style="margin-top:.9rem"><span class="callout__icon">' + icon("warning") + "</span><div><h3>" + esc(d.ui.common.seePro) + "</h3><p>" + esc(p.seePro) + "</p></div></div>" +
          "</div></details>";
        }).join("") + "</section>" +
      '<section class="split" aria-labelledby="self-title"><div class="card"><h2 id="self-title">' + esc(d.skin.selfTitle) + "</h2>" + list(d.skin.self, "check-list") + "</div>" +
        '<div class="card card--danger"><h2>' + esc(d.skin.dontTitle) + "</h2>" + list(d.skin.dont, "check-list check-list--cross") + "</div></section>" +
      '<section class="card card--danger" aria-labelledby="skin-when-title"><h2 id="skin-when-title">' + esc(d.skin.whenTitle) + "</h2>" + list(d.skin.when, "check-list check-list--dot") + "</section>" +
      '<section class="card" aria-labelledby="pro-title"><h2 id="pro-title">' + esc(d.skin.proTitle) + "</h2><p>" + esc(d.skin.proText) + "</p>" +
        '<ol class="steps-mini">' + d.skin.proSteps.map(function (s, i) { return '<li><span class="steps-mini__num">' + (i + 1) + "</span><div><h3>" + esc(s) + "</h3></div></li>"; }).join("") + "</ol></section>" +
      '<div class="cta-band"><div><h2>' + esc(d.ui.nav.emergency) + '</h2><p>' + esc(d.emergency.lead) + '</p></div><a class="btn btn--secondary" href="#/emergency">' + icon("emergency") + esc(d.ui.nav.emergency) + "</a></div>" +
    "</div>";
  };

  views.daily = function () {
    const d = getD();
    return '<div class="view">' +
      '<header class="view-head"><p class="eyebrow">' + esc(d.ui.nav.daily) + '</p><h1 id="view-title">' + esc(d.daily.title) + '</h1><p class="lead">' + esc(d.daily.lead) + "</p></header>" +
      '<div class="callout callout--info"><span class="callout__icon">' + icon("info") + "</span><div><h2>" + esc(d.ui.common.tip) + "</h2><p>" + esc(d.daily.intro) + "</p></div></div>" +

      '<section class="card" aria-labelledby="travel-title"><h2 id="travel-title">' + icon("suitcase") + " " + esc(d.daily.travelTitle) + "</h2><p>" + esc(d.daily.travelLead) + "</p>" +
        '<div class="progress"><div class="progress__bar"><div class="progress__fill" id="travel-progress"></div></div><span class="progress__text" id="travel-count" aria-live="polite"></span></div>' +
        '<div class="travel-list">' + d.daily.travelCheck.map(function (item) {
          return '<label class="travel-item"><input type="checkbox" data-travel-id="' + item.id + '"' + (state.travel.has(item.id) ? " checked" : "") + "><span>" + esc(item.text) + "</span></label>";
        }).join("") + "</div>" +
        '<div class="split" style="margin-top:1.2rem"><div><h3>' + esc(d.ui.common.tip) + "</h3>" + list(d.daily.travelTips, "check-list") + "</div>" +
        '<div class="card card--soft"><h3>' + esc(d.ui.common.documents) + '</h3>' + list(d.daily.travelDocs, "check-list check-list--dot") + "</div></div></section>" +

      '<section class="split" aria-labelledby="sport-title"><div class="card"><h2 id="sport-title">' + icon("activity") + " " + esc(d.daily.sportTitle) + "</h2><p>" + esc(d.daily.sportLead) + "</p>" + list(d.daily.sportTips, "check-list") + "</div>" +
        '<div class="card card--amber"><h3>' + esc(d.ui.common.warning) + "</h3>" + list(d.daily.sportWarn, "check-list") + "</div></section>" +

      '<section class="grid grid--3" aria-label="' + escAttr(d.ui.nav.daily) + '">' +
        '<article class="card"><h2>' + icon("briefcase") + " " + esc(d.daily.workTitle) + "</h2><p>" + esc(d.daily.workText) + "</p>" + list(d.daily.workTips, "check-list") + "</article>" +
        '<article class="card"><h2>' + icon("heart") + " " + esc(d.daily.intimacyTitle) + "</h2><p>" + esc(d.daily.intimacyText) + "</p>" + list(d.daily.intimacyTips, "check-list") + "</article>" +
        '<article class="card"><h2>' + icon("shirt") + " " + esc(d.daily.clothesTitle) + "</h2><p>" + esc(d.daily.clothesText) + "</p>" + list(d.daily.clothesTips, "check-list") + "</article>" +
      "</section>" +

      '<section aria-labelledby="austria-title"><div class="section-head"><h2 id="austria-title">' + esc(d.daily.austriaTitle) + "</h2><p>" + esc(d.daily.austriaLead) + "</p></div>" +
        '<div class="split"><div class="card"><h3>' + esc(d.daily.insuranceTitle) + "</h3><p>" + esc(d.daily.insuranceText) + "</p>" +
          '<ol class="steps-mini">' + d.daily.insuranceSteps.map(function (s, i) { return '<li><span class="steps-mini__num">' + (i + 1) + "</span><div><h3>" + esc(s.title) + "</h3><p>" + esc(s.text) + "</p></div></li>"; }).join("") + "</ol>" +
          '<div class="callout callout--warn" style="margin-top:1rem"><span class="callout__icon">' + icon("euro") + "</span><div><p>" + esc(d.daily.insuranceNote) + "</p></div></div></div>" +
        '<div class="card"><h3>' + esc(d.daily.costsTitle) + '</h3><div style="overflow-x:auto" tabindex="0" role="region" aria-label="' + escAttr(d.daily.costsTitle) + '"><table class="cost-table"><thead><tr><th>' + esc(d.ui.common.service) + "</th><th>" + esc(d.ui.common.costs) + "</th><th>" + esc(d.ui.common.note) + "</th></tr></thead><tbody>" +
          d.daily.costs.map(function (c) { return "<tr><td>" + esc(c.label) + "</td><td>" + esc(c.value) + "</td><td>" + esc(c.note) + "</td></tr>"; }).join("") +
          "</tbody></table></div><p class=\"small muted\" style=\"margin-top:.8rem\">" + esc(d.daily.costsNote) + "</p></div></div></section>" +

      '<section aria-labelledby="contacts-title"><div class="section-head"><h2 id="contacts-title">' + esc(d.daily.contactsTitle) + "</h2></div>" +
        '<div class="grid grid--2">' + d.daily.contacts.map(function (c) {
          const tel = c.phone ? c.phone.replace(/[^\d+]/g, "") : "";
          return '<article class="card contact-card"><h3>' + esc(c.name) + "</h3><p>" + esc(c.text) + '</p><div class="contact-links">' +
            (c.phone ? '<a href="tel:' + escAttr(tel) + '">' + icon("phone") + esc(c.phone) + "</a>" : "") +
            (c.email ? '<a href="mailto:' + escAttr(c.email) + '">' + icon("mail") + esc(c.email) + "</a>" : "") +
            (c.url ? '<a href="' + escAttr(c.url) + '" target="_blank" rel="noopener noreferrer">' + icon("external") + esc(d.ui.common.website) + '<span class="sr-only"> (' + esc(d.ui.common.external) + ")</span></a>" : "") +
            "</div></article>";
        }).join("") + "</div></section>" +

      '<section class="grid grid--2" aria-label="' + escAttr(d.daily.rightsTitle) + '"><div class="card"><h2>' + icon("accessibility") + " " + esc(d.daily.rightsTitle) + "</h2>" + list(d.daily.rights, "check-list") + "</div>" +
        '<div class="card card--soft"><h2>' + icon("file") + " " + esc(d.daily.doctorTitle) + "</h2>" + list(d.daily.doctorTips, "check-list") + "</div></section>" +
      '<div class="cta-band"><div><h2>' + esc(d.ui.nav.emergency) + '</h2><p>' + esc(d.emergency.lead) + '</p></div><a class="btn btn--secondary" href="#/emergency">' + icon("emergency") + esc(d.ui.nav.emergency) + "</a></div>" +
    "</div>";
  };

  views.emergency = function () {
    const d = getD();
    const red = d.emergency.red.map(function (item) {
      return '<label class="check-item" data-stoma="' + item.types.join(' ') + '"><input type="checkbox" data-check-id="' + item.id + '" data-level="red"' + (state.emergency.has(item.id) ? " checked" : "") + "><span>" + esc(item.text) + typeTag(item.types) + "</span></label>";
    }).join("");
    const amber = d.emergency.amber.map(function (item) {
      return '<label class="check-item" data-stoma="' + item.types.join(' ') + '"><input type="checkbox" data-check-id="' + item.id + '" data-level="amber"' + (state.emergency.has(item.id) ? " checked" : "") + "><span>" + esc(item.text) + typeTag(item.types) + "</span></label>";
    }).join("");
    const card = state.card || {};
    const options = ["", "ileo", "colo", "uro"].map(function (v) {
      const label = v ? d.stoma[v].name : "–";
      return '<option value="' + v + '"' + (card.stoma === v ? " selected" : "") + ">" + esc(label) + "</option>";
    }).join("");
    return '<div class="view">' +
      '<section class="emergency-hero" aria-labelledby="view-title"><p class="eyebrow">' + esc(d.ui.nav.emergency) + "</p><h1 id=\"view-title\">" + esc(d.emergency.title) + "</h1>" +
        '<p class="lead">' + esc(d.emergency.lead) + "</p><p>" + esc(d.emergency.intro) + "</p>" +
        '<div class="numbers">' + d.emergency.numbers.map(function (n) {
          return '<a class="number-card" href="tel:' + escAttr(n.number) + '"><span class="number-card__label">' + esc(n.label) + '</span><span class="number-card__num">' + esc(n.number) + '</span><span class="number-card__text">' + esc(n.text) + "</span></a>";
        }).join("") + "</div></section>" +

      '<section aria-labelledby="check-title"><div class="section-head"><h2 id="check-title">' + esc(d.emergency.checkTitle) + "</h2><p>" + esc(d.emergency.checkLead) + "</p></div>" +
        '<div class="check-panel"><div class="check-group check-group--red"><h3>' + icon("warning") + " " + esc(d.emergency.checkRedLabel) + "</h3><p>" + esc(d.emergency.redLead) + "</p>" + red + "</div>" +
        '<div class="check-group check-group--amber"><h3>' + icon("info") + " " + esc(d.emergency.checkAmberLabel) + "</h3><p>" + esc(d.emergency.amberLead) + "</p>" + amber + "</div>" +
        '<div class="result-panel" id="check-result" aria-live="polite"></div>' +
        '<div class="check-actions"><button class="btn btn--secondary btn--small" type="button" id="reset-check">' + icon("reset") + esc(d.emergency.reset) + "</button></div>" +
        '<p class="small muted" style="margin-top:.7rem">' + esc(d.emergency.checkDisclaimer) + "</p></div></section>" +

      '<section class="split" aria-labelledby="until-title"><div class="card card--amber"><h2 id="until-title">' + esc(d.emergency.untilHelpTitle) + "</h2>" + list(d.emergency.untilHelp, "check-list") + "</div>" +
        '<div class="card"><h2>' + esc(d.emergency.afterTitle) + "</h2>" + list(d.emergency.after, "check-list") + "</div></section>" +

      '<section aria-labelledby="card-title"><div class="section-head"><h2 id="card-title">' + esc(d.emergency.cardTitle) + "</h2><p>" + esc(d.emergency.cardLead) + "</p></div>" +
        '<div class="print-card" id="print-card"><div class="print-card__head"><img src="assets/icons/icon.svg" width="44" height="44" alt=""><div><h3>StomaKompass</h3><p>' + esc(d.emergency.cardTitle) + " · " + esc(d.ui.brand) + "</p></div></div>" +
        '<div class="field-grid">' +
          '<div class="field"><label for="card-name">' + esc(d.emergency.cardFields.name) + '</label><input type="text" id="card-name" autocomplete="name" value="' + escAttr(card.name) + '"></div>' +
          '<div class="field"><label for="card-stoma">' + esc(d.emergency.cardFields.stoma) + '</label><select id="card-stoma">' + options + "</select></div>" +
          '<div class="field"><label for="card-contact">' + esc(d.emergency.cardFields.contact) + '</label><input type="text" id="card-contact" autocomplete="tel" value="' + escAttr(card.contact) + '"></div>' +
          '<div class="field"><label for="card-team">' + esc(d.emergency.cardFields.team) + '</label><input type="text" id="card-team" value="' + escAttr(card.team) + '"></div>' +
          '<div class="field"><label for="card-allergies">' + esc(d.emergency.cardFields.allergies) + '</label><input type="text" id="card-allergies" value="' + escAttr(card.allergies) + '"></div>' +
          '<div class="field field--full"><label for="card-notes">' + esc(d.emergency.cardFields.notes) + '</label><textarea id="card-notes">' + esc(card.notes) + "</textarea></div>" +
        "</div>" +
        '<h4 style="margin-top:1rem">' + esc(d.emergency.cardPhrasesTitle) + "</h4>" +
        '<ul class="phrase-list">' + d.emergency.cardPhrases.map(function (p, i) { return '<li class="phrase" lang="' + (PHRASE_LANGS[i] || 'de') + '"><strong>' + esc(p.lang) + "</strong><span>" + esc(p.text) + "</span></li>"; }).join("") + "</ul>" +
        '<p class="small muted no-print" style="margin-top:.8rem">' + esc(d.ui.common.privacyNote) + "</p>" +
        '<div class="btn-row no-print" style="margin-top:.9rem"><button class="btn btn--primary" type="button" id="print-card-btn">' + icon("print") + esc(d.emergency.printCard) + "</button></div></div></section>" +
    "</div>";
  };

  views.sources = function () {
    const d = getD();
    return '<div class="view">' +
      '<header class="view-head"><p class="eyebrow">' + esc(d.ui.nav.sources) + '</p><h1 id="view-title">' + esc(d.sources.title) + '</h1><p class="lead">' + esc(d.sources.lead) + '</p><p class="small muted">' + esc(d.sources.updated) + "</p></header>" +
      '<section aria-labelledby="source-list-title"><div class="section-head"><h2 id="source-list-title">' + esc(d.sources.title) + "</h2></div>" +
        '<ul class="source-list">' + d.sources.list.map(function (s) {
          return '<li class="source-item"><span class="org">' + esc(s.org) + '</span><a href="' + escAttr(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + icon("external") + '<span class="sr-only"> (' + esc(d.ui.common.external) + ")</span></a><p>" + esc(s.note) + "</p></li>";
        }).join("") + "</ul></section>" +
      '<section class="grid grid--2" aria-label="' + escAttr(d.sources.disclaimerTitle) + '">' +
        '<div class="card"><h2>' + esc(d.sources.disclaimerTitle) + "</h2><p>" + esc(d.sources.disclaimer) + "</p></div>" +
        '<div class="card"><h2>' + esc(d.sources.independenceTitle || d.ui.common.independence) + "</h2><p>" + esc(d.sources.independence) + "</p></div></section>" +
      '<section class="grid grid--2" aria-label="' + escAttr(d.sources.privacyTitle) + '">' +
        '<div class="card"><h2>' + esc(d.sources.privacyTitle) + "</h2><p>" + esc(d.sources.privacy) + "</p></div>" +
        '<div class="card"><h2>' + esc(d.sources.accessTitle) + "</h2><p>" + esc(d.sources.access) + "</p></div></section>" +
      '<p class="small muted">' + esc(d.ui.common.version) + "</p>" +
    "</div>";
  };

  /* ---------------------------------------------------------
     Filter, tracker, checklist
     --------------------------------------------------------- */
  function applyFilter() {
    const st = state.stoma;
    $$("[data-stoma]").forEach(function (node) {
      const tokens = String(node.dataset.stoma || "").split(/\s+/);
      const show = st === "all" || tokens.indexOf("all") !== -1 || tokens.indexOf(st) !== -1;
      node.hidden = !show;
    });
    $$("[data-set-stoma]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.setStoma === st));
    });
    $$(".filter-btn").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.filter === st));
    });
    const stateLabel = document.getElementById("filter-state");
    if (stateLabel) stateLabel.textContent = st === "all" ? "" : stomaName(st);
    const d = getD();
    const tipType = document.getElementById("home-tip-type");
    if (tipType) {
      tipType.textContent = st === "all" ? d.ui.filter.all : stomaName(st);
      const tipText = document.getElementById("home-tip-text");
      if (tipText) tipText.textContent = st === "all" ? d.home.tipAll : d.home.tipByType[st];
    }
    // Ausgeblendete Notfall-Häkchen dürfen nicht als aktiv gelten.
    $$("[data-check-id]").forEach(function (input) {
      const wrap = input.closest("[data-stoma]");
      if (wrap && wrap.hidden && input.checked) {
        input.checked = false;
        state.emergency.delete(input.dataset.checkId);
      }
    });
    updateCheckResult();
  }

  function updateCheckResult() {
    const panel = document.getElementById("check-result");
    if (!panel) return;
    const d = getD();
    let red = false, amber = false;
    $$("[data-check-id]").forEach(function (input) {
      if (!input.checked) return;
      const wrap = input.closest("[data-stoma]");
      if (wrap && wrap.hidden) return;
      if (input.dataset.level === "red") red = true;
      else amber = true;
    });
    let level = "safe", title = d.emergency.resultSafeTitle, text = d.emergency.checkNeutral;
    if (red) { level = "red"; title = d.emergency.resultRedTitle; text = d.emergency.checkRedResult; }
    else if (amber) { level = "amber"; title = d.emergency.resultAmberTitle; text = d.emergency.checkAmberResult; }
    panel.dataset.level = level;
    panel.innerHTML = "<h3>" + esc(title) + "</h3><p>" + esc(text) + "</p>";
  }

  function updateTravelProgress() {
    const boxes = $$("[data-travel-id]");
    const total = boxes.length;
    if (!total) return;
    const done = boxes.filter(function (b) { return b.checked; }).length;
    const fill = document.getElementById("travel-progress");
    const count = document.getElementById("travel-count");
    if (fill) fill.style.width = Math.round((done / total) * 100) + "%";
    if (count) count.textContent = done + " / " + total;
  }

  function updateWater() {
    const holder = document.getElementById("water-glasses");
    if (!holder) return;
    const count = state.water.count;
    const d = getD();
    holder.innerHTML = Array.from({ length: 8 }, function (_, i) {
      return '<span class="glass' + (i < count ? " is-full" : "") + '" aria-hidden="true"></span>';
    }).join("");
    holder.setAttribute("aria-label", d.nutrition.waterStatus.replace("{count}", count).replace("{goal}", 8));
    const status = document.getElementById("water-status");
    if (status) status.textContent = d.nutrition.waterStatus.replace("{count}", count).replace("{goal}", 8);
  }

  function saveWater() {
    state.water.date = localDate();
    saveJSON(LS.water, state.water);
  }

  function setStoma(type, announce) {
    if (["all", "ileo", "colo", "uro"].indexOf(type) === -1) return;
    state.stoma = type;
    try { localStorage.setItem(LS.stoma, type); } catch (e) { /* ignore */ }
    applyFilter();
    const d = getD();
    const message = d.ui.filter.changed.replace("{type}", type === "all" ? d.ui.filter.all : d.stoma[type].name);
    const status = document.getElementById("filter-status");
    if (status) status.textContent = announce === false ? "" : message;
    if (announce !== false) showToast(message);
    if (state.route === "emergency") updateCheckResult();
  }

  /* ---------------------------------------------------------
     Language
     --------------------------------------------------------- */
  function setLang(code) {
    if (!DATA[code] || code === state.lang) { closeLangMenu(); return; }
    const y = window.scrollY;
    state.lang = code;
    try { localStorage.setItem(LS.lang, code); } catch (e) { /* ignore */ }
    closeLangMenu();
    closeMenu();
    renderShell();
    renderRoute(false);
    window.scrollTo({ top: y, behavior: "auto" });
    const summary = document.getElementById("lang-summary");
    if (summary) summary.focus({ preventScroll: true });
    showToast(getD().ui.common.languageChanged.replace("{language}", getD().name));
  }

  function closeLangMenu() {
    const menu = document.getElementById("lang-menu");
    if (menu) menu.open = false;
  }

  /* ---------------------------------------------------------
     Mobile menu
     --------------------------------------------------------- */
  function closeMenu() {
    const nav = document.getElementById("mobile-nav");
    const btn = document.getElementById("menu-toggle");
    if (!nav || !btn) return;
    nav.hidden = true;
    nav.classList.remove("is-open");
    btn.setAttribute("aria-expanded", "false");
    const label = document.getElementById("menu-label");
    if (label) label.textContent = getD().ui.menu;
    const use = btn.querySelector("use");
    if (use) use.setAttribute("href", "#i-menu");
  }
  function toggleMenu() {
    const nav = document.getElementById("mobile-nav");
    const btn = document.getElementById("menu-toggle");
    if (!nav || !btn) return;
    const open = nav.hidden;
    nav.hidden = !open;
    nav.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? getD().ui.close : getD().ui.menu);
    const label = document.getElementById("menu-label");
    if (label) label.textContent = open ? getD().ui.close : getD().ui.menu;
    const use = btn.querySelector("use");
    if (use) use.setAttribute("href", open ? "#i-close" : "#i-menu");
    if (open) {
      const first = nav.querySelector("a,button");
      if (first) first.focus();
    }
  }

  /* ---------------------------------------------------------
     Install / toast
     --------------------------------------------------------- */
  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.innerHTML = icon("info") + "<span>" + esc(message) + "</span>";
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("is-visible"); }, 3800);
  }

  function openInstallDialog() {
    const d = getD();
    const body = document.getElementById("install-body");
    if (!body) return;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    body.innerHTML = "<p>" + esc(d.ui.common.installBody) + "</p><ol><li>" + esc(isIOS ? d.ui.common.installIos : d.ui.common.installAndroid) + "</li></ol><p class=\"small muted\">" + esc(d.ui.common.installHint) + "</p>";
    const dialog = document.getElementById("install-dialog");
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    else showToast(d.ui.common.installHint);
  }

  async function promptInstall() {
    if (state.installPrompt) {
      const promptEvent = state.installPrompt;
      state.installPrompt = null;
      try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === "accepted") showToast(getD().ui.common.install + " ✓");
        else showToast(getD().ui.common.installHint);
      } catch (e) { openInstallDialog(); }
    } else {
      openInstallDialog();
    }
  }

  /* ---------------------------------------------------------
     Card persistence
     --------------------------------------------------------- */
  function collectCard() {
    return {
      name: (document.getElementById("card-name") || {}).value || "",
      stoma: (document.getElementById("card-stoma") || {}).value || "",
      contact: (document.getElementById("card-contact") || {}).value || "",
      team: (document.getElementById("card-team") || {}).value || "",
      allergies: (document.getElementById("card-allergies") || {}).value || "",
      notes: (document.getElementById("card-notes") || {}).value || ""
    };
  }
  function saveCard() {
    state.card = collectCard();
    saveJSON(LS.card, state.card);
    renderPrintCard();
  }

  function renderPrintCard() {
    const root = document.getElementById("print-root");
    if (!root) return;
    const d = getD();
    const c = state.card || {};
    const value = function (v) { return v ? esc(v) : "&nbsp;"; };
    const stoma = c.stoma ? stomaName(c.stoma) : "&nbsp;";
    root.innerHTML = '<div class="print-card">' +
      '<div class="print-card__head"><img src="assets/icons/icon.svg" width="42" height="42" alt=""><div><strong>StomaKompass</strong><span>' + esc(d.emergency.cardTitle) + '</span></div></div>' +
      '<div class="print-fields">' +
        '<div class="print-field"><span>' + esc(d.emergency.cardFields.name) + '</span><strong>' + value(c.name) + '</strong></div>' +
        '<div class="print-field"><span>' + esc(d.emergency.cardFields.stoma) + '</span><strong>' + stoma + '</strong></div>' +
        '<div class="print-field"><span>' + esc(d.emergency.cardFields.contact) + '</span><strong>' + value(c.contact) + '</strong></div>' +
        '<div class="print-field"><span>' + esc(d.emergency.cardFields.team) + '</span><strong>' + value(c.team) + '</strong></div>' +
        '<div class="print-field print-field--full"><span>' + esc(d.emergency.cardFields.allergies) + '</span><strong>' + value(c.allergies) + '</strong></div>' +
        '<div class="print-field print-field--full"><span>' + esc(d.emergency.cardFields.notes) + '</span><strong>' + value(c.notes) + '</strong></div>' +
      '</div>' +
      '<div class="print-phrases"><strong>' + esc(d.emergency.cardPhrasesTitle) + '</strong><div class="print-phrases__grid">' +
        d.emergency.cardPhrases.map(function (p, i) { return '<div lang="' + (PHRASE_LANGS[i] || 'de') + '"><b>' + esc(p.lang) + '</b><span>' + esc(p.text) + '</span></div>'; }).join("") +
      '</div></div>' +
      '<div class="print-foot"><span>' + esc(d.ui.nav.emergency) + ': 144 · 112</span><span>' + esc(d.ui.brand) + ' · ' + esc(d.ui.common.version) + '</span></div>' +
    '</div>';
  }

  /* ---------------------------------------------------------
     Events
     --------------------------------------------------------- */
  function bindEvents() {
    document.addEventListener("click", function (e) {
      if (!e.target.closest("#lang-menu")) closeLangMenu();
      if (!e.target.closest(".site-header")) closeMenu();
      const filterBtn = e.target.closest("[data-filter]");
      if (filterBtn) {
        setStoma(filterBtn.dataset.filter, true);
        return;
      }
      const set = e.target.closest("[data-set-stoma]");
      if (set) {
        setStoma(set.dataset.setStoma, true);
        if (set.classList.contains("stoma-card")) {
          const card = set;
          setTimeout(function () { card.focus({ preventScroll: true }); }, 0);
        }
        return;
      }
      const scroll = e.target.closest("[data-scroll]");
      if (scroll) {
        const target = document.getElementById(scroll.dataset.scroll);
        if (target) {
          target.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
          const first = target.querySelector(".stoma-card");
          if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, reduceMotion() ? 0 : 420);
        }
        return;
      }
      const langBtn = e.target.closest("[data-lang]");
      if (langBtn) { e.preventDefault(); setLang(langBtn.dataset.lang); return; }
      if (e.target.closest("#install-menu") || e.target.closest("#install-footer")) { promptInstall(); return; }
      if (e.target.closest("#install-close")) {
        const dialog = document.getElementById("install-dialog");
        if (dialog) dialog.close();
        return;
      }
      if (e.target.closest("#reload-app")) {
        if (state.waitingWorker) state.waitingWorker.postMessage({ type: "SKIP_WAITING" });
        else window.location.reload();
        return;
      }
      if (e.target.closest("#menu-toggle")) { toggleMenu(); return; }
      if (e.target.closest("#mobile-nav a")) { closeMenu(); return; }
      if (e.target.id === "reset-check") {
        state.emergency.clear();
        $$("[data-check-id]").forEach(function (i) { i.checked = false; });
        updateCheckResult();
        showToast(getD().emergency.reset);
        return;
      }
      if (e.target.closest("#print-card-btn")) { saveCard(); renderPrintCard(); window.print(); return; }
      const water = e.target.closest("[data-water]");
      if (water) {
        if (water.dataset.water === "add") state.water.count = Math.min(8, state.water.count + 1);
        else state.water.count = 0;
        saveWater();
        updateWater();
        const status = document.getElementById("water-status");
        if (status) status.focus({ preventScroll: true });
        return;
      }
    });

    document.addEventListener("change", function (e) {
      if (e.target.matches("[data-travel-id]")) {
        if (e.target.checked) state.travel.add(e.target.dataset.travelId);
        else state.travel.delete(e.target.dataset.travelId);
        saveJSON(LS.travel, Array.from(state.travel));
        updateTravelProgress();
        return;
      }
      if (e.target.matches("[data-check-id]")) {
        if (e.target.checked) state.emergency.add(e.target.dataset.checkId);
        else state.emergency.delete(e.target.dataset.checkId);
        updateCheckResult();
        return;
      }
      if (e.target.matches("#card-stoma")) saveCard();
    });

    document.addEventListener("input", function (e) {
      if (e.target.closest("#print-card") && e.target.matches("input,textarea,select")) saveCard();
    });

    window.addEventListener("hashchange", function () {
      closeMenu();
      closeLangMenu();
      renderRoute(true);
    });

    const dialog = document.getElementById("install-dialog");
    if (dialog) {
      dialog.addEventListener("click", function (e) {
        if (e.target === dialog) dialog.close();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      const menu = document.getElementById("menu-toggle");
      const nav = document.getElementById("mobile-nav");
      if (nav && !nav.hidden) { closeMenu(); if (menu) menu.focus(); }
      const lang = document.getElementById("lang-menu");
      if (lang && lang.open) { closeLangMenu(); const s = document.getElementById("lang-summary"); if (s) s.focus(); }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 1080) closeMenu();
    });

    window.addEventListener("online", function () {
      const banner = document.getElementById("offline-banner");
      if (banner) banner.classList.remove("is-visible");
      showToast(getD().ui.common.online);
    });
    window.addEventListener("offline", function () {
      const banner = document.getElementById("offline-banner");
      if (banner) banner.classList.add("is-visible");
      const text = document.getElementById("offline-text");
      if (text) text.textContent = getD().ui.common.offline;
      showToast(getD().ui.common.offline);
    });

    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      state.installPrompt = e;
    });
    window.addEventListener("appinstalled", function () {
      state.installPrompt = null;
      $$("#install-menu,#install-footer").forEach(function (b) { b.hidden = true; });
      showToast(getD().ui.common.install + " ✓");
    });

    // Service worker
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      const hadController = !!navigator.serviceWorker.controller;
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").then(function (reg) {
          if (reg.waiting) { state.waitingWorker = reg.waiting; showUpdateBanner(); }
          reg.addEventListener("updatefound", function () {
            const worker = reg.installing;
            if (!worker) return;
            worker.addEventListener("statechange", function () {
              if (worker.state === "installed" && navigator.serviceWorker.controller) {
                state.waitingWorker = reg.waiting || worker;
                showUpdateBanner();
              }
            });
          });
        }).catch(function () { /* offline still works after first load */ });
        navigator.serviceWorker.addEventListener("controllerchange", function () {
          // Beim allerersten Installieren nicht neu laden; bei Updates den Hinweis zeigen.
          if (!hadController) return;
          showUpdateBanner();
        });
      });
    }

    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (isStandalone) $$("#install-menu,#install-footer").forEach(function (b) { b.hidden = true; });
  }

  function showUpdateBanner() {
    const banner = document.getElementById("update-banner");
    if (banner) banner.classList.add("is-visible");
  }

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */
  function init() {
    state.route = parseRoute();
    renderShell();
    bindEvents();
    renderRoute(false);
    updateNav();
    const banner = document.getElementById("offline-banner");
    if (banner && !navigator.onLine) banner.classList.add("is-visible");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
