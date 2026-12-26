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
  var publishedProjects = null;
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }

  function api(body) {
    var request;
    try {
      request = fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": pw },
        body: JSON.stringify(body)
      });
    } catch (error) {
      console.error("Admin API request could not start:", error);
      return Promise.reject(error);
    }
    return request.catch(function (error) {
      console.error("Admin API request failed:", error);
      throw error;
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; });
    });
  }
  function setStatus(node, text, cls) { node.textContent = text; node.className = "status" + (cls ? " " + cls : ""); }

  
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

  
  var loaded = {};
  document.querySelectorAll(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-tab");
      document.querySelectorAll(".tabs button").forEach(function (x) { x.classList.toggle("on", x === b); });
      ["inquiries", "photos", "services", "projects"].forEach(function (n) { $("panel-" + n).hidden = n !== t; });
      if (t === "inquiries") loadInquiries();
      else if (t === "photos" && !loaded[t]) loadPhotos();
      else if (t !== "inquiries" && t !== "photos" && !loaded[t]) loadContent(t);
    });
  });

  
  var inquiries = [];
  var UNIT_NAMES = { CA: "CA Business Unit", CW: "CW Business Unit", CM: "CM Business Unit", PTERS: "PTERS Business Unit" };

  var photos = [];
  var photoFilter = "All";
  var toastTimer = null;
  var previewClearTimer = null;
  var previewUrls = [];
  var photoUploading = false;
  var photoPreviewReturnFocus = null;
  function showPhotoStatus(message, kind) {
    var node = $("st-photos"); node.textContent = message;
    node.className = "photo-status-line" + (kind ? " " + kind : "");
  }
  function showPhotoToast(message, kind) {
    var toast = $("photo-toast");
    toast.textContent = message; toast.className = "photo-toast" + (kind === "error" ? " error" : "") + " show";
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 3200);
  }
  function photoFilterCounts() {
    var counts = { All: photos.length, CA: 0, CW: 0, CM: 0, PTERS: 0 };
    photos.forEach(function (photo) { if (counts[photo.unit] != null) counts[photo.unit] += 1; });
    return counts;
  }
  function renderPhotoUnitPicker(counts) {
    var select = $("photo-unit"), trigger = $("photo-unit-trigger"), menu = $("photo-unit-menu");
    var selected = select.value;
    $("photo-unit-trigger-value").textContent = selected;
    trigger.classList.remove("photo-unit-trigger-ca", "photo-unit-trigger-cw", "photo-unit-trigger-cm", "photo-unit-trigger-pters");
    trigger.classList.add("photo-unit-trigger-" + selected.toLowerCase());
    menu.innerHTML = "";
    ["CA", "CW", "CM", "PTERS"].forEach(function (unit) {
      var option = el("div", "photo-unit-option"); option.setAttribute("role", "option");
      option.classList.add("photo-unit-option-" + unit.toLowerCase());
      option.setAttribute("aria-selected", selected === unit ? "true" : "false"); option.tabIndex = -1;
      option.appendChild(el("span", "photo-unit-option-code", unit));
      option.appendChild(el("span", "photo-unit-option-count", String(counts[unit] || 0)));
      option.appendChild(el("span", "photo-unit-option-check", selected === unit ? "✓" : ""));
      option.addEventListener("click", function () {
        if (select.value !== unit) {
          select.value = unit;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
        closePhotoUnitPicker(true);
      });
      menu.appendChild(option);
    });
    trigger.disabled = select.disabled;
  }
  function closePhotoUnitPicker(returnFocus) {
    var trigger = $("photo-unit-trigger"), menu = $("photo-unit-menu");
    menu.hidden = true; trigger.setAttribute("aria-expanded", "false");
    if (returnFocus) trigger.focus();
  }
  function openPhotoUnitPicker(focusSelected) {
    var trigger = $("photo-unit-trigger"), menu = $("photo-unit-menu");
    if (trigger.disabled) return;
    menu.hidden = false; trigger.setAttribute("aria-expanded", "true");
    if (focusSelected) {
      var option = menu.querySelector('[aria-selected="true"]');
      if (option) option.focus();
    }
  }
  function movePhotoUnitPickerFocus(direction, edge) {
    var options = $("photo-unit-menu").querySelectorAll('[role="option"]');
    if (!options.length) return;
    var activeIndex = Array.prototype.indexOf.call(options, document.activeElement);
    var nextIndex = edge === "first" ? 0 : (edge === "last" ? options.length - 1 :
      (activeIndex < 0 ? 0 : (activeIndex + direction + options.length) % options.length));
    options[nextIndex].focus();
  }
  function renderPhotoFilters() {
    var box = $("photo-filter-chips"), counts = photoFilterCounts(); box.innerHTML = "";
    box.hidden = photos.length === 0;
    ["All", "CA", "CW", "CM", "PTERS"].forEach(function (unit) {
      var button = el("button", "photo-filter-chip"); button.type = "button";
      button.setAttribute("aria-pressed", photoFilter === unit ? "true" : "false");
      button.appendChild(document.createTextNode(unit));
      button.appendChild(el("span", "photo-filter-count", String(counts[unit])));
      button.addEventListener("click", function () {
        photoFilter = unit;
        if (unit !== "All") $("photo-unit").value = unit;
        renderPhotoFilters(); renderPhotos();
      });
      box.appendChild(button);
    });
    renderPhotoUnitPicker(counts);
    $("photo-total").textContent = photos.length + (photos.length === 1 ? " photo" : " photos");
  }
  function showPhotoSkeletons() {
    var box = $("photo-grid"); box.innerHTML = "";
    box.setAttribute("aria-busy", "true");
    for (var i = 0; i < 8; i++) {
      var skeleton = el("div", "photo-skeleton"); skeleton.setAttribute("aria-hidden", "true");
      skeleton.appendChild(el("div", "photo-skeleton-thumb")); skeleton.appendChild(el("div", "photo-skeleton-line")); box.appendChild(skeleton);
    }
  }
  function showFeaturePhoto(src, label, alt) {
    var image = $("photo-feature-image"); image.src = src; image.alt = alt || "Photo preview"; image.hidden = false;
    $("photo-feature-preview").classList.add("has-preview");
    $("photo-feature-empty").hidden = true;
    var tag = $("photo-feature-tag"); tag.textContent = label || "Preview"; tag.hidden = false;
  }
  function showStoredFeaturePhoto() {
    var selectedUnit = $("photo-unit").value;
    var featured = photos.find(function (photo) { return photo.unit === selectedUnit; });
    if (featured) showFeaturePhoto("/api/photos?id=" + encodeURIComponent(featured.id), featured.unit + " photo", featured.name || featured.unit + " photo");
    else {
      $("photo-feature-image").removeAttribute("src"); $("photo-feature-image").hidden = true;
      $("photo-feature-preview").classList.remove("has-preview");
      $("photo-feature-empty").hidden = false; $("photo-feature-tag").hidden = true;
    }
  }
  function openPhotoPreview(photo) {
    var lightbox = $("photo-lightbox"), img = $("photo-lightbox-image");
    photoPreviewReturnFocus = document.activeElement;
    img.src = "/api/photos?id=" + encodeURIComponent(photo.id); img.alt = photo.name || photo.unit + " photo";
    lightbox.hidden = false; document.body.style.overflow = "hidden"; $("photo-lightbox-close").focus();
  }
  function closePhotoPreview() {
    var lightbox = $("photo-lightbox"); if (lightbox.hidden) return;
    lightbox.hidden = true; $("photo-lightbox-image").removeAttribute("src"); document.body.style.overflow = "";
    if (photoPreviewReturnFocus && photoPreviewReturnFocus.focus) photoPreviewReturnFocus.focus();
    photoPreviewReturnFocus = null;
  }
  function renderPhotos() {
    var box = $("photo-grid"); box.innerHTML = "";
    box.setAttribute("aria-busy", "false");
    showStoredFeaturePhoto();
    renderPhotoFilters();
    var visible = photos.filter(function (photo) { return photoFilter === "All" || photo.unit === photoFilter; });
    if (!visible.length) {
      var empty = el("div", "photo-empty");
      empty.appendChild(el("span", "photo-empty-icon", "▧"));
      empty.appendChild(el("strong", null, photos.length ? "No photos for this unit yet" : "Your photo library is empty"));
      empty.appendChild(el("p", null, photos.length ? "Choose another filter or add a photo for this unit." : "Add a photo and it will appear on the selected business unit page."));
      var add = el("button", "btn small", "Add a photo"); add.type = "button"; add.addEventListener("click", function () { $("photo-file").click(); });
      empty.appendChild(add); box.appendChild(empty); return;
    }
    visible.forEach(function (photo) {
      var card = el("article", "photo-card"); card.dataset.photoId = photo.id;
      var preview = el("button", "photo-preview-button"); preview.type = "button"; preview.setAttribute("aria-label", "Preview " + (photo.name || photo.unit + " photo"));
      var img = document.createElement("img"); img.className = "photo-card-image"; img.src = "/api/photos?id=" + encodeURIComponent(photo.id); img.alt = ""; img.loading = "lazy";
      preview.appendChild(img); preview.appendChild(el("span", "photo-unit-badge", photo.unit));
      preview.addEventListener("click", function () { openPhotoPreview(photo); });
      var footer = el("div", "photo-card-footer"); footer.appendChild(el("span", "photo-card-name", photo.name || (photo.unit + " photo")));
      var remove = el("button", "btn ghost small photo-remove", "Remove"); remove.type = "button"; remove.setAttribute("aria-label", "Remove " + (photo.name || photo.unit + " photo"));
      remove.addEventListener("click", function () {
        if (!confirm("Remove this photo from the website? This cannot be undone.")) return;
        remove.disabled = true;
        api({ action: "delete_photo", id: photo.id }).then(function (res) {
          if (res.status !== 200) { showPhotoStatus(res.body.error || "Could not remove photo.", "error"); showPhotoToast(res.body.error || "Could not remove photo.", "error"); remove.disabled = false; return; }
          card.classList.add("is-removing"); showPhotoToast("Photo removed.");
          setTimeout(function () { photos = photos.filter(function (item) { return item.id !== photo.id; }); renderPhotos(); showPhotoStatus("Photo removed from the library.", "success"); }, 230);
        }).catch(function () { showPhotoStatus("Could not remove photo.", "error"); showPhotoToast("Could not remove photo.", "error"); remove.disabled = false; });
      });
      footer.appendChild(remove); card.appendChild(preview); card.appendChild(footer); box.appendChild(card);
    });
  }
  function loadPhotos(preserveStatus) {
    if (!preserveStatus) showPhotoStatus("Loading photos…"); showPhotoSkeletons();
    api({ action: "photos" }).then(function (res) {
      if (res.status !== 200) { photos = []; renderPhotos(); showPhotoStatus(res.body.error || "Could not load photos.", "error"); return; }
      photos = Array.isArray(res.body.items) ? res.body.items : [];
      loaded.photos = true; renderPhotos(); if (!preserveStatus) showPhotoStatus("Photos loaded · " + photos.length + (photos.length === 1 ? " photo" : " photos"), "success");
    }).catch(function () { photos = []; renderPhotos(); showPhotoStatus("Could not reach the server.", "error"); });
  }
  $("refresh-photos").addEventListener("click", loadPhotos);
  $("photo-unit").addEventListener("change", function () {
    showStoredFeaturePhoto(); renderPhotoUnitPicker(photoFilterCounts());
  });
  renderPhotoUnitPicker(photoFilterCounts());
  $("photo-unit-trigger").addEventListener("click", function () {
    if (this.getAttribute("aria-expanded") === "true") closePhotoUnitPicker(false);
    else openPhotoUnitPicker(false);
  });
  $("photo-unit-trigger").addEventListener("keydown", function (event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault(); openPhotoUnitPicker(true);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (this.getAttribute("aria-expanded") === "true") openPhotoUnitPicker(true);
      else openPhotoUnitPicker(true);
    } else if (event.key === "Escape" && this.getAttribute("aria-expanded") === "true") {
      event.preventDefault(); closePhotoUnitPicker(false);
    } else if (event.key === "Tab") closePhotoUnitPicker(false);
  });
  $("photo-unit-menu").addEventListener("keydown", function (event) {
    if (event.key === "ArrowDown") { event.preventDefault(); movePhotoUnitPickerFocus(1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); movePhotoUnitPickerFocus(-1); }
    else if (event.key === "Home") { event.preventDefault(); movePhotoUnitPickerFocus(0, "first"); }
    else if (event.key === "End") { event.preventDefault(); movePhotoUnitPickerFocus(0, "last"); }
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (event.target.click) event.target.click(); }
    else if (event.key === "Escape") { event.preventDefault(); closePhotoUnitPicker(true); }
    else if (event.key === "Tab") {
      closePhotoUnitPicker(true);
      if (event.shiftKey) event.preventDefault();
    }
  });
  document.addEventListener("click", function (event) {
    if (!$("photo-unit-picker").contains(event.target)) closePhotoUnitPicker(false);
  });
  function addPreview(file) {
    var url = URL.createObjectURL(file); previewUrls.push(url);
    if (previewUrls.length === 1) showFeaturePhoto(url, "Selected preview", file.name);
    var item = el("div", "photo-preview-item"), img = document.createElement("img"); img.src = url; img.alt = "Preview of " + file.name;
    var info = el("div", "photo-preview-info"); info.appendChild(el("strong", null, file.name));
    var status = el("small", null, "Queued"); info.appendChild(status); item.appendChild(img); item.appendChild(info); $("photo-preview-list").appendChild(item);
    return { item: item, status: status };
  }
  function readPhoto(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader(); reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(new Error("Could not read " + file.name + ".")); }; reader.readAsDataURL(file);
    });
  }
  function sendPhoto(body, onProgress) {
    return new Promise(function (resolve, reject) {
      var request = new XMLHttpRequest(); request.open("POST", "/api/admin", true);
      request.setRequestHeader("Content-Type", "application/json"); request.setRequestHeader("x-admin-password", pw);
      request.upload.onprogress = function (event) { if (event.lengthComputable) onProgress(event.loaded / event.total); };
      request.onload = function () {
        var response = {}; try { response = JSON.parse(request.responseText || "{}"); } catch (e) {}
        resolve({ status: request.status, body: response });
      };
      request.onerror = function () { reject(new Error("Upload failed. Check your connection and try again.")); };
      request.send(JSON.stringify(body));
    });
  }
  function clearPreviewFiles() {
    clearTimeout(previewClearTimer); previewClearTimer = null;
    previewUrls.forEach(function (url) { URL.revokeObjectURL(url); }); previewUrls = [];
    $("photo-preview-list").innerHTML = ""; $("photo-upload-feedback").hidden = true;
    $("photo-progress-wrap").hidden = true; $("photo-upload-errors").innerHTML = "";
    showStoredFeaturePhoto();
  }
  function handlePhotoFiles(fileList) {
    if (photoUploading) { showPhotoToast("Wait for the current upload to finish.", "error"); return; }
    var files = Array.prototype.slice.call(fileList || []); if (!files.length) return;
    clearPreviewFiles(); $("photo-upload-feedback").hidden = false;
    var valid = [], errors = $("photo-upload-errors");
    files.forEach(function (file) {
      var supported = ["image/jpeg", "image/png", "image/webp"].indexOf(file.type) >= 0;
      if (!supported) { errors.appendChild(el("li", null, file.name + ": choose a JPG, PNG, or WebP image.")); return; }
      if (file.size > 1024 * 1024) { errors.appendChild(el("li", null, file.name + ": exceeds the 1 MB limit.")); return; }
      valid.push({ file: file, preview: addPreview(file) });
    });
    if (errors.children.length) showPhotoStatus(errors.children.length + " file(s) need attention. Supported images must be 1 MB or smaller.", "error");
    if (!valid.length) { if (!errors.children.length) clearPreviewFiles(); showPhotoToast("No valid photos to upload.", "error"); return; }
    var progress = $("photo-progress-wrap"), bar = $("photo-progress-bar"), text = $("photo-progress-text"), track = progress.querySelector(".photo-progress");
    progress.hidden = false; track.setAttribute("aria-valuenow", "0"); bar.style.width = "0%";
    photoUploading = true; $("photo-file").disabled = true; dropzone.setAttribute("aria-disabled", "true");
    $("photo-unit").disabled = true; $("photo-unit-trigger").disabled = true; closePhotoUnitPicker(false); $("refresh-photos").disabled = true;
    var unit = $("photo-unit").value, uploaded = 0;
    function uploadNext(index) {
      if (index >= valid.length) {
        photoUploading = false; $("photo-file").disabled = false; dropzone.removeAttribute("aria-disabled");
        $("photo-unit").disabled = false; $("photo-unit-trigger").disabled = false; $("refresh-photos").disabled = false;
        bar.style.width = "100%"; track.setAttribute("aria-valuenow", "100"); text.textContent = "Complete";
        if (uploaded) { showPhotoToast(uploaded + (uploaded === 1 ? " photo uploaded." : " photos uploaded.")); loadPhotos(true); }
        if (errors.children.length) showPhotoStatus("Some files could not be uploaded. See the messages above.", "error");
        else showPhotoStatus(uploaded + (uploaded === 1 ? " photo uploaded successfully." : " photos uploaded successfully."), "success");
        if (!uploaded) showPhotoToast("No photos were uploaded. Review the errors above.", "error");
        if (!errors.children.length) previewClearTimer = setTimeout(clearPreviewFiles, 1800);
        return;
      }
      var entry = valid[index]; entry.preview.status.textContent = "Uploading…";
      text.textContent = "Uploading " + (index + 1) + " of " + valid.length;
      readPhoto(entry.file).then(function (dataUrl) {
        var data = dataUrl.split(",")[1] || "";
        return sendPhoto({ action: "upload_photo", unit: unit, name: entry.file.name, mime: entry.file.type, data: data }, function (fraction) {
          var percent = Math.round(((index + fraction) / valid.length) * 100); bar.style.width = percent + "%"; track.setAttribute("aria-valuenow", String(percent));
        });
      }).then(function (res) {
        if (res.status !== 200) throw new Error(res.body.error || "Upload failed for " + entry.file.name + ".");
        uploaded += 1; entry.preview.status.textContent = "Uploaded"; uploadNext(index + 1);
      }).catch(function (error) {
        entry.preview.status.textContent = "Failed"; entry.preview.status.className = "failed"; errors.appendChild(el("li", null, entry.file.name + ": " + error.message));
        var percent = Math.round(((index + 1) / valid.length) * 100); bar.style.width = percent + "%"; track.setAttribute("aria-valuenow", String(percent)); uploadNext(index + 1);
      });
    }
    uploadNext(0);
  }
  $("photo-file").addEventListener("change", function () { handlePhotoFiles($("photo-file").files); $("photo-file").value = ""; });
  var dropzone = $("photo-dropzone");
  dropzone.addEventListener("keydown", function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); $("photo-file").click(); } });
  ["dragenter", "dragover"].forEach(function (type) { dropzone.addEventListener(type, function (event) { event.preventDefault(); event.stopPropagation(); dropzone.classList.add("is-dragover"); }); });
  ["dragleave", "dragend"].forEach(function (type) { dropzone.addEventListener(type, function (event) { event.preventDefault(); event.stopPropagation(); dropzone.classList.remove("is-dragover"); }); });
  dropzone.addEventListener("drop", function (event) { event.preventDefault(); event.stopPropagation(); dropzone.classList.remove("is-dragover"); handlePhotoFiles(event.dataTransfer.files); });
  $("photo-lightbox-close").addEventListener("click", closePhotoPreview);
  $("photo-lightbox").addEventListener("click", function (event) { if (event.target === $("photo-lightbox")) closePhotoPreview(); });
  document.addEventListener("keydown", function (event) { if (event.key === "Escape") closePhotoPreview(); });

  function loadInquiries() {
    setStatus($("inq-status"), "Loading...");
    api({ action: "inquiries" }).then(function (res) {
      if (res.status !== 200) { setStatus($("inq-status"), res.body.error || "Could not load.", "bad"); return; }
      setStatus($("inq-status"), "");
      inquiries = (Array.isArray(res.body.items) ? res.body.items : []).filter(function (q) {
        return q && typeof q === "object" && !Array.isArray(q);
      }).map(function (q) {
        if (["New", "Replied", "Done"].indexOf(q.status) < 0) q.status = "New";
        return q;
      });
      renderInquiries();
    }).catch(function (error) {
      console.error("Could not load inquiries:", error);
      setStatus($("inq-status"), "Could not load inquiries. Check the browser console for details.", "bad");
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && !$("panel-inquiries").hidden) loadInquiries();
  });
  function saveInquiryStatus(q, status) {
    return api({ action: "update_inquiry_status", id: q.id, status: status }).then(function (res) {
      if (res.status !== 200) throw new Error(res.body.error || "Could not update status.");
      q.status = status;
      renderInquiries();
    });
  }
  function inquiryDateInManila(value) {
    if (!value) return "";
    var date = new Date(value);
    return isNaN(date.getTime()) ? "" : date.toLocaleString("en-PH", {
      timeZone: "Asia/Manila", year: "numeric", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: true
    });
  }
  function renderInquiries() {
    $("count").textContent = inquiries.length;
    var box = $("inq-list");
    box.innerHTML = "";
    var term = $("inq-search").value.trim().toLowerCase();
    var filter = $("inq-filter").value;
    var unitFilter = $("inq-unit-filter").value;
    var items = inquiries.filter(function (q) {
      var matchesStatus = filter === "All" || (q.status || "New") === filter;
      var matchesUnit = unitFilter === "All" || q.unit === unitFilter;
      var searchable = [q.name, q.email, q.phone, q.unit, q.message].join(" ").toLowerCase();
      return matchesStatus && matchesUnit && (!term || searchable.indexOf(term) >= 0);
    });
    if (!items.length) {
      box.appendChild(el("div", "empty", inquiries.length
        ? "No inquiries match these filters. Choose All statuses to see new inquiries."
        : "No inquiries yet. New messages from your website forms will appear here."));
      return;
    }
    items.forEach(function (q) {
      var card = el("div", "inq");
      var top = el("div", "inq-top");
      var who = el("div");
      var name = el("strong", null, q.name);
      who.appendChild(name);
      var unitChip = el("span", "chip unit-chip", UNIT_NAMES[q.unit] || q.unit);
      if (q.unit) unitChip.classList.add("unit-chip-" + String(q.unit).toLowerCase().replace(/[^a-z0-9_-]+/g, "-"));
      who.appendChild(unitChip);
      var status = q.status || "New";
      who.appendChild(el("span", "status-badge status-" + status.toLowerCase(), status));
      top.appendChild(who);
      top.appendChild(el("div", "inq-meta", inquiryDateInManila(q.createdAt)));
      card.appendChild(top);
      var meta = el("div", "inq-meta");
      meta.appendChild(document.createTextNode(q.email + (q.phone ? "  ·  " + q.phone : "")));
      card.appendChild(meta);
      card.appendChild(el("div", "inq-msg", q.message));
      var row = el("div", "btn-row");
      var reply = el("a", "btn small reply-gmail-btn", "Reply in Gmail");
      var replySubject = "Re: " + (UNIT_NAMES[q.unit] || q.unit) + " inquiry from " + q.name;
      var replyBody = "Hi " + q.name + ",\n\n\n\n" + "—\nYour original message:\n" + q.message;
      reply.href = "https://mail.google.com/mail/?view=cm&to=" + encodeURIComponent(q.email) +
        "&su=" + encodeURIComponent(replySubject) + "&body=" + encodeURIComponent(replyBody);
      reply.target = "_blank";
      reply.rel = "noopener noreferrer";
      reply.addEventListener("click", function () {
        if ((q.status || "New") !== "New") return;
        q.status = "Replied";
        var badge = reply.closest(".inq").querySelector(".status-badge");
        var select = reply.closest(".inq").querySelector(".inq-state select");
        badge.textContent = "Replied"; badge.className = "status-badge status-replied";
        if (select) select.value = "Replied";
        saveInquiryStatus(q, "Replied").then(function () {
          setStatus($("inq-status"), "Status saved as Replied.", "ok");
        }).catch(function (error) {
          q.status = "New";
          renderInquiries();
          setStatus($("inq-status"), error.message || "Could not save reply status.", "bad");
        });
      });
      var stateWrap = el("label", "inq-state");
      stateWrap.appendChild(el("span", "inq-meta", "Status"));
      var stateSelect = el("select");
      var allowedStatuses = status === "New" ? ["New", "Replied", "Done"] :
        (status === "Replied" ? ["Replied", "Done"] : ["Done"]);
      allowedStatuses.forEach(function (value) {
        var option = el("option", null, value); option.value = value; stateSelect.appendChild(option);
      });
      stateSelect.value = status;
      stateSelect.disabled = status === "Done";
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
  $("inq-filter").addEventListener("change", loadInquiries);
  $("inq-unit-filter").addEventListener("change", loadInquiries);
  $("export-csv").addEventListener("click", function () {
    function csv(value) {
      var text = String(value == null ? "" : value);
      if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    var rows = [["date", "name", "email", "phone", "unit", "message", "status"]];
    inquiries.forEach(function (q) {
      rows.push([inquiryDateInManila(q.createdAt), q.name, q.email, q.phone, q.unit, q.message, q.status || "New"]);
    });
    var blob = new Blob(["\uFEFF" + rows.map(function (row) { return row.map(csv).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url; link.download = "inquiries.csv"; link.hidden = true;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
  $("refresh").addEventListener("click", loadInquiries);

  
  var FIELDS = {
    services: [
      ["title", "Title", "text"], ["blurb", "Short description", "text"],
      ["desc", "Details", "textarea"], ["image", "Photo", "image"], ["points", "Highlights", "points"]
    ],
    projects: [
      ["title", "Title", "text"], ["tag", "Label", "text"],
      ["desc", "Description", "textarea"], ["image", "Photo", "image"]
    ]
  };
  var BLANK = {
    services: function () { return { id: "", title: "New service", blurb: "", desc: "", image: "images/booth-truck.jpg", points: [] }; },
    projects: function () { return { id: "", title: "New project", tag: "Project", desc: "", image: "", images: [], pos: "center center" }; }
  };

  function loadContent(type) {
    var st = $("st-" + type);
    setStatus(st, "Loading...");
    api({ action: "get_content", type: type }).then(function (res) {
      if (res.status !== 200) { setStatus(st, res.body.error || "Could not load.", "bad"); return; }
      loaded[type] = true;
      if (res.body.items) { state[type] = res.body.items; setStatus(st, "Saved data loaded."); }
      else {
        state[type] = copy(D[type]);
        setStatus(st, type === "projects" ? "Showing sample projects. New projects stay drafts until you click Save project." : "Showing sample data. Click Save to start using the database for this list.");
      }
      if (type === "projects") publishedProjects = copy(state.projects);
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

  function imageControl(item, allowUpload) {
    var wrap = el("div");
    var sel = el("select");
    IMAGES.forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; sel.appendChild(op); });
    var cu = el("option", null, "Use my own link (https://...)"); cu.value = "__custom"; sel.appendChild(cu);
    var url = el("input"); url.type = "text"; url.placeholder = "https://example.com/photo.jpg"; url.style.marginTop = "8px";
    var known = IMAGES.some(function (o) { return o[0] === item.image; });
    sel.value = known ? item.image : "__custom";
    url.value = known ? "" : item.image;
    url.hidden = known;
    var preview = allowUpload ? el("img", "project-image-feature-image") : null;
    var previewFrame = allowUpload ? el("div", "project-image-feature-preview photo-feature-preview") : null;
    var previewEmpty = allowUpload ? el("div", "photo-feature-empty") : null;
    var previewTag = allowUpload ? el("span", "project-image-feature-tag") : null;
    if (allowUpload) {
      previewEmpty.setAttribute("aria-hidden", "true");
      var previewIcon = el("span", "photo-feature-icon");
      previewIcon.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></svg>';
      previewEmpty.appendChild(previewIcon);
      previewEmpty.appendChild(el("strong", null, "Photo preview"));
      previewEmpty.appendChild(el("small", null, "Select or upload a photo to preview it here."));
      previewFrame.appendChild(previewEmpty);
      previewFrame.appendChild(preview);
      previewFrame.appendChild(previewTag);
    }
    function updatePreview() {
      if (!preview) return;
      preview.hidden = !item.image;
      previewEmpty.hidden = !!item.image;
      previewTag.hidden = !item.image;
      previewTag.textContent = item.tag || "Project photo";
      previewFrame.classList.toggle("has-preview", !!item.image);
      if (item.image) preview.src = item.image;
    }
    if (!allowUpload) {
      sel.addEventListener("change", function () {
        if (sel.value === "__custom") { url.hidden = false; item.image = url.value; }
        else { url.hidden = true; item.image = sel.value; }
        updatePreview();
      });
      url.addEventListener("input", function () { item.image = url.value; updatePreview(); });
      wrap.appendChild(sel); wrap.appendChild(url);
    }
    if (allowUpload) {
      var tools = el("div", "project-image-tools");
      var upload = el("button", "btn small project-image-upload", "Upload picture"); upload.type = "button";
      var removePicture = el("button", "btn ghost small project-image-remove", "Remove picture"); removePicture.type = "button";
      var file = el("input", "project-image-file"); file.type = "file"; file.accept = "image/jpeg,image/png,image/webp"; file.hidden = true;
      var extraPreviews = el("div", "project-image-extra-previews");
      var status = el("small", "hint project-image-status", "JPG, PNG or WebP · 1 MB max. Save this project to publish changes.");
      function updateImageButtons() {
        removePicture.disabled = !item.image;
      }
      function renderExtraPreviews() {
        extraPreviews.innerHTML = "";
        item.images = Array.isArray(item.images) ? item.images : [];
        item.images.forEach(function (src, imageIndex) {
          var entry = el("div", "project-image-extra");
          var image = el("img", "project-image-preview"); image.src = src; image.alt = "Additional project picture " + (imageIndex + 1);
          var remove = el("button", "btn ghost small project-image-remove", "Remove"); remove.type = "button";
          remove.addEventListener("click", function () {
            item.images.splice(imageIndex, 1); renderExtraPreviews(); updateImageButtons();
            status.textContent = "Picture removed from this draft. Click Save project to publish."; status.className = "hint project-image-status success";
          });
          entry.appendChild(image); entry.appendChild(remove); extraPreviews.appendChild(entry);
        });
      }
      removePicture.addEventListener("click", function () {
        if (!item.image) return;
        item.image = ""; updatePreview(); updateImageButtons();
        status.textContent = "Picture removed from this draft. Click Save project to publish."; status.className = "hint project-image-status success";
      });
      upload.addEventListener("click", function () { file.click(); });
      file.addEventListener("change", function () {
        var chosen = file.files && file.files[0];
        if (!chosen) return;
        if (["image/jpeg", "image/png", "image/webp"].indexOf(chosen.type) < 0) {
          status.textContent = "Choose a JPG, PNG or WebP image."; status.className = "hint project-image-status bad"; file.value = ""; return;
        }
        if (chosen.size > 1024 * 1024) {
          status.textContent = "This image is larger than 1 MB."; status.className = "hint project-image-status bad"; file.value = ""; return;
        }
        upload.disabled = true; status.textContent = "Uploading picture…"; status.className = "hint project-image-status";
        readPhoto(chosen).then(function (dataUrl) {
          return api({ action: "upload_project_photo", mime: chosen.type, name: chosen.name, data: dataUrl.split(",")[1] || "" });
        }).then(function (res) {
          if (res.status !== 200) throw new Error(res.body.error || "Could not upload this picture.");
          item.image = res.body.image; updatePreview();
          status.textContent = "Picture uploaded to this draft. Click Save project to publish it."; status.className = "hint project-image-status success";
          updateImageButtons();
        }).catch(function (error) {
          status.textContent = error.message || "Could not upload this picture."; status.className = "hint project-image-status bad";
        }).then(function () { upload.disabled = false; file.value = ""; });
      });
      tools.appendChild(upload); tools.appendChild(removePicture); tools.appendChild(file); tools.appendChild(status);
      wrap.appendChild(tools); wrap.appendChild(previewFrame); wrap.appendChild(extraPreviews); updatePreview(); renderExtraPreviews();
      updateImageButtons();
    }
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

  function applyProjectUnitColors(card, tag) {
    var text = String(tag || "").toLowerCase();
    var unit = /(^|[^a-z])ca([^a-z]|$)/.test(text) ? "ca" : /(^|[^a-z])cw([^a-z]|$)/.test(text) ? "cw" : /(^|[^a-z])cm([^a-z]|$)/.test(text) ? "cm" : /(^|[^a-z])pters([^a-z]|$)/.test(text) ? "pters" : "";
    card.querySelectorAll(".project-unit-action").forEach(function (button) {
      button.classList.remove("project-unit-ca", "project-unit-cw", "project-unit-cm", "project-unit-pters");
      if (unit) button.classList.add("project-unit-" + unit);
    });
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
      if (type !== "projects") {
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
      }
      var rm = el("button", null, "Remove"); rm.type = "button";
      if (type === "projects") rm.classList.add("project-remove-button", "project-unit-action");
      rm.addEventListener("click", function () {
        if (!confirm(type === "projects" ? "Delete this project from the website?" : "Remove this item? (It is only deleted for good after you click Save.)")) return;
        items.splice(idx, 1); renderList(type);
        if (type === "projects") {
          var status = $("st-projects");
          var publishedIndex = (publishedProjects || []).findIndex(function (project) { return project.id === item.id; });
          if (publishedIndex < 0) { setStatus(status, "Draft project removed.", "ok"); return; }
          var nextPublished = copy(publishedProjects); nextPublished.splice(publishedIndex, 1);
          setStatus(status, "Removing project from the website…");
          api({ action: "save_content", type: "projects", items: nextPublished }).then(function (res) {
            if (res.status !== 200) throw new Error(res.body.error || "Could not remove the project.");
            publishedProjects = res.body.items;
            setStatus(status, "Project removed from the website.", "ok");
          }).catch(function (error) { setStatus(status, error.message || "Could not remove the project.", "bad"); });
        }
      });
      tools.appendChild(rm);
      if (type === "projects") {
        var saveProject = el("button", "btn small project-save-button project-unit-action", "Save project"); saveProject.type = "button";
        saveProject.addEventListener("click", function () {
          var nextPublished = copy(publishedProjects || []);
          var publishedIndex = nextPublished.findIndex(function (project) { return project.id === item.id; });
          if (publishedIndex < 0) nextPublished.unshift(copy(item));
          else {
            var prior = nextPublished[publishedIndex];
            var pictureChanged = prior.image !== item.image || JSON.stringify(prior.images || []) !== JSON.stringify(item.images || []);
            if (pictureChanged) {
              nextPublished.splice(publishedIndex, 1);
              nextPublished.unshift(copy(item));
            } else nextPublished[publishedIndex] = copy(item);
          }
          saveProject.disabled = true;
          setStatus($("st-projects"), "Saving project…");
          api({ action: "save_content", type: "projects", items: nextPublished }).then(function (res) {
            if (res.status !== 200) throw new Error(res.body.error || "Could not save this project.");
            publishedProjects = res.body.items;
            var currentProjects = state.projects.slice();
            state.projects = publishedProjects.map(function (project) {
              return currentProjects.find(function (current) { return current.id === project.id; }) || project;
            });
            currentProjects.forEach(function (current) {
              if (!publishedProjects.some(function (project) { return project.id === current.id; })) state.projects.push(current);
            });
            setStatus($("st-projects"), "Project saved and published on the website.", "ok");
            renderList("projects");
          }).catch(function (error) {
            saveProject.disabled = false;
            setStatus($("st-projects"), error.message || "Could not save this project.", "bad");
          });
        });
        tools.appendChild(saveProject);
      }
      head.appendChild(tools);
      card.appendChild(head);

      var simple = [], rest = [];
      FIELDS[type].forEach(function (f) {
        var k = f[0], label = f[1], kind = f[2], node;
        if (kind === "image") node = imageControl(item, type === "projects");
        else if (kind === "points") node = pointsControl(item);
        else if (kind === "textarea") { node = el("textarea"); node.value = item[k] || ""; node.addEventListener("input", function () { item[k] = node.value; }); }
        else {
          node = el("input"); node.type = kind === "number" ? "number" : "text"; if (kind === "number") node.min = "0";
          node.value = item[k] == null ? "" : item[k];
          node.addEventListener("input", function () {
            item[k] = kind === "number" ? Number(node.value) : node.value;
            if (k === "title") head.firstChild.textContent = (idx + 1) + ". " + (node.value || "Untitled");
            if (k === "tag") {
              var photoTag = card.querySelector(".project-image-feature-tag");
              if (photoTag) photoTag.textContent = node.value || "Project photo";
              if (type === "projects") applyProjectUnitColors(card, node.value);
            }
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
      if (type === "projects") applyProjectUnitColors(card, item.tag);
    });
  }

  document.querySelectorAll("[data-add]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-add");
      if (!loaded[t] || !state[t]) {
        setStatus($("st-" + t), "The list is still loading. Try adding again in a moment.", "bad");
        return;
      }
      if (state[t].length >= 24) { setStatus($("st-" + t), "Maximum 24 items.", "bad"); return; }
      var newItem = BLANK[t]();
      if (t === "projects") {
        newItem.id = "draft-project-" + Date.now();
        state[t].unshift(newItem);
      } else state[t].push(newItem);
      renderList(t);
      if (t === "projects") {
        setStatus($("st-projects"), "Draft added. It will appear on the website after you click Save project.");
      }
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
        if (t === "projects") publishedProjects = copy(D.projects);
        setStatus(st, "Reset. The website shows the sample data again.", "ok");
      });
    });
  });
})();
