/*
 * Texcore V1 - ThreadStock Mini
 * Step 2.8.6 - Local Product Upload to Firestore
 *
 * Uploads IndexedDB Products to Cloud only when the user taps the button.
 * Local IndexedDB records are never deleted or modified by this module.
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
  query,
  setDoc,
  where
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

export const BUSINESS_ID = "THREADSTOCK001";
const APPROVED_UID = "moPlycN8l3ZhtptYf99Ng0bac4W2";

export const businessRef = doc(db, "businesses", BUSINESS_ID);
export const memberRef = doc(db, "businesses", BUSINESS_ID, "members", APPROVED_UID);
export const productsRef = collection(db, "businesses", BUSINESS_ID, "products");
export const salesRef = collection(db, "businesses", BUSINESS_ID, "sales");

const firestoreStatus = document.getElementById("firestoreStatus");
const syncButton = document.getElementById("uploadProductsButton");
const syncStatus = document.getElementById("productSyncStatus");
const downloadButton = document.getElementById("downloadCloudProductsButton");
const downloadStatus = document.getElementById("cloudDownloadStatus");

function showStatus(element, message, type = "info") {
  if (!element) return;
  element.textContent = message;
  element.dataset.type = type;
}

export async function checkFirestoreConnection(user = auth.currentUser) {
  if (!user) throw new Error("ആദ്യം അംഗീകൃത Google Account ഉപയോഗിച്ച് Login ചെയ്യുക.");
  if (user.uid !== APPROVED_UID) {
    throw new Error("ഈ Google Account-ന് ThreadStock Mini access അനുവദിച്ചിട്ടില്ല.");
  }

  const memberSnapshot = await getDoc(memberRef);
  if (!memberSnapshot.exists() || memberSnapshot.data().active !== true) {
    throw new Error("Business Member അംഗീകാരം ലഭിച്ചിട്ടില്ല. Firestore Member Document പരിശോധിക്കുക.");
  }

  const productsSnapshot = await getDocs(query(productsRef, limit(1)));
  return {
    success: true,
    businessId: BUSINESS_ID,
    productCollectionReadable: true,
    sampleCount: productsSnapshot.size
  };
}

function productDocumentId(productName) {
  // Encodes slashes and special characters so the name can safely be a document ID.
  return encodeURIComponent(String(productName).trim());
}

export async function downloadCloudProductsToLocal() {
  const user = auth.currentUser;
  await checkFirestoreConnection(user);

  if (typeof getAllProducts !== "function" ||
      typeof addProduct !== "function" ||
      typeof getProductByBarcode !== "function") {
    throw new Error("IndexedDB Functions ലഭ്യമല്ല. Page Refresh ചെയ്ത് വീണ്ടും ശ്രമിക്കുക.");
  }

  const cloudSnapshot = await getDocs(productsRef);
  const localProducts = await getAllProducts();
  const localByName = new Map(localProducts.map((item) => [String(item.productName).trim(), item]));

  let downloaded = 0;
  let alreadyPresent = 0;
  let conflicts = 0;
  const errors = [];

  for (const cloudDocument of cloudSnapshot.docs) {
    const cloudData = cloudDocument.data();
    const name = String(cloudData.productName || "").trim();
    const barcode = String(cloudData.barcode || "").trim();

    if (!name || String(cloudData.sku || "").trim() !== name) {
      conflicts++;
      errors.push("Cloud Document " + cloudDocument.id + ": Product Name / SKU ശരിയല്ല.");
      continue;
    }

    const localMatch = localByName.get(name);
    if (localMatch) {
      if (String(localMatch.barcode || "").trim() === barcode) {
        alreadyPresent++;
      } else {
        conflicts++;
        errors.push(name + ": Tablet-ലും Cloud-ലും Barcode വ്യത്യസ്തമാണ്.");
      }
      continue;
    }

    if (barcode) {
      const barcodeMatch = await getProductByBarcode(barcode);
      if (barcodeMatch && barcodeMatch.productName !== name) {
        conflicts++;
        errors.push(name + ": ഈ Barcode Tablet-ൽ മറ്റൊരു Product ഉപയോഗിക്കുന്നു.");
        continue;
      }
    }

    try {
      await addProduct(name, barcode);
      localByName.set(name, { productName: name, ...(barcode ? { barcode } : {}) });
      downloaded++;
    } catch (error) {
      conflicts++;
      errors.push(name + ": " + (error.message || error.code || "Download പരാജയപ്പെട്ടു"));
    }
  }

  return {
    total: cloudSnapshot.size,
    downloaded,
    alreadyPresent,
    conflicts,
    errors
  };
}

export async function uploadLocalProductsToCloud() {
  const user = auth.currentUser;
  await checkFirestoreConnection(user);

  if (typeof getAllProducts !== "function") {
    throw new Error("Local IndexedDB Product List ലഭ്യമല്ല. Page Refresh ചെയ്ത് വീണ്ടും ശ്രമിക്കുക.");
  }

  const localProducts = await getAllProducts();
  if (!localProducts.length) {
    return { total: 0, uploaded: 0, alreadyPresent: 0, conflicts: 0 };
  }

  let uploaded = 0;
  let alreadyPresent = 0;
  let conflicts = 0;
  const errors = [];

  for (const product of localProducts) {
    const name = String(product.productName || "").trim();
    const barcode = String(product.barcode || "").trim();

    if (!name) {
      conflicts++;
      errors.push("Product Name ഇല്ലാത്ത ഒരു റെക്കോർഡ് ഒഴിവാക്കി.");
      continue;
    }

    const productRef = doc(productsRef, productDocumentId(name));

    try {
      const existingProduct = await getDoc(productRef);
      if (existingProduct.exists()) {
        const cloudData = existingProduct.data();
        const cloudBarcode = String(cloudData.barcode || "").trim();

        if (String(cloudData.productName || "").trim() === name && cloudBarcode === barcode) {
          alreadyPresent++;
        } else {
          conflicts++;
          errors.push(name + ": Cloud-ൽ ഇതേ പേരിൽ വ്യത്യസ്ത വിവരങ്ങളുണ്ട്.");
        }
        continue;
      }

      if (barcode) {
        const barcodeQuery = query(productsRef, where("barcode", "==", barcode), limit(1));
        const barcodeMatches = await getDocs(barcodeQuery);
        const otherProduct = barcodeMatches.docs.find((item) => item.id !== productRef.id);
        if (otherProduct) {
          conflicts++;
          errors.push(name + ": ഈ Barcode മറ്റൊരു Cloud Product ഉപയോഗിക്കുന്നു.");
          continue;
        }
      }

      const cloudProduct = {
        productName: name,
        sku: name
      };
      if (barcode) cloudProduct.barcode = barcode;

      await setDoc(productRef, cloudProduct);
      uploaded++;
    } catch (error) {
      conflicts++;
      errors.push(name + ": " + (error.message || error.code || "Upload പരാജയപ്പെട്ടു"));
    }
  }

  return { total: localProducts.length, uploaded, alreadyPresent, conflicts, errors };
}

if (syncButton) {
  syncButton.disabled = true;
  syncButton.addEventListener("click", async () => {
    syncButton.disabled = true;
    showStatus(syncStatus, "Local Products Cloud-ലേക്ക് Upload ചെയ്യുന്നു...");
    try {
      const result = await uploadLocalProductsToCloud();
      const summary = "ആകെ " + result.total + " | പുതിയ Upload " + result.uploaded +
        " | മുമ്പേ ഉണ്ടായിരുന്നത് " + result.alreadyPresent +
        " | Conflict " + result.conflicts;
      showStatus(syncStatus, summary, result.conflicts ? "warning" : "success");
      if (result.errors?.length) {
        console.warn("Product upload conflicts:", result.errors);
        showStatus(syncStatus, summary + " — വിശദാംശങ്ങൾ Console-ൽ ലഭ്യമാണ്.", "warning");
      }
      console.info("ThreadStock Product Upload Result:", result);
    } catch (error) {
      showStatus(syncStatus, "Upload പരാജയപ്പെട്ടു: " + (error.message || error.code || "Unknown error"), "error");
      console.error("ThreadStock Product Upload failed:", error);
    } finally {
      syncButton.disabled = !auth.currentUser;
    }
  });
}

 
if (downloadButton) {
  downloadButton.disabled = true;
  downloadButton.addEventListener("click", async () => {
    downloadButton.disabled = true;
    showStatus(downloadStatus, "Cloud Products Tablet-ലേക്ക് Download ചെയ്യുന്നു...");
    try {
      const result = await downloadCloudProductsToLocal();
      const summary = "Cloud-ൽ ആകെ " + result.total +
        " | പുതിയ Download " + result.downloaded +
        " | മുമ്പേ ഉണ്ടായിരുന്നത് " + result.alreadyPresent +
        " | Conflict " + result.conflicts;
      showStatus(downloadStatus, summary, result.conflicts ? "warning" : "success");
      if (result.errors?.length) {
        console.warn("Cloud product download conflicts:", result.errors);
      }
      console.info("ThreadStock Product Download Result:", result);
      if (typeof window.refreshProductList === "function") {
        await window.refreshProductList();
      } else {
        window.location.reload();
      }
    } catch (error) {
      showStatus(downloadStatus, "Download പരാജയപ്പെട്ടു: " + (error.message || error.code || "Unknown error"), "error");
      console.error("ThreadStock Product Download failed:", error);
    } finally {
      downloadButton.disabled = !auth.currentUser;
    }
  });
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    showStatus(firestoreStatus, "Firestore പരിശോധിക്കാൻ അംഗീകൃത Google Login ആവശ്യമാണ്.");
    if (syncButton) syncButton.disabled = true;
    if (downloadButton) downloadButton.disabled = true;
    return;
  }

  // Enable controls for the sole approved UID immediately.
  // Each click still re-checks membership and Firestore permissions before any data operation.
  const isApprovedUser = user.uid === APPROVED_UID;
  if (syncButton) syncButton.disabled = !isApprovedUser;
  if (downloadButton) downloadButton.disabled = !isApprovedUser;

  showStatus(firestoreStatus, "Firestore Connection പരിശോധിക്കുന്നു...");

  try {
    await checkFirestoreConnection(user);
    showStatus(
      firestoreStatus,
      "Firestore Connection വിജയിച്ചു. Products വായിക്കാനും Upload / Download ചെയ്യാനും അനുമതിയുണ്ട്.",
      "success"
    );
    if (syncButton) syncButton.disabled = false;
    if (downloadButton) downloadButton.disabled = false;
    console.info("ThreadStock Firestore connection: SUCCESS");
  } catch (error) {
    showStatus(
      firestoreStatus,
      "Firestore Connection പരാജയപ്പെട്ടു: " + (error.message || error.code || "Unknown error"),
      "error"
    );
    console.error("ThreadStock Firestore connection failed:", error);
  }
});
