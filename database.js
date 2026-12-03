
/*
 * Texcore V1
 * ThreadStock Mini
 * IndexedDB Database
 *
 * Product Name = SKU
 * No separate SKU field
 */

const DB_NAME = "ThreadStockMiniDB";
const DB_VERSION = 1;
const STORE_NAME = "products";

let dbPromise = null;

/**
 * Open or create IndexedDB database
 */
function openDatabase() {
    if (!("indexedDB" in window)) {
        return Promise.reject(
            new Error("ഈ Browser IndexedDB പിന്തുണയ്ക്കുന്നില്ല.")
        );
    }

    if (dbPromise) {
        return dbPromise;
    }

    dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;

            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, {
                    keyPath: "productName"
                });
            }
        };

        request.onsuccess = (event) => {
            const db = event.target.result;

            db.onversionchange = () => {
                db.close();
                dbPromise = null;
            };

            resolve(db);
        };

        request.onerror = () => {
            dbPromise = null;
            reject(
                new Error(
                    "Database തുറക്കാൻ കഴിഞ്ഞില്ല: " +
                    getDatabaseError(request.error)
                )
            );
        };

        request.onblocked = () => {
            console.warn(
                "Database update മറ്റൊരു തുറന്ന Browser connection കാരണം തടസ്സപ്പെട്ടു."
            );
        };
    });

    return dbPromise;
}

/**
 * Add a new product
 * Product Name itself is the unique SKU
 */
async function addProduct(productName) {
    const name = String(productName ?? "").trim();

    if (!name) {
        throw new Error("Product Name നൽകണം.");
    }

    const db = await openDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(
            STORE_NAME,
            "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);

        store.add({
            productName: name
        });

        transaction.oncomplete = () => {
            resolve({
                success: true,
                productName: name,
                sku: name
            });
        };

        transaction.onabort = () => {
            const error = transaction.error;

            if (error?.name === "ConstraintError") {
                reject(
                    new Error(
                        "ഈ Product Name ഇതിനകം നിലവിലുണ്ട്."
                    )
                );
            } else {
                reject(
                    new Error(
                        "Product Save ചെയ്യാൻ കഴിഞ്ഞില്ല: " +
                        getDatabaseError(error)
                    )
                );
            }
        };
    });
}

/**
 * Get all saved products
 */
async function getAllProducts() {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(
            STORE_NAME,
            "readonly"
        );

        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => {
            const products = request.result;

            products.sort((a, b) =>
                a.productName.localeCompare(
                    b.productName,
                    undefined,
                    { sensitivity: "base" }
                )
            );

            resolve(products);
        };

        request.onerror = () => {
            reject(
                new Error(
                    "Product List ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല: " +
                    getDatabaseError(request.error)
                )
            );
        };
    });
}

/**
 * Convert database errors into readable messages
 */
function getDatabaseError(error) {
    if (!error) {
        return "അറിയാത്ത Storage Error";
    }

    if (error.name === "QuotaExceededError") {
        return "Browser Storage നിറഞ്ഞിരിക്കുന്നു. Storage സ്ഥലം പരിശോധിക്കുക.";
    }

    if (error.name === "SecurityError") {
        return "Browser Storage ഉപയോഗിക്കാൻ അനുമതിയില്ല.";
    }

    return error.message || "അറിയാത്ത Database Error";
}
