(function () {
  var script = document.currentScript;
  var org = script && script.getAttribute("data-org");
  if (!org) return console.error("[JetBoot] The script tag is missing its data-org attribute");

  var base = script.src.replace(/\/widget\.js.*$/, "");
  var CHAT = '<path d="M4 5h16v11H11l-5 4v-4H4z"/>';
  var CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>';
  var open = false;

  function icon(paths) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  }

  // Same rule as readableOn() in the app: dark text on light brand colours.
  function readableOn(hex) {
    var c = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0623 ? "#ffffff" : "#13212b";
  }

  var btn = document.createElement("button");
  btn.id = "__chatwidget_btn";
  btn.type = "button";
  Object.assign(btn.style, {
    position: "fixed", bottom: "20px", right: "20px",
    width: "56px", height: "56px", padding: "0", borderRadius: "50%",
    background: "#0e6ba8", color: "#ffffff", border: "none", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    boxShadow: "0 4px 14px rgba(19,33,43,0.25)", zIndex: "999999",
  });

  var container = document.createElement("div");
  container.id = "__chatwidget_container";
  Object.assign(container.style, {
    position: "fixed", bottom: "88px", right: "20px",
    width: "min(380px, calc(100vw - 40px))", height: "min(600px, calc(100vh - 108px))",
    borderRadius: "12px", border: "1px solid #c5cfd5", background: "#ffffff",
    boxShadow: "0 12px 40px rgba(19,33,43,0.2)", overflow: "hidden",
    zIndex: "999999", display: "none",
  });

  function setOpen(next) {
    open = next;
    // The chat loads the first time it's opened, so it doesn't slow the page down.
    if (open && !container.firstChild) {
      var iframe = document.createElement("iframe");
      iframe.src = base + "/widget/" + encodeURIComponent(org);
      iframe.title = "Support chat";
      iframe.style.cssText = "width:100%;height:100%;border:none;display:block;";
      container.appendChild(iframe);
    }
    container.style.display = open ? "block" : "none";
    btn.innerHTML = icon(open ? CLOSE : CHAT);
    btn.setAttribute("aria-label", open ? "Close support chat" : "Open support chat");
    btn.setAttribute("aria-expanded", String(open));
  }

  btn.onclick = function () { setOpen(!open); };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && open) setOpen(false);
  });

  function mount() {
    setOpen(false);
    document.body.appendChild(container);
    document.body.appendChild(btn);
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);

  fetch(base + "/api/widget/" + encodeURIComponent(org) + "/config")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (cfg) {
      if (!cfg || !/^#[0-9a-f]{6}$/i.test(cfg.accentColor)) return;
      btn.style.background = cfg.accentColor;
      btn.style.color = readableOn(cfg.accentColor);
    })
    .catch(function () {});
})();
