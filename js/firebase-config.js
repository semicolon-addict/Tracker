// Optional cloud sync between your PC and phone.
// Leave apiKey empty to keep everything in this browser only (localStorage).
// To turn sync on, follow "Turn on PC + phone sync" in README.md and paste
// the config object from your Firebase project here.
//
// These values are not secrets: Firebase web config is meant to be public.
// Your data is protected by the rules in firestore.rules, which only let
// a signed-in user read and write their own documents.

window.WT = window.WT || {};
WT.firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};
