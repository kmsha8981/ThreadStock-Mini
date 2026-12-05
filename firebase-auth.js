/*
 * Texcore V1 - ThreadStock Mini
 * Step 2.8.3 - Firebase Google Authentication
 * Popup Sign-In Version
 *
 * Authentication only. Business membership and Firestore authorization
 * are implemented in later steps.
 */

import { initializeApp } from
    "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    onAuthStateChanged,
    signOut,
    setPersistence,
    browserLocalPersistence
} from
    "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyCH_NDdThrerHHWRaiJq9vNBwmBOkbtEVE",
    authDomain: "threadstock-mini.firebaseapp.com",
    projectId: "threadstock-mini",
    storageBucket: "threadstock-mini.firebasestorage.app",
    messagingSenderId: "856104940557",
    appId: "1:856104940557:web:4f7d81a9dc1745a8b2d144"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const loginButton = document.getElementById("googleLoginButton");
const logoutButton = document.getElementById("googleLogoutButton");
const authStatus = document.getElementById("authStatus");
const userInfo = document.getElementById("authUserInfo");

function showStatus(message, type = "info") {
    if (!authStatus) return;
    authStatus.textContent = message;
    authStatus.dataset.type = type;
}

async function initializeAuthentication() {
    if (!loginButton || !logoutButton || !authStatus || !userInfo) {
        console.error("Firebase Authentication UI elements are missing.");
        return;
    }

    loginButton.disabled = true;
    try {
        await setPersistence(auth, browserLocalPersistence);
        showStatus("Google Account ഉപയോഗിച്ച് Sign-In ചെയ്യുക.");
    } catch (error) {
        showStatus("Authentication ആരംഭിക്കാൻ കഴിഞ്ഞില്ല: " + error.message, "error");
    } finally {
        loginButton.disabled = false;
    }
}

loginButton?.addEventListener("click", async () => {
    loginButton.disabled = true;
    showStatus("Google Login തുറക്കുന്നു...");

    try {
        const result = await signInWithPopup(auth, googleProvider);
        console.log("Firebase User UID:", result.user.uid);
        showStatus("Google Login വിജയിച്ചു.", "success");
    } catch (error) {
        let message = "Login പരാജയപ്പെട്ടു.";
        if (error.code === "auth/popup-closed-by-user") {
            message = "Login പൂർത്തിയാക്കുന്നതിന് മുമ്പ് Popup അടച്ചു.";
        } else if (error.code === "auth/popup-blocked") {
            message = "Browser Popup തടഞ്ഞു. Popup അനുവദിക്കുക.";
        } else if (error.code === "auth/unauthorized-domain") {
            message = "Firebase Authorized Domains പരിശോധിക്കുക.";
        } else if (error.code === "auth/network-request-failed") {
            message = "Internet Connection പരിശോധിക്കുക.";
        } else {
            message += " " + error.message;
        }
        showStatus(message, "error");
    } finally {
        loginButton.disabled = false;
    }
});

onAuthStateChanged(auth, (user) => {
    if (!loginButton || !logoutButton || !userInfo) return;

    if (user) {
        loginButton.hidden = true;
        logoutButton.hidden = false;
        userInfo.hidden = false;
        userInfo.textContent = "Signed in: " + (user.email || "Google Account");
        showStatus("Firebase Login വിജയിച്ചു.", "success");
    } else {
        loginButton.hidden = false;
        logoutButton.hidden = true;
        userInfo.hidden = true;
        userInfo.textContent = "";
        showStatus("Google Account ഉപയോഗിച്ച് Sign-In ചെയ്യുക.");
    }

    // Inform app modules. Firestore Rules must enforce actual data access.
    window.dispatchEvent(new CustomEvent("threadstock-auth-state", {
        detail: { user }
    }));
});

logoutButton?.addEventListener("click", async () => {
    logoutButton.disabled = true;
    try {
        await signOut(auth);
        showStatus("Sign-Out വിജയിച്ചു.", "success");
    } catch (error) {
        showStatus("Sign-Out പരാജയപ്പെട്ടു: " + error.message, "error");
    } finally {
        logoutButton.disabled = false;
    }
});

initializeAuthentication();
