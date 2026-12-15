(function () {
  "use strict";
  var C = window.QUADFIT_CONFIG || {};
  var G = C.github || {};
  var API = "https://api.github.com/repos/" + G.owner + "/" + G.repo;
  var MANIFEST = "media/media.json";
  var MAX_VIDEO = 50 * 1024 * 1024, MAX_IMG_SIDE = 2000;
  var $ = function (s) { return document.querySelector(s); };
  var token = sessionStorage.getItem("qf_token") || "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function status(el, kind, html) { el.className = "status show " + kind; el.innerHTML = "<span>" + html + "</span>"; }
  function clear(el) { el.className = "status"; el.innerHTML = ""; }

  /* ---------- Crypto: password-protected token ---------- */
  var enc = new TextEncoder(), dec = new TextDecoder();
  function b64(buf) { var s = "", b = new Uint8Array(buf); for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function unb64(s) { var bin = atob(s), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }
  function deriveKey(pw, salt) {
    return crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveKey"]).then(function (k) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: 310000, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function encryptToken(tok, pw) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(pw, salt).then(function (key) { return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, enc.encode(tok)); })
      .then(function (ct) { return "qf1." + b64(salt) + "." + b64(iv) + "." + b64(ct); });
  }
  function decryptToken(blob, pw) {
    var p = String(blob).trim().split(".");
    if (p[0] !== "qf1" || p.length !== 4) return Promise.reject(new Error("format"));
    return deriveKey(pw, unb64(p[1])).then(function (key) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(p[2]) }, key, unb64(p[3])); })
      .then(function (pt) { return dec.decode(pt); });
  }

  /* ---------- GitHub API ---------- */
  function gh(path, opts) {
    opts = opts || {};
    return fetch(API + path, {
      method: opts.method || "GET",
      headers: { "Authorization": "Bearer " + (opts.token || token), "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store"
    }).then(function (r) {
      if (r.status === 204) return null;
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.message || ("HTTP " + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function friendly(e) {
    if (!navigator.onLine) return "You're offline. Check your internet connection and try again.";
    if (e.status === 401) return "Your login has expired or the token is invalid. Please log in again.";
    if (e.status === 403) return "The token doesn't have permission to change this repository (it needs Contents: Read and write).";
    if (e.status === 404) return "Repository not found. Check the github owner/repo in config.js and that the token can access it.";
    if (e.status === 409) return "Someone else saved at the same time. Please try again.";
    if (e.status === 413 || e.status === 422) return "That file is too large or invalid for GitHub. Try a shorter or smaller video.";
    return "Something went wrong: " + esc(e.message || e);
  }
  function verify(tok) {
    return gh("", { token: tok }).then(function (repo) {
      if (!repo.permissions || !repo.permissions.push) { var e = new Error("no push"); e.status = 403; throw e; }
      return repo;
    });
  }
  function utf8ToB64(s) { return b64(enc.encode(s)); }
  function b64ToUtf8(s) { return dec.decode(unb64(s.replace(/\s/g, ""))); }

  function getManifest() {
    return gh("/contents/" + MANIFEST + "?ref=" + encodeURIComponent(G.branch) + "&t=" + Date.now())
      .then(function (f) { return { sha: f.sha, data: JSON.parse(b64ToUtf8(f.content)) }; })
      .catch(function (e) { if (e.status === 404) return { sha: null, data: { items: [] } }; throw e; });
  }
  // Applies change(data) to the latest manifest and saves; retries on conflicts.
  function updateManifest(change, message, tries) {
    tries = tries || 0;
    return getManifest().then(function (m) {
      if (!Array.isArray(m.data.items)) m.data.items = [];
      change(m.data);
      var body = { message: message, content: utf8ToB64(JSON.stringify(m.data, null, 2) + "\n"), branch: G.branch };
      if (m.sha) body.sha = m.sha;
      return gh("/contents/" + MANIFEST, { method: "PUT", body: body }).then(function () { return m.data; });
    }).catch(function (e) {
      if ((e.status === 409 || e.status === 422) && tries < 3) return updateManifest(change, message, tries + 1);
      throw e;
    });
  }

  /* ---------- Login ---------- */
  function enterDash(repo) {
    $("#loginPanel").hidden = true; $("#dash").hidden = false;
    $("#logoutBtn").hidden = false; $("#who").hidden = false;
    $("#who").textContent = "Signed in · " + (repo ? repo.full_name : G.owner + "/" + G.repo);
    loadList();
  }
  function setToken(t) { token = t; sessionStorage.setItem("qf_token", t); }

  $("#loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var st = $("#loginStatus"), pw = $("#pw").value, btn = $("#loginBtn");
    if (!pw) { status(st, "bad", "Please enter the password."); return; }
    if (!C.adminLogin) { status(st, "bad", "Admin login isn't set up yet. Open <b>First-time setup</b> below."); $(".setup").open = true; return; }
    btn.disabled = true; btn.textContent = "Checking…"; clear(st);
    decryptToken(C.adminLogin, pw)
      .catch(function () { var er = new Error("pw"); er.pw = true; throw er; })
      .then(function (t) { return verify(t).then(function (repo) { setToken(t); $("#pw").value = ""; enterDash(repo); }); })
      .catch(function (er) { status(st, "bad", er.pw ? "Wrong password. Please try again." : friendly(er)); })
      .then(function () { btn.disabled = false; btn.textContent = "Log in"; });
  });

  $("#setupForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var st = $("#setupStatus"), t = $("#tok").value.trim(), pw = $("#npw").value;
    if (!t) { status(st, "bad", "Paste your GitHub token first."); return; }
    if (pw.length < 12) { status(st, "bad", "Choose a password of at least 12 characters. Longer is safer."); return; }
    status(st, "info", "Checking the token…");
    verify(t).then(function () { return encryptToken(t, pw); })
      .then(function (blob) {
        status(st, "ok", "Token works. Encrypted login created.");
        $("#setupOut").hidden = false; $("#setupText").value = blob;
      })
      .catch(function (er) { status(st, "bad", friendly(er)); });
  });
  $("#tokLoginBtn").addEventListener("click", function () {
    var st = $("#setupStatus"), t = $("#tok").value.trim();
    if (!t) { status(st, "bad", "Paste your GitHub token first."); return; }
    status(st, "info", "Signing in…");
    verify(t).then(function (repo) { setToken(t); enterDash(repo); }).catch(function (er) { status(st, "bad", friendly(er)); });
  });
  $("#copyBtn").addEventListener("click", function () {
    var ta = $("#setupText"); ta.select();
    (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { $("#copyBtn").textContent = "Copied ✓"; })
      .catch(function () { document.execCommand("copy"); $("#copyBtn").textContent = "Copied ✓"; });
  });
  $("#logoutBtn").addEventListener("click", function () { sessionStorage.removeItem("qf_token"); location.reload(); });

  if (token) verify(token).then(enterDash).catch(function () { sessionStorage.removeItem("qf_token"); token = ""; });

  /* ---------- Upload queue ---------- */
  var queue = [];
  function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB"; }
  function addFiles(list) {
    Array.prototype.forEach.call(list, function (f) {
      var isImg = /^image\//.test(f.type), isVid = /^video\//.test(f.type);
      var q = { file: f, kind: isImg ? "image" : isVid ? "video" : null, state: "", err: "" };
      if (!q.kind) q.err = "Not a photo or video";
      else if (isVid && f.size > MAX_VIDEO) q.err = "Too large (max 50 MB). Post long videos on Instagram.";
      queue.push(q);
    });
    renderQueue();
  }
  function renderQueue() {
    var ul = $("#queue"); ul.innerHTML = "";
    queue.forEach(function (q, i) {
      var li = document.createElement("li");
      var prev = q.kind === "video" ? document.createElement("video") : document.createElement("img");
      if (q.kind) { q.url = q.url || URL.createObjectURL(q.file); prev.src = q.url; if (q.kind === "video") prev.muted = true; }
      li.appendChild(prev);
      var n = document.createElement("span"); n.className = "q-name"; n.textContent = q.file.name + " · " + fmtSize(q.file.size); li.appendChild(n);
      var s = document.createElement("span"); s.className = "q-state" + (q.err ? " bad" : q.state === "Uploaded" ? " ok" : "");
      s.textContent = q.err || q.state || "Ready"; li.appendChild(s);
      if (!q.busy) {
        var x = document.createElement("button"); x.type = "button"; x.className = "q-x"; x.textContent = "×"; x.setAttribute("aria-label", "Remove " + q.file.name);
        x.addEventListener("click", function () { queue.splice(i, 1); renderQueue(); }); li.appendChild(x);
      }
      ul.appendChild(li);
    });
  }
  $("#files").addEventListener("change", function (e) { addFiles(e.target.files); e.target.value = ""; });
  var drop = $("#drop");
  ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
  ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
  drop.addEventListener("drop", function (e) { if (e.dataTransfer) addFiles(e.dataTransfer.files); });

  function resizeImage(file) {
    if (/gif|svg/.test(file.type) || !window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file).then(function (bmp) {
      var scale = Math.min(1, MAX_IMG_SIDE / Math.max(bmp.width, bmp.height));
      var c = document.createElement("canvas"); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (res) { c.toBlob(function (b) { res(b && b.size < file.size ? b : file); }, "image/jpeg", 0.85); });
    }).catch(function () { return file; });
  }
  function toB64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1]); }; r.onerror = rej; r.readAsDataURL(blob);
    });
  }
  function fileName(orig, blob) {
    var ext = blob.type === "image/jpeg" ? "jpg" : (orig.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    var d = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
    return d + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
  }

  $("#upForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var st = $("#upStatus"), btn = $("#upBtn");
    var todo = queue.filter(function (q) { return !q.err && q.state !== "Uploaded"; });
    if (!todo.length) { status(st, "bad", queue.length ? "Nothing valid to upload. Remove the files marked in red." : "Choose at least one photo or video."); return; }
    var section = $("#section").value, caption = $("#caption").value.trim();
    btn.disabled = true; btn.textContent = "Uploading…";
    var added = [], failed = 0;
    var chain = Promise.resolve();
    todo.forEach(function (q, idx) {
      chain = chain.then(function () {
        q.busy = true; q.state = "Uploading " + (idx + 1) + "/" + todo.length + "…"; renderQueue();
        status(st, "info", "Uploading " + (idx + 1) + " of " + todo.length + "… keep this page open.");
        return (q.kind === "image" ? resizeImage(q.file) : Promise.resolve(q.file)).then(function (blob) {
          var name = fileName(q.file.name, blob), path = "media/uploads/" + name;
          return toB64(blob).then(function (content) {
            return gh("/contents/" + path, { method: "PUT", body: { message: "Upload " + name, content: content, branch: G.branch } });
          }).then(function () {
            added.push({ id: name, type: q.kind, src: path, section: section, caption: caption, added: new Date().toISOString() });
            q.state = "Uploaded"; q.busy = false; renderQueue();
          });
        }).catch(function (er) { failed++; q.busy = false; q.err = friendly(er).replace(/<[^>]+>/g, ""); renderQueue(); });
      });
    });
    chain.then(function () {
      if (!added.length) throw new Error("none");
      status(st, "info", "Publishing to the website…");
      return updateManifest(function (d) { d.items = added.concat(d.items); }, "Add " + added.length + " media item(s)");
    }).then(function () {
      status(st, failed ? "bad" : "ok", (failed ? failed + " file(s) failed (see above). " : "") +
        added.length + " item(s) published. They will show on the website in about 1–2 minutes.");
      queue = queue.filter(function (q) { return q.state !== "Uploaded"; }); renderQueue();
      $("#caption").value = ""; loadList();
    }).catch(function (er) {
      if (er.message === "none") status(st, "bad", "Upload failed. " + (todo[0] && todo[0].err ? esc(todo[0].err) : "Please try again."));
      else status(st, "bad", "Files uploaded, but the website list couldn't be updated. " + friendly(er) + " Press Upload again to retry.");
    }).then(function () { btn.disabled = false; btn.textContent = "Upload"; });
  });

  /* ---------- Instagram ---------- */
  $("#igForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var st = $("#igStatus"), url = $("#igUrl").value.trim(), btn = $("#igBtn");
    var m = url.match(/^https?:\/\/(www\.)?instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
    if (!m) { status(st, "bad", "That doesn't look like an Instagram post or reel link. It should look like https://www.instagram.com/reel/ABC123/"); return; }
    var clean = "https://www.instagram.com/" + (m[2] === "reels" ? "reel" : m[2]) + "/" + m[3] + "/";
    btn.disabled = true; status(st, "info", "Adding…");
    updateManifest(function (d) {
      if (d.items.some(function (it) { return it.src === clean; })) { var er = new Error("dup"); er.dup = true; throw er; }
      d.items.unshift({ id: "ig-" + m[3], type: "instagram", src: clean, section: "reels", caption: $("#igCap").value.trim(), added: new Date().toISOString() });
    }, "Add Instagram reel " + m[3])
      .then(function () { status(st, "ok", "Reel added. It will show on the website in about 1–2 minutes."); $("#igUrl").value = ""; $("#igCap").value = ""; loadList(); })
      .catch(function (er) { status(st, "bad", er.dup ? "That reel is already on the website." : friendly(er)); })
      .then(function () { btn.disabled = false; });
  });

  /* ---------- Current media list ---------- */
  var SECTION_NAMES = { gallery: "Gallery", slideshow: "Slideshow", community: "Cardio · Treks · Matches", reels: "Instagram reels" };
  function loadList() {
    var list = $("#list"), st = $("#listStatus");
    clear(st); list.innerHTML = '<p class="empty-list">Loading…</p>';
    getManifest().then(function (m) {
      var items = m.data.items || [];
      if (!items.length) { list.innerHTML = '<p class="empty-list">Nothing uploaded yet.</p>'; return; }
      list.innerHTML = "";
      items.forEach(function (it) {
        var d = document.createElement("div"); d.className = "a-item";
        var thumb = it.type === "image" ? '<img src="' + esc(rawUrl(it.src)) + '" alt="" loading="lazy">'
          : it.type === "video" ? '<video src="' + esc(rawUrl(it.src)) + '" muted preload="metadata"></video>' : '<span class="ig">Instagram</span>';
        d.innerHTML = '<div class="thumb">' + thumb + '</div><div class="meta"><b>' + esc(it.caption || it.id) + "</b>" +
          esc(SECTION_NAMES[it.section] || it.section) + " · " + esc((it.added || "").slice(0, 10)) + "</div>";
        var del = document.createElement("button"); del.className = "del"; del.type = "button"; del.textContent = "Remove";
        del.addEventListener("click", function () { removeItem(it, del); });
        d.appendChild(del); list.appendChild(d);
      });
    }).catch(function (er) { list.innerHTML = ""; status(st, "bad", friendly(er)); });
  }
  function rawUrl(p) { return "https://raw.githubusercontent.com/" + G.owner + "/" + G.repo + "/" + G.branch + "/" + p; }

  function removeItem(it, btn) {
    if (btn.dataset.confirm !== "1") {
      btn.dataset.confirm = "1"; btn.textContent = "Tap again to remove";
      setTimeout(function () { btn.dataset.confirm = ""; btn.textContent = "Remove"; }, 4000);
      return;
    }
    btn.disabled = true; btn.textContent = "Removing…";
    var st = $("#listStatus");
    updateManifest(function (d) { d.items = d.items.filter(function (x) { return x.id !== it.id; }); }, "Remove " + it.id)
      .then(function () {
        if (it.type === "instagram") return;
        return gh("/contents/" + it.src + "?ref=" + encodeURIComponent(G.branch)).then(function (f) {
          return gh("/contents/" + it.src, { method: "DELETE", body: { message: "Delete " + it.id, sha: f.sha, branch: G.branch } });
        }).catch(function () { /* file already gone: fine */ });
      })
      .then(function () { status(st, "ok", "Removed. The website updates in about 1–2 minutes."); loadList(); })
      .catch(function (er) { status(st, "bad", friendly(er)); btn.disabled = false; btn.textContent = "Remove"; });
  }
  $("#refreshBtn").addEventListener("click", loadList);
})();
