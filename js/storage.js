// Storage: always saves to localStorage; optionally mirrors to Firebase
// (Firestore + Google sign-in) so the same data shows on every device.

(function () {
const firebaseConfig = WT.firebaseConfig;

const LS = "worktracker:";
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";

const cloudConfigured = Boolean(firebaseConfig && firebaseConfig.apiKey);

function localLoad() {
  const days = {};
  let routine = null;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(LS)) continue;
      const v = JSON.parse(localStorage.getItem(k));
      if (k === LS + "routine") routine = v;
      else if (v && v.key) days[v.key] = v;
    }
  } catch (e) { /* storage unavailable */ }
  return { days, routine };
}

function localSave(id, data) {
  try { localStorage.setItem(LS + id, JSON.stringify(data)); } catch (e) { /* full or blocked */ }
}

// Returns null when sync isn't configured. Otherwise an object with
// signIn / signOut / saveDay / saveRoutine, and callbacks for live data.
async function initCloud({ onUser, onDays, onRoutine, onError }) {
  if (!cloudConfigured) return null;

  const [appMod, authMod, fsMod] = await Promise.all([
    import(FB + "firebase-app.js"),
    import(FB + "firebase-auth.js"),
    import(FB + "firebase-firestore.js"),
  ]);
  const { initializeApp } = appMod;
  const { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } = authMod;
  const { initializeFirestore, persistentLocalCache, doc, setDoc, collection, onSnapshot } = fsMod;

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  let db;
  try { db = initializeFirestore(app, { localCache: persistentLocalCache() }); }
  catch (e) { db = initializeFirestore(app, {}); }

  getRedirectResult(auth).catch(() => {});

  let uid = null;
  let unsubs = [];

  onAuthStateChanged(auth, (user) => {
    unsubs.forEach((u) => u());
    unsubs = [];
    uid = user ? user.uid : null;
    onUser(user);
    if (!user) return;
    unsubs.push(onSnapshot(
      collection(db, "users", uid, "days"),
      (snap) => {
        const out = {};
        snap.forEach((d) => { out[d.id] = d.data(); });
        onDays(out, snap.metadata.fromCache);
      },
      onError,
    ));
    unsubs.push(onSnapshot(
      doc(db, "users", uid, "meta", "routine"),
      (s) => { if (s.exists()) onRoutine(s.data()); },
      onError,
    ));
  });

  return {
    get uid() { return uid; },
    async signIn() {
      const provider = new GoogleAuthProvider();
      try { await signInWithPopup(auth, provider); }
      catch (e) {
        const code = String(e && e.code || "");
        if (code.includes("popup")) await signInWithRedirect(auth, provider);
        else throw e;
      }
    },
    signOut: () => signOut(auth),
    saveDay: (key, data) => uid ? setDoc(doc(db, "users", uid, "days", key), data) : Promise.resolve(),
    saveRoutine: (r) => uid ? setDoc(doc(db, "users", uid, "meta", "routine"), r) : Promise.resolve(),
  };
}

WT.storage = { cloudConfigured, localLoad, localSave, initCloud };
})();
