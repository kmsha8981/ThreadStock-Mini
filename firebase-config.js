/*
 * Texcore V1 - ThreadStock Mini
 * Shared Firebase configuration
 */
import { initializeApp, getApp, getApps } from
  "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth } from
  "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore } from
  "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyCH_NDdThrerHHWRaiJq9vNBwmBOkbtEVE",
  authDomain: "threadstock-mini.firebaseapp.com",
  projectId: "threadstock-mini",
  storageBucket: "threadstock-mini.firebasestorage.app",
  messagingSenderId: "856104940557",
  appId: "1:856104940557:web:4f7d81a9dc1745a8b2d144"
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
