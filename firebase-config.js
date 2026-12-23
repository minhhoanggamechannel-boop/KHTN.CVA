
/* =====================================================
   STUDY STUDIO - FIREBASE CONFIG
===================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyBgP5nBTW-AnGTxQmffAgz6K-FNOl3atzk",
  authDomain: "studystudio-999a2.firebaseapp.com",
  projectId: "studystudio-999a2",
  storageBucket: "studystudio-999a2.firebasestorage.app",
  messagingSenderId: "348593988357",
  appId: "1:348593988357:web:e32a38ca99063843f14d6c"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

window.studyAuth = firebase.auth();
window.studyDB = firebase.firestore();

console.log("Study Studio: Firebase connected.");
