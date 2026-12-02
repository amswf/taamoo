// Taamoo Studio homepage funnel — pushes events into the shared dataLayer
// consumed by the GTM container (GTM-NHTLSG34) loaded in <head>.
// Funnel: page_view (auto) -> games_view -> store_click_tendril / store_click_pandago
// Side channels: greenhouse_view, prototype_click, support_click.
// Each stage fires once per page load.
(function () {
  "use strict";
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  var fired = {};
  function once(name, params) {
    if (fired[name]) return;
    fired[name] = true;
    gtag("event", name, params || {});
  }
  function onReady(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }
  onReady(function () {
    // Stage 2: visitor scrolls to the games section
    var watched = [];
    var games = document.getElementById("games");
    var greenhouse = document.getElementById("greenhouse");
    if (games) watched.push(games);
    if (greenhouse) watched.push(greenhouse);
    if ("IntersectionObserver" in window && watched.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          if (e.target.id === "games") once("games_view");
          if (e.target.id === "greenhouse") once("greenhouse_view");
        });
      }, { threshold: 0.25 });
      watched.forEach(function (el) { io.observe(el); });
    } else {
      once("games_view");
    }
    // Stage 3: outbound and navigation clicks
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest ? ev.target.closest("a[href]") : null;
      if (!a) return;
      var href = a.getAttribute("href") || "";
      if (href.indexOf("apps.apple.com/app/id6812265156") !== -1) {
        once("store_click_tendril");
      } else if (href.indexOf("apps.apple.com/app/id6818448989") !== -1) {
        once("store_click_pandago");
      } else if (a.classList.contains("play-card")) {
        var h = a.querySelector("h3");
        once("prototype_click", { game_name: h ? h.textContent.trim() : "unknown" });
      } else if (href.indexOf("/support.html") !== -1) {
        once("support_click");
      }
    }, { passive: true });
  });
})();
