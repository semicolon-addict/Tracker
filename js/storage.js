// Accounts + storage.
//
// Local mode (no Firebase config): users live in this browser. Passwords are
// never stored — only a salted PBKDF2-SHA256 hash. Each user's data is kept
// under its own key prefix in localStorage.
//
// Cloud mode (Firebase config filled in): the same username + password work on
// every device. Firebase Authentication (Email/Password provider, no email
// verification) checks the password; data syncs through Firestore.

(function () {
  const cfg = WT.firebaseConfig;
  const LS = "worktracker:";
  const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
  const EMAIL_DOMAIN = "users.worktracker.app"; // usernames become name@this-domain for Firebase
  const cloudConfigured = Boolean(cfg && cfg.apiKey);

  const USER_RE = /^[a-z0-9._-]{3,24}$/;
  const MIN_PW = 6;

  /* ---------- tiny localStorage helpers ---------- */
  const lsGet = (k, d = null) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
  const lsKeys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); } catch (e) { /* ignore */ } return out; };

  const normName = (n) => String(n || "").trim().toLowerCase();
  function checkName(n) {
    if (!USER_RE.test(n)) throw new Error("Username must be 3–24 characters: letters, numbers, dot, dash or underscore.");
  }
  function checkPw(pw) {
    if (String(pw || "").length < MIN_PW) throw new Error("Password needs at least " + MIN_PW + " characters.");
  }

  /* ---------- password hashing (local mode) ---------- */
  const enc = new TextEncoder();
  const toHex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  const fromHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
  async function hashPw(pw, saltHex, iterations) {
    if (!(window.crypto && crypto.subtle)) throw new Error("This browser can't hash passwords here. Open the site over https (GitHub Pages) instead.");
    const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
    const iters = iterations || 200000;
    const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iters, hash: "SHA-256" }, key, 256);
    return { salt: toHex(salt), hash: toHex(bits), iterations: iters };
  }
  function sameHex(a, b) { // constant-time-ish comparison
    if (a.length !== b.length) return false;
    let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return r === 0;
  }

  /* ---------- per-user data in localStorage ---------- */
  const userPrefix = (name) => LS + "u:" + name + ":";
  function loadUserData(name) {
    const p = userPrefix(name), days = {};
    let routine = null;
    for (const k of lsKeys()) {
      if (!k || !k.startsWith(p)) continue;
      const v = lsGet(k);
      if (k === p + "routine") routine = v;
      else if (v && v.key) days[v.key] = v;
    }
    return { days, routine };
  }
  function wipeUserData(name) {
    const p = userPrefix(name);
    for (const k of lsKeys()) if (k && k.startsWith(p)) lsDel(k);
  }
  // Data saved before accounts existed (worktracker:d2026… / worktracker:routine)
  function adoptLegacy(name) {
    const p = userPrefix(name);
    for (const k of lsKeys()) {
      if (!k) continue;
      if (/^worktracker:d\d{8}$/.test(k) || k === LS + "routine") {
        const id = k.slice(LS.length);
        try { if (localStorage.getItem(p + id) == null) localStorage.setItem(p + id, localStorage.getItem(k)); } catch (e) { /* ignore */ }
        lsDel(k);
      }
    }
  }

  /* ---------- failed-attempt throttle ---------- */
  const fails = {};
  function guard(name) {
    const f = fails[name];
    if (f && f.until > Date.now()) throw new Error("Too many wrong passwords. Try again in " + Math.ceil((f.until - Date.now()) / 1000) + " s.");
  }
  function failed(name) {
    const f = fails[name] || (fails[name] = { n: 0, until: 0 });
    f.n++;
    if (f.n >= 5) { f.until = Date.now() + 30000; f.n = 0; }
  }

  function readSession() {
    try {
      const v = localStorage.getItem(LS + "session") || sessionStorage.getItem(LS + "session");
      return v ? JSON.parse(v) : null;
    } catch (e) { return null; }
  }
  function writeSession(name, keep) {
    try {
      const s = JSON.stringify({ user: name });
      if (keep) { localStorage.setItem(LS + "session", s); sessionStorage.removeItem(LS + "session"); }
      else { localStorage.removeItem(LS + "session"); sessionStorage.setItem(LS + "session", s); }
    } catch (e) { /* ignore */ }
  }
  function clearSession() { lsDel(LS + "session"); try { sessionStorage.removeItem(LS + "session"); } catch (e) { /* ignore */ } }

  /* ================= LOCAL MODE ================= */
  const local = {
    mode: "local",
    current: null,
    listUsers() { return Object.keys(lsGet(LS + "users", {})).sort(); },
    async restore() {
      const s = readSession(), users = lsGet(LS + "users", {});
      if (s && s.user && users[s.user]) { this.current = s.user; return s.user; }
      return null;
    },
    async createUser(name, pw, keep) {
      name = normName(name); checkName(name); checkPw(pw);
      const users = lsGet(LS + "users", {});
      if (users[name]) throw new Error("That username already exists on this device.");
      const first = Object.keys(users).length === 0;
      users[name] = { ...(await hashPw(pw)), created: new Date().toISOString() };
      lsSet(LS + "users", users);
      if (first) adoptLegacy(name);
      this.current = name; writeSession(name, keep);
      return name;
    },
    async signIn(name, pw, keep) {
      name = normName(name); guard(name);
      const u = lsGet(LS + "users", {})[name];
      if (!u) { failed(name); throw new Error("Wrong username or password."); }
      const h = await hashPw(pw, u.salt, u.iterations);
      if (!sameHex(h.hash, u.hash)) { failed(name); throw new Error("Wrong username or password."); }
      delete fails[name];
      this.current = name; writeSession(name, keep);
      return name;
    },
    async signOut() { clearSession(); this.current = null; },
    async changePassword(oldPw, newPw) {
      checkPw(newPw);
      const users = lsGet(LS + "users", {}), u = users[this.current];
      const h = await hashPw(oldPw, u.salt, u.iterations);
      if (!sameHex(h.hash, u.hash)) throw new Error("Current password is wrong.");
      users[this.current] = { ...u, ...(await hashPw(newPw)) };
      lsSet(LS + "users", users);
    },
    async deleteUser(pw) {
      const users = lsGet(LS + "users", {}), u = users[this.current];
      const h = await hashPw(pw, u.salt, u.iterations);
      if (!sameHex(h.hash, u.hash)) throw new Error("Password is wrong.");
      wipeUserData(this.current);
      delete users[this.current];
      lsSet(LS + "users", users);
      await this.signOut();
    },
    load() { return loadUserData(this.current); },
    saveDay(k, data) { lsSet(userPrefix(this.current) + "d" + k, data); return Promise.resolve(); },
    saveRoutine(r) { lsSet(userPrefix(this.current) + "routine", r); return Promise.resolve(); },
    subscribe() { /* nothing to sync in local mode */ },
  };

  /* ================= CLOUD MODE ================= */
  const cloudErr = (e) => {
    const c = String(e && e.code || "");
    if (c.includes("email-already-in-use")) return new Error("That username is taken.");
    if (c.includes("weak-password")) return new Error("Password needs at least " + MIN_PW + " characters.");
    if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found") || c.includes("invalid-login")) return new Error("Wrong username or password.");
    if (c.includes("too-many-requests")) return new Error("Too many attempts. Wait a minute and try again.");
    if (c.includes("operation-not-allowed")) return new Error("Turn on Email/Password sign-in in Firebase → Authentication → Sign-in method.");
    if (c.includes("network")) return new Error("No connection. Check your internet and try again.");
    return new Error(e && e.message ? e.message : "Something went wrong.");
  };

  function makeCloud() {
    let fb = null, auth = null, db = null, unsubs = [];
    const email = (n) => n + "@" + EMAIL_DOMAIN;
    async function init() {
      if (fb) return;
      const [appMod, authMod, fsMod] = await Promise.all([
        import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js"),
      ]);
      fb = { ...appMod, ...authMod, ...fsMod };
      const app = fb.initializeApp(cfg);
      auth = fb.getAuth(app);
      try { db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache() }); }
      catch (e) { db = fb.initializeFirestore(app, {}); }
    }
    const uid = () => (auth && auth.currentUser ? auth.currentUser.uid : null);
    const nameOf = (u) => (u && u.email ? u.email.split("@")[0] : null);
    const keepFor = (keep) => fb.setPersistence(auth, keep ? fb.browserLocalPersistence : fb.browserSessionPersistence);

    return {
      mode: "cloud",
      current: null,
      listUsers() { return []; },
      async restore() {
        await init();
        const u = await new Promise((res) => { const off = fb.onAuthStateChanged(auth, (x) => { off(); res(x); }); });
        this.current = nameOf(u);
        return this.current;
      },
      async createUser(name, pw, keep) {
        name = normName(name); checkName(name); checkPw(pw);
        await init(); await keepFor(keep);
        try { await fb.createUserWithEmailAndPassword(auth, email(name), pw); }
        catch (e) { throw cloudErr(e); }
        adoptLegacy(name);
        this.current = name; return name;
      },
      async signIn(name, pw, keep) {
        name = normName(name);
        await init(); await keepFor(keep);
        try { await fb.signInWithEmailAndPassword(auth, email(name), pw); }
        catch (e) { throw cloudErr(e); }
        this.current = name; return name;
      },
      async signOut() { unsubs.forEach((u) => u()); unsubs = []; await init(); await fb.signOut(auth); this.current = null; },
      async changePassword(oldPw, newPw) {
        checkPw(newPw);
        const u = auth.currentUser;
        try {
          await fb.reauthenticateWithCredential(u, fb.EmailAuthProvider.credential(u.email, oldPw));
          await fb.updatePassword(u, newPw);
        } catch (e) { const er = cloudErr(e); if (er.message.startsWith("Wrong")) er.message = "Current password is wrong."; throw er; }
      },
      async deleteUser(pw) {
        const u = auth.currentUser, id = u.uid, name = this.current;
        try { await fb.reauthenticateWithCredential(u, fb.EmailAuthProvider.credential(u.email, pw)); }
        catch (e) { const er = cloudErr(e); if (er.message.startsWith("Wrong")) er.message = "Password is wrong."; throw er; }
        unsubs.forEach((x) => x()); unsubs = [];
        const snap = await fb.getDocs(fb.collection(db, "users", id, "days"));
        await Promise.all(snap.docs.map((d) => fb.deleteDoc(d.ref)));
        await fb.deleteDoc(fb.doc(db, "users", id, "meta", "routine"));
        await fb.deleteUser(u);
        wipeUserData(name);
        this.current = null;
      },
      load() { return loadUserData(this.current); }, // local cache; live data arrives via subscribe
      saveDay(k, data) {
        lsSet(userPrefix(this.current) + "d" + k, data);
        return uid() ? fb.setDoc(fb.doc(db, "users", uid(), "days", k), data) : Promise.resolve();
      },
      saveRoutine(r) {
        lsSet(userPrefix(this.current) + "routine", r);
        return uid() ? fb.setDoc(fb.doc(db, "users", uid(), "meta", "routine"), r) : Promise.resolve();
      },
      subscribe({ onDays, onRoutine, onError }) {
        const id = uid(); if (!id) return;
        const name = this.current;
        unsubs.push(fb.onSnapshot(fb.collection(db, "users", id, "days"), (snap) => {
          const out = {};
          snap.forEach((d) => { out[d.id] = d.data(); lsSet(userPrefix(name) + "d" + d.id, d.data()); });
          onDays(out, snap.metadata.fromCache);
        }, onError));
        unsubs.push(fb.onSnapshot(fb.doc(db, "users", id, "meta", "routine"), (s) => {
          if (s.exists()) { lsSet(userPrefix(name) + "routine", s.data()); onRoutine(s.data()); }
        }, onError));
      },
    };
  }

  WT.store = cloudConfigured ? makeCloud() : local;
  WT.store.cloudConfigured = cloudConfigured;
})();
