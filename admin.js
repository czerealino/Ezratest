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
      ["inquiries", "photos", "services", "projects"].forEach(function (n) { $("panel-" + n).hidden = n !== t; });
      if (t === "photos" && !loaded[t]) loadPhotos();
      else if (t !== "inquiries" && t !== "photos" && !loaded[t]) loadContent(t);
    });
  });

  /* ---------- Inquiries ---------- */
  var inquiries = [];
  var UNIT_NAMES = { CA: "CA Business Unit", CW: "CW Business Unit", CM: "CM Business Unit", PTERS: "PTERS Business Unit" };

  var photos = [];
  function renderPhotos() {
    var box = $("photo-grid"); box.innerHTML = "";
    if (!photos.length) { box.appendChild(el("div", "empty", "No photos yet. Add a photo to show it on a business unit page.")); return; }
    photos.forEach(function (photo) {
      var card = el("article", "photo-card");
      var img = document.createElement("img"); img.src = "/api/photos?id=" + encodeURIComponent(photo.id); img.alt = photo.name || photo.unit + " photo"; img.loading = "lazy";
      var meta = el("div", "photo-meta"); meta.appendChild(el("strong", null, photo.unit));
      var remove = el("button", "btn ghost small", "Remove"); remove.type = "button";
      remove.addEventListener("click", function () {
        if (!confirm("Remove this photo from the website? This cannot be undone.")) return;
        remove.disabled = true;
        api({ action: "delete_photo", id: photo.id }).then(function (res) {
          if (res.status !== 200) { setStatus($("st-photos"), res.body.error || "Could not remove photo.", "bad"); remove.disabled = false; return; }
          loadPhotos();
        }).catch(function () { setStatus($("st-photos"), "Could not remove photo.", "bad"); remove.disabled = false; });
      });
      meta.appendChild(remove); card.appendChild(img); card.appendChild(meta); box.appendChild(card);
    });
  }
  function loadPhotos() {
    setStatus($("st-photos"), "Loading...");
    api({ action: "photos" }).then(function (res) {
      if (res.status !== 200) { setStatus($("st-photos"), res.body.error || "Could not load photos.", "bad"); return; }
      photos = Array.isArray(res.body.items) ? res.body.items : [];
      loaded.photos = true; renderPhotos(); setStatus($("st-photos"), "Photos loaded.");
    }).catch(function () { setStatus($("st-photos"), "Could not reach the server.", "bad"); });
  }
  $("refresh-photos").addEventListener("click", loadPhotos);
  document.querySelector(".photo-upload-box").addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); $("photo-file").click(); }
  });
  $("photo-file").addEventListener("change", function () {
    var input = $("photo-file"), file = input.files && input.files[0];
    if (!file) return;
    var accepted = { "image/jpeg": true, "image/png": true, "image/webp": true };
    if (!accepted[file.type]) { setStatus($("st-photos"), "Choose a JPG, PNG, or WebP image.", "bad"); input.value = ""; return; }
    if (file.size > 1024 * 1024) { setStatus($("st-photos"), "Photos must be 1 MB or smaller.", "bad"); input.value = ""; return; }
    setStatus($("st-photos"), "Uploading...");
    var reader = new FileReader();
    reader.onerror = function () { setStatus($("st-photos"), "Could not read this photo.", "bad"); input.value = ""; };
    reader.onload = function () {
      var data = String(reader.result).split(",")[1] || "";
      api({ action: "upload_photo", unit: $("photo-unit").value, name: file.name, mime: file.type, data: data }).then(function (res) {
        if (res.status !== 200) { setStatus($("st-photos"), res.body.error || "Upload failed.", "bad"); return; }
        loaded.photos = true; loadPhotos();
      }).catch(function () { setStatus($("st-photos"), "Upload failed. Please try again.", "bad"); });
      input.value = "";
    };
    reader.readAsDataURL(file);
  });

  function loadInquiries() {
    setStatus($("inq-status"), "Loading...");
    api({ action: "inquiries" }).then(function (res) {
      if (res.status !== 200) { setStatus($("inq-status"), res.body.error || "Could not load.", "bad"); return; }
      setStatus($("inq-status"), "");
      inquiries = (res.body.items || []).map(function (q) { if (!q.status) q.status = "New"; return q; });
      renderInquiries();
    }).catch(function () { setStatus($("inq-status"), "Could not reach the server.", "bad"); });
  }
  function saveInquiryStatus(q, status) {
    return api({ action: "update_inquiry_status", id: q.id, status: status }).then(function (res) {
      if (res.status !== 200) throw new Error(res.body.error || "Could not update status.");
      q.status = status;
      renderInquiries();
    });
  }
  function renderInquiries() {
    $("count").textContent = inquiries.length;
    var box = $("inq-list");
    box.innerHTML = "";
    var term = $("inq-search").value.trim().toLowerCase();
    var filter = $("inq-filter").value;
    var items = inquiries.filter(function (q) {
      var matchesStatus = filter === "All" || (q.status || "New") === filter;
      var searchable = [q.name, q.email, q.phone, q.message].join(" ").toLowerCase();
      return matchesStatus && (!term || searchable.indexOf(term) >= 0);
    });
    if (!items.length) {
      box.appendChild(el("div", "empty", inquiries.length
        ? "No inquiries match your search and status filter."
        : "No inquiries yet. New messages from your website forms will appear here."));
      return;
    }
    items.forEach(function (q) {
      var card = el("div", "inq");
      var top = el("div", "inq-top");
      var who = el("div");
      var name = el("strong", null, q.name);
      who.appendChild(name);
      who.appendChild(el("span", "chip", UNIT_NAMES[q.unit] || q.unit));
      var status = q.status || "New";
      who.appendChild(el("span", "status-badge status-" + status.toLowerCase(), status));
      top.appendChild(who);
      top.appendChild(el("div", "inq-meta", new Date(q.createdAt).toLocaleString()));
      card.appendChild(top);
      var meta = el("div", "inq-meta");
      meta.appendChild(document.createTextNode(q.email + (q.phone ? "  ·  " + q.phone : "")));
      card.appendChild(meta);
      card.appendChild(el("div", "inq-msg", q.message));
      var row = el("div", "btn-row");
      var reply = el("a", "btn small", "Reply in Gmail");
      var replySubject = "Re: " + (UNIT_NAMES[q.unit] || q.unit) + " inquiry from " + q.name;
      var replyBody = "Hi " + q.name + ",\n\n\n\n" + "—\nYour original message:\n" + q.message;
      reply.href = "https://mail.google.com/mail/?view=cm&to=" + encodeURIComponent(q.email) +
        "&su=" + encodeURIComponent(replySubject) + "&body=" + encodeURIComponent(replyBody);
      reply.target = "_blank";
      reply.rel = "noopener noreferrer";
      reply.addEventListener("click", function () {
        if (q.status === "Replied") return;
        saveInquiryStatus(q, "Replied").catch(function (error) {
          setStatus($("inq-status"), error.message || "Could not save reply status.", "bad");
        });
      });
      var stateWrap = el("label", "inq-state");
      stateWrap.appendChild(el("span", "inq-meta", "Status"));
      var stateSelect = el("select");
      ["New", "Replied", "Done"].forEach(function (value) {
        var option = el("option", null, value); option.value = value; stateSelect.appendChild(option);
      });
      stateSelect.value = status;
      stateSelect.setAttribute("aria-label", "Inquiry status for " + q.name);
      stateSelect.addEventListener("change", function () {
        stateSelect.disabled = true;
        saveInquiryStatus(q, stateSelect.value).then(function () {
          setStatus($("inq-status"), "Status saved.", "ok");
        }).catch(function (error) {
          stateSelect.value = q.status || "New";
          setStatus($("inq-status"), error.message || "Could not save status.", "bad");
          stateSelect.disabled = false;
        });
      });
      stateWrap.appendChild(stateSelect);
      var del = el("button", "btn ghost small", "Delete");
      del.type = "button";
      del.addEventListener("click", function () {
        if (!confirm("Delete this inquiry? This cannot be undone.")) return;
        api({ action: "delete_inquiry", id: q.id }).then(function (res) {
          if (res.status === 200) loadInquiries();
          else setStatus($("inq-status"), res.body.error || "Could not delete inquiry.", "bad");
        }).catch(function () { setStatus($("inq-status"), "Could not delete inquiry.", "bad"); });
      });
      row.appendChild(reply); row.appendChild(stateWrap); row.appendChild(del);
      card.appendChild(row);
      box.appendChild(card);
    });
  }
  $("inq-search").addEventListener("input", renderInquiries);
  $("inq-filter").addEventListener("change", renderInquiries);
  $("export-csv").addEventListener("click", function () {
    function csv(value) {
      var text = String(value == null ? "" : value);
      if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    var rows = [["date", "name", "email", "phone", "unit", "message", "status"]];
    inquiries.forEach(function (q) {
      rows.push([q.createdAt || "", q.name, q.email, q.phone, q.unit, q.message, q.status || "New"]);
    });
    var blob = new Blob(["\uFEFF" + rows.map(function (row) { return row.map(csv).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url; link.download = "inquiries.csv"; link.hidden = true;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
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
