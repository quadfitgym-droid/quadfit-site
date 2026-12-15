(function () {
  "use strict";
  var C = window.QUADFIT_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function waUrl(text) {
    return "https://wa.me/" + C.whatsappNumber + (text ? "?text=" + encodeURIComponent(text) : "");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- Static details from config ---------- */
  $$("[data-wa-link]").forEach(function (a) {
    a.href = waUrl(a.getAttribute("data-wa-text") || "Hi QUADFIT! I'd like to know more about the gym.");
  });
  $$("[data-ig-link]").forEach(function (a) { a.href = C.instagramUrl; });
  $$("[data-ig-handle]").forEach(function (s) { s.textContent = C.instagramHandle; });
  $$("[data-phone]").forEach(function (s) { s.textContent = C.phoneDisplay; });
  var tel = "tel:+" + C.whatsappNumber;
  $("#callLink").href = tel; $("#footCall").href = tel;
  if (C.email) { $("#footEmail").href = "mailto:" + C.email; $("#footEmail").textContent = C.email; } else { $("#footEmail").hidden = true; }
  var mapsSearch = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.mapsQuery);
  $("#directionsLink").href = mapsSearch;
  $("#mapFrame").src = "https://www.google.com/maps?q=" + encodeURIComponent(C.mapsQuery) + "&output=embed";
  $("#address").innerHTML = "QUADFIT Fitness Studio<br>" + C.addressLines.map(esc).join("<br>");
  $("#footAddress").innerHTML = C.addressLines.map(esc).join("<br>");
  $("#year").textContent = new Date().getFullYear();

  var today = new Date().getDay(); // 0 = Sunday
  $("#hours").innerHTML = C.hours.map(function (h) {
    var isToday = /sunday/i.test(h.days) ? today === 0 : today !== 0;
    return "<tr" + (isToday ? ' class="today"' : "") + "><td>" + esc(h.days) + "</td><td>" + esc(h.time) + "</td></tr>";
  }).join("");

  /* ---------- Mobile menu ---------- */
  var menuBtn = $("#menuBtn"), nav = $("#nav");
  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  $$("#nav a").forEach(function (a) {
    a.addEventListener("click", function () { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); });
  });

  /* ---------- Status helper ---------- */
  function showStatus(el, kind, html) {
    var icon = { ok: "✓", bad: "!", info: "…" }[kind] || "";
    el.className = "status show " + kind;
    el.innerHTML = '<span class="ico" aria-hidden="true">' + icon + "</span><span>" + html + "</span>";
  }
  function clearStatus(el) { el.className = "status"; el.innerHTML = ""; }
  function setErr(input, errEl, msg) {
    input.closest(".field").classList.toggle("invalid", !!msg);
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    errEl.textContent = msg || "";
  }

  // Opens WhatsApp. Must run inside the click/submit handler so browsers allow it.
  function openWhatsApp(text) {
    var url = waUrl(text);
    var isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobile) { window.location.href = url; return { ok: true, url: url }; }
    var w = window.open(url, "_blank", "noopener");
    // With noopener some browsers return null even on success, so try without it if needed.
    if (!w) { w = window.open(url, "_blank"); if (w) { try { w.opener = null; } catch (e) {} } }
    return { ok: !!w, url: url };
  }

  /* ---------- Contact form ---------- */
  var cForm = $("#contactForm"), cName = $("#cName"), cPhone = $("#cPhone"), cStatus = $("#contactStatus");
  function normPhone(v) {
    var d = v.replace(/\D/g, "");
    if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
    if (d.length === 11 && d[0] === "0") d = d.slice(1);
    return d;
  }
  function validateName() {
    var v = cName.value.trim();
    var m = !v ? "Please enter your name." : v.length < 2 ? "Name looks too short." : /[0-9]/.test(v) ? "Name shouldn't contain numbers." : "";
    setErr(cName, $("#cNameErr"), m); return !m;
  }
  function validatePhone() {
    var d = normPhone(cPhone.value);
    var m = !d ? "Please enter your phone number." : !/^[6-9]\d{9}$/.test(d) ? "Enter a valid 10-digit Indian mobile number." : "";
    setErr(cPhone, $("#cPhoneErr"), m); return !m;
  }
  cName.addEventListener("blur", validateName);
  cPhone.addEventListener("blur", validatePhone);
  cName.addEventListener("input", function () { if (cName.closest(".field").classList.contains("invalid")) validateName(); });
  cPhone.addEventListener("input", function () { if (cPhone.closest(".field").classList.contains("invalid")) validatePhone(); });

  cForm.addEventListener("submit", function (e) {
    e.preventDefault();
    clearStatus(cStatus);
    var okN = validateName(), okP = validatePhone();
    if (!okN || !okP) {
      (okN ? cPhone : cName).focus();
      showStatus(cStatus, "bad", "Please fix the highlighted field" + (okN || okP ? "" : "s") + " and try again.");
      return;
    }
    var interest = $("#cInterest").value;
    var msg = "New enquiry from the QUADFIT website\n\nName: " + cName.value.trim() +
      "\nPhone: +91 " + normPhone(cPhone.value) + (interest ? "\nInterested in: " + interest : "");
    var r = openWhatsApp(msg);
    if (r.ok) {
      showStatus(cStatus, "ok", "WhatsApp is opening with your details filled in. <b>Tap Send in WhatsApp</b> to finish. " +
        'Nothing opened? <a href="' + esc(r.url) + '" target="_blank" rel="noopener">Open WhatsApp</a>.');
      cForm.reset();
    } else {
      showStatus(cStatus, "bad", "We couldn't open WhatsApp (your browser may have blocked the pop-up). " +
        '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">Tap here to open it</a>, or call ' + esc(C.phoneDisplay) + ".");
    }
  });

  /* ---------- Anonymous form (sent to the gym's email via Web3Forms) ---------- */
  var aForm = $("#anonForm"), aMsg = $("#aMsg"), aStatus = $("#anonStatus"), aBtn = $("#anonBtn");
  var formKey = (C.web3formsAccessKey || "").trim();
  $("#anonNote").innerHTML = "🔒 Fully anonymous. Your message is emailed to the gym without your name, phone number or email address.";
  aBtn.textContent = "Send anonymously";

  aMsg.addEventListener("input", function () {
    $("#aCount").textContent = aMsg.value.length + " / 1000";
    if (aMsg.closest(".field").classList.contains("invalid") && aMsg.value.trim().length >= 5) setErr(aMsg, $("#aMsgErr"), "");
  });

  aForm.addEventListener("submit", function (e) {
    e.preventDefault();
    clearStatus(aStatus);
    var text = aMsg.value.trim();
    if (text.length < 5) {
      setErr(aMsg, $("#aMsgErr"), text ? "Please write a little more (at least 5 characters)." : "Please type your message.");
      aMsg.focus(); return;
    }
    setErr(aMsg, $("#aMsgErr"), "");
    if (aForm.elements.website && aForm.elements.website.value) { // honeypot: bots fill hidden fields
      showStatus(aStatus, "ok", "Message sent anonymously. Thank you, we read every one."); aForm.reset(); return;
    }
    if (!formKey) {
      showStatus(aStatus, "bad", "Sorry, anonymous messages aren't switched on yet. Please try again later.");
      return;
    }
    var last = +localStorage.getItem("qf_anon_last") || 0;
    var wait = 60 - Math.round((Date.now() - last) / 1000);
    if (wait > 0) { showStatus(aStatus, "info", "Thanks! Please wait " + wait + " seconds before sending another message."); return; }

    var kind = (aForm.querySelector("input[name=kind]:checked") || {}).value || "Message";
    aBtn.disabled = true; aBtn.textContent = "Sending…";
    showStatus(aStatus, "info", "Sending your message…");
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: formKey,
        subject: "Anonymous " + kind.toLowerCase() + " from the QUADFIT website",
        from_name: "QUADFIT website (anonymous)",
        type: kind,
        message: text
      }),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || j.success === false) throw new Error(j.message || "HTTP " + r.status);
        });
      })
      .then(function () {
        localStorage.setItem("qf_anon_last", String(Date.now()));
        showStatus(aStatus, "ok", "Message sent anonymously. Thank you, we read every one.");
        aForm.reset(); $("#aCount").textContent = "0 / 1000";
      })
      .catch(function (err) {
        var offline = !navigator.onLine || (err && err.name === "AbortError");
        showStatus(aStatus, "bad", offline
          ? "Sorry, your message couldn't be sent. Check your internet connection and try again."
          : "Sorry, something went wrong on our side and your message wasn't sent. Please try again in a few minutes.");
      })
      .then(function () { clearTimeout(timer); aBtn.disabled = false; aBtn.textContent = "Send anonymously"; });
  });

  /* ---------- Media (slideshow, galleries, reels) ---------- */
  var galleryItems = [], lbList = [], lbIndex = 0;
  var WEEK = 7 * 864e5;

  function mediaEl(it, forSlide) {
    if (it.type === "video") {
      var v = document.createElement("video");
      v.src = it.src; v.muted = true; v.playsInline = true; v.preload = "metadata";
      v.setAttribute("playsinline", "");
      if (forSlide) { v.autoplay = true; v.loop = true; }
      return v;
    }
    var img = document.createElement("img");
    img.src = it.src; img.alt = it.caption || "QUADFIT gym photo"; img.loading = forSlide ? "eager" : "lazy"; img.decoding = "async";
    return img;
  }

  function renderGrid(grid, items, list) {
    grid.innerHTML = "";
    items.forEach(function (it) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "m-item reveal in"; b.dataset.type = it.type;
      if (it.added && Date.now() - new Date(it.added).getTime() < WEEK) b.classList.add("is-new");
      b.setAttribute("aria-label", (it.type === "video" ? "Play video" : "View photo") + (it.caption ? ": " + it.caption : ""));
      b.appendChild(mediaEl(it, false));
      if (it.type === "video") { var p = document.createElement("span"); p.className = "play"; p.textContent = "▶"; b.appendChild(p); }
      if (it.caption) { var c = document.createElement("span"); c.className = "cap"; c.textContent = it.caption; b.appendChild(c); }
      b.addEventListener("click", function () { openLightbox(list, list.indexOf(it)); });
      grid.appendChild(b);
    });
  }

  function renderGallery(filter) {
    var items = galleryItems.filter(function (it) { return filter === "all" || it.type === filter; });
    renderGrid($("#galleryGrid"), items, items);
    var empty = $("#galleryEmpty");
    empty.hidden = items.length > 0;
    if (!items.length && galleryItems.length) {
      empty.querySelector("p").textContent = filter === "video" ? "No videos yet. Catch our latest reels on Instagram." : "No photos yet. Catch us on Instagram.";
    }
  }
  $$(".tab").forEach(function (t) {
    t.addEventListener("click", function () {
      $$(".tab").forEach(function (x) { x.classList.remove("is-active"); x.setAttribute("aria-selected", "false"); });
      t.classList.add("is-active"); t.setAttribute("aria-selected", "true");
      renderGallery(t.dataset.filter);
    });
  });

  function startSlideshow(items) {
    if (!items.length) return;
    var box = $("#slideshow");
    box.innerHTML = "";
    var slides = items.map(function (it, i) {
      var s = document.createElement("div");
      s.className = "slide" + (i === 0 ? " is-active" : "");
      s.appendChild(mediaEl(it, true));
      box.appendChild(s); return s;
    });
    if (slides.length < 2) return;
    var i = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setInterval(function () {
      if (document.hidden) return;
      slides[i].classList.remove("is-active");
      i = (i + 1) % slides.length;
      slides[i].classList.add("is-active");
    }, 6000);
  }

  var igLoaded = false;
  function renderReels(reels) {
    var grid = $("#reelGrid");
    if (!reels.length) {
      grid.innerHTML = '<a class="reel-fallback wide" href="' + esc(C.instagramUrl) + '" target="_blank" rel="noopener"><strong>Workouts, treks &amp; matches</strong><span>Watch our reels on Instagram @' + esc(C.instagramHandle) + " →</span></a>";
      return;
    }
    grid.innerHTML = reels.map(function (r) {
      var url = esc(r.src);
      return '<blockquote class="instagram-media" data-instgrm-permalink="' + url + '" data-instgrm-version="14">' +
        '<a class="reel-fallback" href="' + url + '" target="_blank" rel="noopener"><strong>' + esc(r.caption || "Watch on Instagram") + "</strong><span>Tap to play on Instagram →</span></a></blockquote>";
    }).join("");
    if (!igLoaded) {
      igLoaded = true;
      var s = document.createElement("script");
      s.async = true; s.src = "https://www.instagram.com/embed.js";
      s.onload = function () { if (window.instgrm) window.instgrm.Embeds.process(); };
      document.body.appendChild(s);
    } else if (window.instgrm) { window.instgrm.Embeds.process(); }
  }

  function loadMedia() {
    fetch("media/media.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var items = (data.items || []).slice().sort(function (a, b) { return (b.added || "").localeCompare(a.added || ""); });
        var by = function (sec) { return items.filter(function (it) { return it.section === sec && it.type !== "instagram"; }); };
        galleryItems = by("gallery");
        startSlideshow(by("slideshow"));
        var comm = by("community");
        if (comm.length) { var g = $("#communityGrid"); g.hidden = false; renderGrid(g, comm, comm); }
        renderReels(items.filter(function (it) { return it.type === "instagram"; }));
        renderGallery("all");
      })
      .catch(function () { renderGallery("all"); renderReels([]); });
  }
  loadMedia();

  /* ---------- Lightbox ---------- */
  var lb = $("#lightbox"), stage = $("#lbStage"), lastFocus = null;
  function showLb() {
    var it = lbList[lbIndex]; if (!it) return;
    stage.innerHTML = "";
    var el = mediaEl(it, false);
    if (it.type === "video") { el.controls = true; el.muted = false; el.autoplay = true; }
    stage.appendChild(el);
    if (it.caption) { var p = document.createElement("p"); p.textContent = it.caption; stage.appendChild(p); }
    var multi = lbList.length > 1;
    $("#lbPrev").hidden = !multi; $("#lbNext").hidden = !multi;
  }
  function openLightbox(list, i) {
    lastFocus = document.activeElement; lbList = list; lbIndex = Math.max(0, i);
    lb.hidden = false; document.body.style.overflow = "hidden"; showLb(); $("#lbClose").focus();
  }
  function closeLb() { lb.hidden = true; stage.innerHTML = ""; document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); }
  function step(d) { lbIndex = (lbIndex + d + lbList.length) % lbList.length; showLb(); }
  $("#lbClose").addEventListener("click", closeLb);
  $("#lbPrev").addEventListener("click", function () { step(-1); });
  $("#lbNext").addEventListener("click", function () { step(1); });
  lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });
  document.addEventListener("keydown", function (e) {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });
  var tx = null;
  lb.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", function (e) {
    if (tx === null) return; var dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50 && lbList.length > 1) step(dx < 0 ? 1 : -1);
  });

  /* ---------- Reveal on scroll ---------- */
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    $$(".beyond-card, .prog, .facilities, .visit-info, .map-wrap, .anon-card, .reel-grid").forEach(function (el) { el.classList.add("reveal"); io.observe(el); });
  }
})();
