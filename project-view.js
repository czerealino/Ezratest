(function () {
  var params = new URLSearchParams(window.location.search);
  var projectId = params.get("id") || "";
  var projectTitle = params.get("title") || "";
  var heading = document.getElementById("project-title-heading");
  var detail = document.getElementById("project-detail");
  var missing = document.getElementById("project-not-found");
  var mainImage = document.getElementById("project-detail-image");
  var thumbnails = document.getElementById("project-thumbnails");
  var previous = document.getElementById("project-previous");
  var next = document.getElementById("project-next");
  var count = document.getElementById("project-count");
  var photos = [];
  var photoIndex = 0;

  function showPhoto(index) {
    if (!photos.length) return;
    photoIndex = (index + photos.length) % photos.length;
    var photo = photos[photoIndex];
    mainImage.src = photo.src;
    mainImage.alt = photo.alt;
    mainImage.style.objectPosition = photo.pos || "center center";
    count.textContent = (photoIndex + 1) + " / " + photos.length;
    count.hidden = photos.length < 2;
    Array.prototype.forEach.call(thumbnails.querySelectorAll("button"), function (button, i) {
      button.classList.toggle("active", i === photoIndex);
      button.setAttribute("aria-pressed", i === photoIndex ? "true" : "false");
    });
  }

  function render(project) {
    if (!project) { detail.hidden = true; missing.hidden = false; return; }
    heading.textContent = project.title || "Project";
    document.title = (project.title || "Project") + " | Creative Advertising";
    document.getElementById("project-tag").textContent = project.tag || "Project";
    document.getElementById("project-title").textContent = project.title || "Project";
    document.getElementById("project-description").textContent = project.desc || "";
    photos = [project.image].concat(Array.isArray(project.images) ? project.images : []).filter(Boolean).map(function (src, index) {
      return { src: src, alt: (project.title || "Project") + " photo " + (index + 1), pos: project.pos };
    });
    mainImage.hidden = !photos.length;
    thumbnails.innerHTML = "";
    previous.hidden = next.hidden = photos.length < 2;
    if (!photos.length) {
      var empty = document.createElement("p"); empty.className = "project-detail-no-photo"; empty.textContent = "No project photos yet.";
      thumbnails.appendChild(empty);
    } else {
      photos.forEach(function (photo, index) {
        var button = document.createElement("button"); button.type = "button"; button.className = "project-detail-thumbnail";
        button.setAttribute("aria-label", "View photo " + (index + 1));
        var image = document.createElement("img"); image.src = photo.src; image.alt = ""; image.loading = "lazy";
        button.appendChild(image);
        button.addEventListener("click", function () { showPhoto(index); });
        thumbnails.appendChild(button);
      });
      showPhoto(0);
    }
    detail.hidden = false;
  }

  previous.addEventListener("click", function () { showPhoto(photoIndex - 1); });
  next.addEventListener("click", function () { showPhoto(photoIndex + 1); });
  document.addEventListener("keydown", function (event) {
    if (photos.length < 2) return;
    if (event.key === "ArrowLeft") showPhoto(photoIndex - 1);
    if (event.key === "ArrowRight") showPhoto(photoIndex + 1);
  });

  fetch("/api/content?type=projects", { headers: { Accept: "application/json" } })
    .then(function (response) { return response.ok ? response.json() : null; })
    .then(function (result) {
      var items = result && Array.isArray(result.items) ? result.items : (window.EZRA_DEFAULTS && window.EZRA_DEFAULTS.projects) || [];
      var project = items.find(function (item) { return (projectId && item.id === projectId) || (projectTitle && item.title === projectTitle); });
      render(project);
    })
    .catch(function () {
      var items = (window.EZRA_DEFAULTS && window.EZRA_DEFAULTS.projects) || [];
      render(items.find(function (item) { return (projectId && item.id === projectId) || (projectTitle && item.title === projectTitle); }));
    });
})();
