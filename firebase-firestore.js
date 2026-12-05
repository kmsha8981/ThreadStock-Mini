/*
 * Texcore V1 - ThreadStock Mini
 * Step 2.8.5 - Firestore connection check
 *
 * This module only verifies authorized read access.
 * It does not upload, modify, or synchronize local IndexedDB data.
 */
import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from
  "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

export const BUSINESS_ID = "THREADSTOCK001";

export const businessRef = doc(db, "businesses", BUSINESS_ID);
export const memberRef = doc(
  db, "businesses", BUSINESS_ID, "members", "moPlycN8l3ZhtptYf99Ng0bac4W2"
);
export const productsRef = collection(
  db, "businesses", BUSINESS_ID, "products"
);
export const salesRef = collection(
  db, "businesses", BUSINESS_ID, "sales"
);

export async function checkFirestoreConnection(user = auth.currentUser) {
  if (!user) throw new Error("ആദ്യം അംഗീകൃത Google Account ഉപയോഗിച്ച് Login ചെയ്യുക.");
  if (user.uid !== "moPlycN8l3ZhtptYf99Ng0bac4W2") {
    throw new Error("ഈ Google Account-ന് ThreadStock Mini access അനുവദിച്ചിട്ടില്ല.");
  }

  const memberSnapshot = await getDoc(memberRef);
  if (!memberSnapshot.exists() || memberSnapshot.data().active !== true) {
    throw new Error("Business Member അംഗീകാരം ലഭിച്ചിട്ടില്ല. Firestore Member Document പരിശോധിക്കുക.");
  }

  // A one-document read verifies that the authenticated user can read
  // the protected Products collection. No data is written.
  const productsSnapshot = await getDocs(query(productsRef, limit(1)));

  return {
    success: true,
    businessId: BUSINESS_ID,
    productCollectionReadable: true,
    sampleCount: productsSnapshot.size
  };
}

const statusElement = document.getElementById("firestoreStatus");

function showFirestoreStatus(message, type = "info") {
  if (!statusElement) return;
  statusElement.textContent = message;
  statusElement.dataset.type = type;
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    showFirestoreStatus("Firestore പരിശോധിക്കാൻ അംഗീകൃത Google Login ആവശ്യമാണ്.");
    return;
  }

  showFirestoreStatus("Firestore Connection പരിശോധിക്കുന്നു...");
  try {
    await checkFirestoreConnection(user);
    showFirestoreStatus(
      "Firestore Connection വിജയിച്ചു. Products വായിക്കാനുള്ള അനുമതിയും ശരിയാണ്.",
      "success"
    );
    console.info("ThreadStock Firestore connection: SUCCESS");
  } catch (error) {
    console.error("ThreadStock Firestore connection failed:", error);
    showFirestoreStatus(
      "Firestore Connection പരാജയപ്പെട്ടു: " + (error.message || error.code || "Unknown error"),
      "error"
    );
  }
});
