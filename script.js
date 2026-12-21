(function () {

  /* ---------- Public, read-only business unit photos ---------- */
  if (document.querySelector("[data-unit-gallery]")) {
    var galleries = document.querySelectorAll("[data-unit-gallery]");
    fetch("/api/photos", { headers: { Accept: "application/json" }, cache: "no-store" })
    .then(function (r) {
      if (!r.ok) throw new Error("Photo gallery is temporarily unavailable.");
      return r.json();
    })
    .then(function (j) {
      if (!j || !Array.isArray(j.items)) throw new Error("Photo gallery returned an invalid response.");
      galleries.forEach(function (frame) {
        var unit = frame.getAttribute("data-unit-gallery");
        var items = j.items.filter(function (photo) { return photo.unit === unit; });
        if (!items.length) { frame.hidden = true; return; }
        initUnitPhotoSlider(frame, unit, items);
      });
    }).catch(function () {
      galleries.forEach(function (frame) {
        frame.hidden = true;
      });
    });
  }

  function initUnitPhotoSlider(frame, unit, items) {
    var count = items.length;
    var index = 0;
    var touchStartX = null;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    var viewport = document.createElement("div"); viewport.className = "unit-slider-viewport";
    var slider = document.createElement("div"); slider.className = "unit-slider";
    slider.setAttribute("role", "region"); slider.setAttribute("aria-roledescription", "carousel");
    slider.setAttribute("aria-label", unit + " photo gallery"); slider.tabIndex = 0;
    var track = document.createElement("div"); track.className = "unit-slider-track";
    var counter = document.createElement("span"); counter.className = "unit-slider-counter";
    counter.setAttribute("aria-live", "off");

    items.forEach(function (photo, i) {
      var slide = document.createElement("div"); slide.className = "unit-slider-slide";
      slide.setAttribute("role", "group"); slide.setAttribute("aria-roledescription", "slide");
      slide.setAttribute("aria-label", (i + 1) + " of " + count);
      var img = document.createElement("img");
      img.src = "/api/photos?id=" + encodeURIComponent(photo.id);
      img.alt = photo.name || unit + " business unit photo " + (i + 1);
      img.loading = i === 0 ? "eager" : "lazy";
      slide.appendChild(img); track.appendChild(slide);
    });
    viewport.appendChild(track);
    viewport.appendChild(counter);
    slider.appendChild(viewport);

    var dots = [];
    if (count > 1) {
      var controls = document.createElement("div"); controls.className = "unit-slider-controls";
      var previous = document.createElement("button"); previous.type = "button";
      previous.className = "unit-slider-arrow unit-slider-previous"; previous.setAttribute("aria-label", "Previous photo"); previous.textContent = "‹";
      var next = document.createElement("button"); next.type = "button";
      next.className = "unit-slider-arrow unit-slider-next"; next.setAttribute("aria-label", "Next photo"); next.textContent = "›";
      controls.appendChild(previous); controls.appendChild(next); viewport.appendChild(controls);
      var dotList = document.createElement("div"); dotList.className = "unit-slider-dots";
      dotList.setAttribute("role", "group"); dotList.setAttribute("aria-label", "Choose a photo");
      items.forEach(function (_, i) {
        var dot = document.createElement("button"); dot.type = "button"; dot.className = "unit-slider-dot";
        dot.setAttribute("aria-label", "Show photo " + (i + 1)); dot.setAttribute("aria-current", i === 0 ? "true" : "false");
        dot.addEventListener("click", function () { show(i); });
        dotList.appendChild(dot); dots.push(dot);
      });
      viewport.appendChild(dotList);
      previous.addEventListener("click", function () { show(index - 1); });
      next.addEventListener("click", function () { show(index + 1); });
      slider.addEventListener("keydown", function (event) {
        if (event.key === "ArrowLeft") { event.preventDefault(); show(index - 1); }
        else if (event.key === "ArrowRight") { event.preventDefault(); show(index + 1); }
      });
      slider.addEventListener("touchstart", function (event) {
        if (event.touches.length === 1) touchStartX = event.touches[0].clientX;
      }, { passive: true });
      slider.addEventListener("touchend", function (event) {
        if (touchStartX === null || !event.changedTouches.length) return;
        var delta = event.changedTouches[0].clientX - touchStartX; touchStartX = null;
        if (Math.abs(delta) > 40) show(index + (delta < 0 ? 1 : -1));
      }, { passive: true });
      slider.addEventListener("touchcancel", function () { touchStartX = null; }, { passive: true });
    }

    function show(nextIndex) {
      index = (nextIndex + count) % count;
      track.style.transform = "translateX(" + (-index * 100) + "%)";
      counter.textContent = (index + 1) + " / " + count;
      Array.prototype.forEach.call(track.children, function (slide, i) { slide.setAttribute("aria-hidden", i === index ? "false" : "true"); });
      dots.forEach(function (dot, i) { dot.setAttribute("aria-current", i === index ? "true" : "false"); });
    }
    function syncAutoplay() {
      if (count < 2 || document.hidden || frame.matches(":hover") || (reduceMotion && reduceMotion.matches)) {
        if (slider.timer) { clearInterval(slider.timer); slider.timer = null; }
      } else if (!slider.timer) {
        slider.timer = setInterval(function () { show(index + 1); }, 4000);
      }
    }
    if (count > 1) {
      slider.addEventListener("mouseenter", syncAutoplay);
      slider.addEventListener("mouseleave", syncAutoplay);
      document.addEventListener("visibilitychange", syncAutoplay);
      if (reduceMotion && reduceMotion.addEventListener) reduceMotion.addEventListener("change", syncAutoplay);
      else if (reduceMotion && reduceMotion.addListener) reduceMotion.addListener(syncAutoplay);
      show(0); syncAutoplay();
    } else { show(0); }
    frame.appendChild(slider);
    frame.hidden = false;
  }

  /* ---------- Mobile menu ---------- */
  var burger = document.getElementById("burger");
  var menu = document.getElementById("menu");
  if (burger && menu) {
    burger.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---------- Overlay helpers ---------- */
  var lastFocus = null;
  function openOverlay(el, focusEl) {
    lastFocus = document.activeElement;
    el.classList.add("open");
    el.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (focusEl) focusEl.focus();
  }
  function closeOverlay(el) {
    el.classList.remove("open");
    el.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.querySelectorAll(".overlay").forEach(function (ov) {
    ov.addEventListener("click", function (e) { if (e.target === ov) closeOverlay(ov); });
    ov.querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", function () { closeOverlay(ov); });
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    document.querySelectorAll(".overlay.open").forEach(closeOverlay);
  });

  /* ---------- Inquiry popup ---------- */
  var inqOverlay = document.getElementById("inquiry-overlay");
  function openInquiry(unit, message) {
    if (!inqOverlay) return;
    var form = inqOverlay.querySelector("form");
    if (unit) form.elements.unit.value = unit;
    form.elements.message.value = message || "";
    var done = form.querySelector(".form-msg");
    if (done) done.classList.remove("show");
    openOverlay(inqOverlay, form.elements.name);
  }
  document.querySelectorAll("[data-inquire]").forEach(function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      if (menu) menu.classList.remove("open");
      openInquiry(b.getAttribute("data-unit"), b.getAttribute("data-message"));
    });
  });

  /* ---------- Inquiry forms (popup + contact page) ---------- */
  document.querySelectorAll("form.inq-form").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true;
      ["name", "email", "message"].forEach(function (n) {
        var input = form.elements[n];
        var wrap = input.closest(".field");
        var valid = input.value.trim() !== "";
        if (n === "email") valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
        wrap.classList.toggle("bad", !valid);
        if (!valid) ok = false;
      });
      if (!ok) { form.querySelector(".bad input, .bad textarea").focus(); return; }

      var f = form.elements;
      var payload = {
        name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(),
        unit: f.unit.value, message: f.message.value.trim(), website: f.website ? f.website.value : ""
      };
      var btn = form.querySelector("button[type=submit]");
      var done = form.querySelector(".form-msg");
      var label = btn.textContent;
      btn.disabled = true; btn.textContent = "Sending...";

      function finish(text, good) {
        btn.disabled = false; btn.textContent = label;
        if (!done) return;
        done.textContent = text;
        done.classList.toggle("error", !good);
        done.classList.add("show");
      }
      fetch("/api/inquiry", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; });
      }).then(function (res) {
        if (res.status === 200 && res.body.ok) {
          form.reset();
          finish(res.body.emailSent === false
            ? "Your inquiry was saved, but the email notification could not be sent."
            : "Thank you! We received your inquiry and will reply soon.", true);
        }
        else if (res.status === 429) finish("Too many messages from your network. Please try again later.", false);
        else if (res.status === 400) finish(res.body.error || "Please check your details and try again.", false);
        else if (res.status === 503) finish(res.body.error || "Inquiry saving is unavailable. Please try again later.", false);
        else finish("We couldn't save your inquiry. Please try again later or contact us directly.", false);
      }).catch(function () {
        finish("We couldn't reach the inquiry service, so your message was not saved. Please try again later or contact us directly.", false);
      });
    });
    form.addEventListener("input", function (e) {
      var w = e.target.closest(".field");
      if (w) w.classList.remove("bad");
    });
  });

  /* ---------- Service popup (Services page) ---------- */
  var svcOverlay = document.getElementById("service-overlay");
  var current = null;
  if (svcOverlay) {
    document.addEventListener("click", function (e) {
      var card = e.target.closest && e.target.closest(".card[data-id]");
      if (!card || !window.EZRA_SERVICES) return;
      var p = window.EZRA_SERVICES[card.dataset.id];
      if (!p) return;
      current = p;
      var img = card.querySelector("img");
      document.getElementById("m-img").src = img.src;
      document.getElementById("m-img").alt = img.alt;
      document.getElementById("m-title").textContent = p.title;
      document.getElementById("m-desc").textContent = p.desc;
      var list = document.getElementById("m-points");
      list.innerHTML = "";
      (p.points || []).forEach(function (t) {
        var li = document.createElement("li");
        li.textContent = t;
        list.appendChild(li);
      });
      openOverlay(svcOverlay, svcOverlay.querySelector(".close"));
    });
    document.getElementById("m-buy").addEventListener("click", function () {
      closeOverlay(svcOverlay);
      openInquiry("Request a quote", "Hi, I would like a quote for: " + current.title + ".");
    });
  }

  /* ---------- Slide-in on scroll ---------- */
  (function () {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var sel = ".section-head, .page-hero .container > *, .hero .grid-2 > *, .tile, .work, .card, .cta, .info-box, .contact-grid > *, .grid-2 > *, .foot-grid > *";
    var items = Array.prototype.slice.call(document.querySelectorAll(sel));
    if (reduce || !("IntersectionObserver" in window)) return;
    items.forEach(function (el) {
      if (el.closest(".track")) return;
      el.classList.add("reveal");
      var parent = el.parentElement;
      var idx = Array.prototype.indexOf.call(parent.children, el);
      if (parent.classList.contains("grid-2") || parent.classList.contains("contact-grid")) {
        el.classList.add(idx % 2 === 0 ? "from-left" : "from-right");
      } else {
        el.style.setProperty("--d", Math.min(idx, 5) * 0.09 + "s");
      }
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        io.unobserve(el);
        el.classList.add("in");
        // after the animation, drop the helper classes so hover effects stay snappy
        setTimeout(function () { el.classList.remove("reveal", "from-left", "from-right", "in"); el.style.removeProperty("--d"); }, 1500);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  })();

  /* ---------- Hero slider ---------- */
  (function () {
    var root = document.getElementById("hero-slider");
    if (!root) return;
    var track = root.querySelector(".slides");
    var slides = root.querySelectorAll(".slide");
    var dotsBox = root.querySelector(".dots");
    var n = slides.length, i = 0, timer = null, paused = false;
    var dots = [];
    for (var k = 0; k < n; k++) {
      (function (k) {
        var d = document.createElement("button");
        d.type = "button"; d.setAttribute("aria-label", "Photo " + (k + 1));
        d.addEventListener("click", function () { go(k); restart(); });
        dotsBox.appendChild(d); dots.push(d);
      })(k);
    }
    function go(to) {
      i = (to + n) % n;
      track.style.transform = "translateX(" + (-100 * i) + "%)";
      dots.forEach(function (d, j) { d.classList.toggle("on", j === i); });
    }
    function restart() { clearInterval(timer); timer = setInterval(function () { if (!paused) go(i + 1); }, 4500); }
    root.querySelector(".prev").addEventListener("click", function () { go(i - 1); restart(); });
    root.querySelector(".next").addEventListener("click", function () { go(i + 1); restart(); });
    root.addEventListener("mouseenter", function () { paused = true; });
    root.addEventListener("mouseleave", function () { paused = false; });
    root.addEventListener("focusin", function () { paused = true; });
    root.addEventListener("focusout", function () { paused = false; });
    var x0 = null;
    root.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { go(dx < 0 ? i + 1 : i - 1); restart(); }
    });
    go(0); restart();
  })();

  /* ---------- Sliding project row ---------- */
  document.querySelectorAll(".carousel").forEach(function (c) {
    var track = c.querySelector(".track");
    c.querySelectorAll("[data-dir]").forEach(function (b) {
      b.addEventListener("click", function () {
        var step = track.querySelector(".work").getBoundingClientRect().width + 22;
        track.scrollBy({ left: step * Number(b.getAttribute("data-dir")), behavior: "smooth" });
      });
    });
  });

  /* ---------- Live data from the database (falls back to the built-in samples) ---------- */
  function loadContent(type) {
    return fetch("/api/content?type=" + type, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && Array.isArray(j.items) ? j.items : null; })
      .catch(function () { return null; });
  }
  function make(tag, cls, txt) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (txt != null) el.textContent = txt;
    return el;
  }
  function workCard(p) {
    var card = make("div", "work"), th = make("div", "thumb"), img = document.createElement("img");
    img.src = p.image; img.alt = p.title; img.loading = "lazy"; img.style.objectPosition = p.pos || "center center";
    th.appendChild(img);
    var info = make("div", "info");
    info.appendChild(make("span", "tag", p.tag));
    info.appendChild(make("h3", null, p.title));
    info.appendChild(make("p", null, p.desc));
    card.appendChild(th); card.appendChild(info);
    return card;
  }
  function serviceCard(p) {
    var b = make("button", "card");
    b.type = "button"; b.setAttribute("aria-haspopup", "dialog"); b.dataset.id = p.id;
    var wrap = make("div", "card-img"), img = document.createElement("img");
    img.src = p.image; img.alt = p.title; img.width = 640; img.height = 480; img.loading = "lazy";
    wrap.appendChild(img);
    var body = make("div", "card-body");
    body.appendChild(make("h3", null, p.title));
    body.appendChild(make("p", null, p.blurb));
    var row = make("div", "card-row");
    row.appendChild(make("span", "view", "View details →"));
    body.appendChild(row);
    b.appendChild(wrap); b.appendChild(body);
    return b;
  }
  function fill(container, items, builder, emptyText) {
    container.innerHTML = "";
    if (!items.length) { container.appendChild(make("p", "note", emptyText)); return; }
    items.forEach(function (p) { container.appendChild(builder(p)); });
  }
  var projGrid = document.getElementById("project-grid");
  var homeProj = document.getElementById("home-projects");
  if (projGrid || homeProj) {
    loadContent("projects").then(function (items) {
      if (!items) return;
      if (projGrid) fill(projGrid, items, workCard, "Projects coming soon.");
      if (homeProj) fill(homeProj, items, workCard, "Projects coming soon.");
    });
  }
  var svcGrid = document.getElementById("service-grid");
  if (svcGrid) {
    loadContent("services").then(function (items) {
      if (!items) return;
      var map = {};
      items.forEach(function (p) { map[p.id] = p; });
      window.EZRA_SERVICES = map;
      fill(svcGrid, items, serviceCard, "Services coming soon.");
    });
  }
})();
