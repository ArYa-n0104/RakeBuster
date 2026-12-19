// Standalone build: stands in for the claude.ai page services so the site works on any web host.
// Saved jobs and rates are kept in the visitor's own browser. rates.json holds the site-wide default rates.
(function () {
  const PASS_HASH = "cc71d9edc6521ba4bdce67f18244976fc723fbeb7f3dcb0ba4ea5cbe855076ad"; // SHA-256 of the owner password
  const OWNER_KEY = "lakdi-owner", PREFIX = "lakdi-db:";
  const owner = (() => { try { return sessionStorage.getItem(OWNER_KEY) === "1"; } catch (e) { return false; } })();
  const ls = {
    get(k) { try { const v = localStorage.getItem(PREFIX + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(PREFIX + k); } catch (e) {} },
    keys(prefix) { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX + prefix + "/")) out.push(k.slice(PREFIX.length)); } } catch (e) {} return out; },
  };
  const listeners = {};
  const notify = path => { const col = path.split("/").slice(0, -1).join("/"); for (const p of [path, col]) (listeners[p] || []).forEach(f => f()); };
  const meta = { fromCache: false, hasPendingWrites: false };
  let defaults = {};
  const ready = fetch("rates.json", { cache: "no-store" }).then(r => r.ok ? r.json() : {}).then(j => { defaults = j && typeof j === "object" ? j : {}; }).catch(() => {});
  const docSnap = path => {
    let d = ls.get(path);
    if (path === "config/rates") d = Object.assign({}, defaults, d || {});
    const has = d && Object.keys(d).length > 0;
    return { id: path.split("/").pop(), exists: !!has, data: () => has ? d : undefined, metadata: meta };
  };
  const docRef = path => ({
    id: path.split("/").pop(), path,
    get: async () => { await ready; return docSnap(path); },
    set: async data => { if (path.startsWith("config/") && !owner) throw { code: "invalid_argument", message: "owner only" }; if (!ls.set(path, data)) throw { code: "quota_exceeded", message: "browser storage full" }; notify(path); },
    update: async data => { const cur = ls.get(path) || {}; ls.set(path, Object.assign(cur, data)); notify(path); },
    delete: async () => { ls.del(path); notify(path); },
    onSnapshot(next) { const f = () => next(docSnap(path)); (listeners[path] = listeners[path] || []).push(f); ready.then(f); return () => { listeners[path] = (listeners[path] || []).filter(x => x !== f); }; },
  });
  const colRef = path => ({
    path,
    doc: id => docRef(path + "/" + (id || Math.random().toString(36).slice(2))),
    onSnapshot(next) {
      const f = () => { const docs = ls.keys(path).filter(k => k.split("/").length === path.split("/").length + 1).map(docSnap).filter(s => s.exists); next({ docs, size: docs.length, empty: !docs.length, metadata: meta, docChanges: () => [] }); };
      (listeners[path] = listeners[path] || []).push(f); setTimeout(f, 0); return () => { listeners[path] = (listeners[path] || []).filter(x => x !== f); };
    },
  });
  const db = { doc: docRef, collection: colRef };
  const user = { id: async () => "browser", isOwner: async () => owner, canEdit: async () => owner, can: async () => null };
  const downloads = {
    save: async ({ filename, data }) => {
      const type = /\.pdf$/i.test(filename) ? "application/pdf" : /\.csv$/i.test(filename) ? "text/csv" : /\.json$/i.test(filename) ? "application/json" : "application/octet-stream";
      const blob = data instanceof Blob ? data : new Blob([data], { type });
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return { status: "saved" };
    },
  };
  const caps = { db, user, downloads };
  window.claude = { use: name => Promise.resolve(caps[name] || null) };

  // Owner sign-in: a light client-side password. It keeps casual visitors out of the rates panel; it is not real security.
  async function sha(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join(""); }
  document.addEventListener("DOMContentLoaded", () => {
    const $ = id => document.getElementById(id);
    const form = $("ownerForm"), note = $("ownerNote"), out = $("ownerOut");
    if (owner) { $("ownerBox").hidden = true; out.hidden = false; }
    form && form.addEventListener("submit", async e => {
      e.preventDefault();
      if ((await sha($("ownerPass").value)) === PASS_HASH) { try { sessionStorage.setItem(OWNER_KEY, "1"); } catch (err) {} location.hash = "rates"; location.reload(); }
      else note.textContent = "That password is not right.";
    });
    $("ownerExit") && $("ownerExit").addEventListener("click", () => { try { sessionStorage.removeItem(OWNER_KEY); } catch (err) {} location.hash = ""; location.reload(); });
    $("ratesFile") && $("ratesFile").addEventListener("click", () => {
      const cur = Object.assign({}, defaults, ls.get("config/rates") || {}); delete cur.updatedAt;
      downloads.save({ filename: "rates.json", data: JSON.stringify(cur, null, 2) + "\n" });
      $("rNote").textContent = "rates.json downloaded. Publish it with the site to make these rates the default for every visitor.";
    });
  });
})();
