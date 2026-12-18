(function () {
  var pw = "";
  try { pw = sessionStorage.getItem("ezra_admin_pw") || ""; } catch (e) {}
  var D = window.EZRA_DEFAULTS || { services: [], projects: [] };
  var IMAGES = [
    ["images/booth-truck.jpg", "Bread truck booth"],
    ["images/truck-cab.jpg", "Truck booth: front"],
    ["images/truck-counter.jpg", "Truck booth: counter"],
    ["images/booth-pineapple.jpg", "Pineapple booth (3D design)"],
    ["images/pineapple-sign.jpg", "Pineapple booth: sign"],
    ["images/pineapple-counter.jpg", "Pineapple booth: counter"],
    ["images/booth-pineapple-views.jpg", "Pineapple booth: other angles"]
  ];
  var state = { services: null, projects: null };
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }

  function api(body) {
    return fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": pw },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; });
    });
  }
  function setStatus(node, text, cls) { node.textContent = text; node.className = "status" + (cls ? " " + cls : ""); }

  /* ---------- Login ---------- */
  function showApp() {
    $("login").hidden = true; $("app").hidden = false;
    loadInquiries();
  }
  function tryLogin(fromSaved) {
    api({ action: "login" }).then(function (res) {
      if (res.status === 200) {
        try { sessionStorage.setItem("ezra_admin_pw", pw); } catch (e) {}
        showApp();
      } else if (!fromSaved) {
        var m = $("login-msg");
        m.textContent = res.body.error || "Could not log in.";
        m.classList.add("error", "show");
      }
    }).catch(function () {
      if (fromSaved) return;
      var m = $("login-msg");
      m.textContent = "Could not reach the server. Admin only works on your live Vercel site.";
      m.classList.add("error", "show");
    });
  }
  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    pw = $("pw").value;
    $("login-msg").classList.remove("show");
    tryLogin(false);
  });
  $("logout").addEventListener("click", function () {
    try { sessionStorage.removeItem("ezra_admin_pw"); } catch (e) {}
    pw = ""; location.reload();
  });
  if (pw) tryLogin(true);

  /* ---------- Tabs ---------- */
  var loaded = {};
  document.querySelectorAll(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-tab");
      document.querySelectorAll(".tabs button").forEach(function (x) { x.classList.toggle("on", x === b); });
      ["inquiries", "services", "projects"].forEach(function (n) { $("panel-" + n).hidden = n !== t; });
      if (t !== "inquiries" && !loaded[t]) loadContent(t);
    });
  });

  /* ---------- Inquiries ---------- */
  function loadInquiries() {
    setStatus($("inq-status"), "Loading...");
    api({ action: "inquiries" }).then(function (res) {
      if (res.status !== 200) { setStatus($("inq-status"), res.body.error || "Could not load.", "bad"); return; }
      setStatus($("inq-status"), "");
      renderInquiries(res.body.items || []);
    }).catch(function () { setStatus($("inq-status"), "Could not reach the server.", "bad"); });
  }
  function renderInquiries(items) {
    $("count").textContent = items.length;
    var box = $("inq-list");
    box.innerHTML = "";
    if (!items.length) { box.appendChild(el("div", "empty", "No inquiries yet. New messages from your website forms will appear here.")); return; }
    items.forEach(function (q) {
      var card = el("div", "inq");
      var top = el("div", "inq-top");
      var who = el("div");
      var name = el("strong", null, q.name);
      who.appendChild(name);
      who.appendChild(el("span", "chip", q.unit));
      top.appendChild(who);
      top.appendChild(el("div", "inq-meta", new Date(q.createdAt).toLocaleString()));
      card.appendChild(top);
      var meta = el("div", "inq-meta");
      meta.appendChild(document.createTextNode(q.email + (q.phone ? "  ·  " + q.phone : "")));
      card.appendChild(meta);
      card.appendChild(el("div", "inq-msg", q.message));
      var row = el("div", "btn-row");
      var reply = el("a", "btn small", "Reply to inquiry");
      var replySubject = "Re: " + q.unit + " inquiry from " + q.name;
      var replyBody = "Hi " + q.name + ",\n\n\n\n" +
        "—\nYour original message:\n" + q.message;
      reply.href = "mailto:" + encodeURIComponent(q.email) + "?subject=" + encodeURIComponent(replySubject) +
        "&body=" + encodeURIComponent(replyBody);
      var del = el("button", "btn ghost small", "Delete");
      del.type = "button";
      del.addEventListener("click", function () {
        if (!confirm("Delete this inquiry?")) return;
        api({ action: "delete_inquiry", id: q.id }).then(loadInquiries);
      });
      row.appendChild(reply); row.appendChild(del);
      card.appendChild(row);
      box.appendChild(card);
    });
  }
  $("refresh").addEventListener("click", loadInquiries);

  /* ---------- Products / projects editors ---------- */
  var FIELDS = {
    services: [
      ["title", "Title", "text"], ["blurb", "Short description", "text"],
      ["desc", "Details", "textarea"], ["image", "Photo", "image"], ["points", "Highlights", "points"]
    ],
    projects: [
      ["title", "Title", "text"], ["tag", "Label (for example the business unit)", "text"],
      ["desc", "Description", "textarea"], ["image", "Photo", "image"]
    ]
  };
  var BLANK = {
    services: function () { return { id: "", title: "New service", blurb: "", desc: "", image: "images/booth-truck.jpg", points: [] }; },
    projects: function () { return { id: "", title: "New project", tag: "Project", desc: "", image: "images/booth-truck.jpg", pos: "center center" }; }
  };

  function loadContent(type) {
    var st = $("st-" + type);
    setStatus(st, "Loading...");
    api({ action: "get_content", type: type }).then(function (res) {
      if (res.status !== 200) { setStatus(st, res.body.error || "Could not load.", "bad"); return; }
      loaded[type] = true;
      if (res.body.items) { state[type] = res.body.items; setStatus(st, "Saved data loaded."); }
      else { state[type] = copy(D[type]); setStatus(st, "Showing sample data. Click Save to start using the database for this list."); }
      renderList(type);
    }).catch(function () { setStatus(st, "Could not reach the server.", "bad"); });
  }

  function field(label, input, hint) {
    var w = el("div", "field");
    w.appendChild(el("label", null, label));
    w.appendChild(input);
    if (hint) w.appendChild(el("div", "hint", hint));
    return w;
  }

  function imageControl(item) {
    var wrap = el("div");
    var sel = el("select");
    IMAGES.forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; sel.appendChild(op); });
    var cu = el("option", null, "Use my own link (https://...)"); cu.value = "__custom"; sel.appendChild(cu);
    var url = el("input"); url.type = "text"; url.placeholder = "https://example.com/photo.jpg"; url.style.marginTop = "8px";
    var known = IMAGES.some(function (o) { return o[0] === item.image; });
    sel.value = known ? item.image : "__custom";
    url.value = known ? "" : item.image;
    url.hidden = known;
    sel.addEventListener("change", function () {
      if (sel.value === "__custom") { url.hidden = false; item.image = url.value || "images/booth-truck.jpg"; }
      else { url.hidden = true; item.image = sel.value; }
    });
    url.addEventListener("input", function () { item.image = url.value; });
    wrap.appendChild(sel); wrap.appendChild(url);
    return wrap;
  }

  function pointsControl(item) {
    var ta = el("textarea");
    ta.value = (item.points || []).join("\n");
    ta.addEventListener("input", function () {
      item.points = ta.value.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
    });
    return ta;
  }

  function renderList(type) {
    var box = $("list-" + type);
    box.innerHTML = "";
    var items = state[type];
    if (!items.length) { box.appendChild(el("div", "empty", "Nothing here yet. Click \"+ Add\" to create the first one.")); return; }
    items.forEach(function (item, idx) {
      var card = el("div", "item");
      var head = el("div", "item-head");
      head.appendChild(el("strong", null, (idx + 1) + ". " + (item.title || "Untitled")));
      var tools = el("div", "item-tools");
      [["↑", -1], ["↓", 1]].forEach(function (d) {
        var b = el("button", null, d[0]); b.type = "button"; b.setAttribute("aria-label", d[1] < 0 ? "Move up" : "Move down");
        b.addEventListener("click", function () {
          var j = idx + d[1];
          if (j < 0 || j >= items.length) return;
          var t = items[idx]; items[idx] = items[j]; items[j] = t;
          renderList(type);
        });
        tools.appendChild(b);
      });
      var rm = el("button", null, "Remove"); rm.type = "button";
      rm.addEventListener("click", function () {
        if (!confirm("Remove this item? (It is only deleted for good after you click Save.)")) return;
        items.splice(idx, 1); renderList(type);
      });
      tools.appendChild(rm);
      head.appendChild(tools);
      card.appendChild(head);

      var simple = [], rest = [];
      FIELDS[type].forEach(function (f) {
        var k = f[0], label = f[1], kind = f[2], node;
        if (kind === "image") node = imageControl(item);
        else if (kind === "points") node = pointsControl(item);
        else if (kind === "textarea") { node = el("textarea"); node.value = item[k] || ""; node.addEventListener("input", function () { item[k] = node.value; }); }
        else {
          node = el("input"); node.type = kind === "number" ? "number" : "text"; if (kind === "number") node.min = "0";
          node.value = item[k] == null ? "" : item[k];
          node.addEventListener("input", function () {
            item[k] = kind === "number" ? Number(node.value) : node.value;
            if (k === "title") head.firstChild.textContent = (idx + 1) + ". " + (node.value || "Untitled");
          });
        }
        var hint = kind === "points" ? "One short point per line, for example: 3D concept renders" : null;
        (k === "title" || k === "tag" ? simple : rest).push(field(label, node, hint));
      });
      var two = el("div", "two");
      simple.forEach(function (n) { two.appendChild(n); });
      card.appendChild(two);
      rest.forEach(function (n) { card.appendChild(n); });
      box.appendChild(card);
    });
  }

  document.querySelectorAll("[data-add]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-add");
      if (!state[t]) state[t] = [];
      if (state[t].length >= 24) { setStatus($("st-" + t), "Maximum 24 items.", "bad"); return; }
      state[t].push(BLANK[t]());
      renderList(t);
    });
  });
  document.querySelectorAll("[data-save]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-save"), st = $("st-" + t);
      if (!state[t]) return;
      setStatus(st, "Saving...");
      api({ action: "save_content", type: t, items: state[t] }).then(function (res) {
        if (res.status !== 200) { setStatus(st, res.body.error || "Could not save.", "bad"); return; }
        state[t] = res.body.items; renderList(t);
        setStatus(st, "Saved. Your website now shows this list.", "ok");
      }).catch(function () { setStatus(st, "Could not reach the server.", "bad"); });
    });
  });
  document.querySelectorAll("[data-reset]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-reset"), st = $("st-" + t);
      if (!confirm("Go back to the original sample data? Your saved changes for this list will be deleted.")) return;
      api({ action: "reset_content", type: t }).then(function (res) {
        if (res.status !== 200) { setStatus(st, res.body.error || "Could not reset.", "bad"); return; }
        state[t] = copy(D[t]); renderList(t);
        setStatus(st, "Reset. The website shows the sample data again.", "ok");
      });
    });
  });
})();
