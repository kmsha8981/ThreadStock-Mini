/*
 * Texcore V1 - ThreadStock Mini
 * IndexedDB Version 2
 * Existing Product records are preserved during upgrade.
 * Product Name remains the SKU.
 */

const DB_NAME = 'ThreadStockMiniDB';
const DB_VERSION = 2;
const PRODUCT_STORE = 'products';
const SALE_STORE = 'sales';

let dbPromise = null;

function openDatabase() {
    if (!('indexedDB' in window)) {
        return Promise.reject(new Error('ഈ Browser IndexedDB പിന്തുണയ്ക്കുന്നില്ല.'));
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            const transaction = event.target.transaction;
            let productStore;

            if (!db.objectStoreNames.contains(PRODUCT_STORE)) {
                productStore = db.createObjectStore(PRODUCT_STORE, { keyPath: 'productName' });
            } else {
                productStore = transaction.objectStore(PRODUCT_STORE);
            }

            // A unique index prevents one barcode being assigned to multiple products.
            if (!productStore.indexNames.contains('barcode')) {
                productStore.createIndex('barcode', 'barcode', { unique: true });
            }

            if (!db.objectStoreNames.contains(SALE_STORE)) {
                const saleStore = db.createObjectStore(SALE_STORE, { keyPath: 'saleId' });
                saleStore.createIndex('createdAt', 'createdAt', { unique: false });
            }
        };

        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => {
                db.close();
                dbPromise = null;
            };
            resolve(db);
        };

        request.onerror = () => {
            dbPromise = null;
            reject(new Error('Database തുറക്കാൻ കഴിഞ്ഞില്ല: ' + getDatabaseError(request.error)));
        };

        request.onblocked = () => {
            console.warn('Database update തടസ്സപ്പെട്ടു. ThreadStock തുറന്നിരിക്കുന്ന മറ്റ് Tabs അടച്ച് വീണ്ടും ശ്രമിക്കുക.');
        };
    });

    return dbPromise;
}

async function addProduct(productName, barcode = '') {
    const name = String(productName ?? '').trim();
    const code = String(barcode ?? '').trim();
    if (!name) throw new Error('Product Name നൽകണം.');

    const product = { productName: name };
    if (code) product.barcode = code;

    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(PRODUCT_STORE, 'readwrite');
        transaction.objectStore(PRODUCT_STORE).add(product);

        transaction.oncomplete = () => resolve({ success: true, productName: name, sku: name, barcode: code });
        transaction.onabort = () => {
            const error = transaction.error;
            if (error?.name === 'ConstraintError') {
                reject(new Error(code ? 'ഈ Product Name അല്ലെങ്കിൽ Barcode ഇതിനകം നിലവിലുണ്ട്.' : 'ഈ Product Name ഇതിനകം നിലവിലുണ്ട്.'));
            } else {
                reject(new Error('Product Save ചെയ്യാൻ കഴിഞ്ഞില്ല: ' + getDatabaseError(error)));
            }
        };
    });
}

async function getAllProducts() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(PRODUCT_STORE, 'readonly');
        const request = transaction.objectStore(PRODUCT_STORE).getAll();
        request.onsuccess = () => {
            const products = request.result;
            products.sort((a, b) => a.productName.localeCompare(b.productName, undefined, { sensitivity: 'base' }));
            resolve(products);
        };
        request.onerror = () => reject(new Error('Product List ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല: ' + getDatabaseError(request.error)));
    });
}

async function getProductByBarcode(barcode) {
    const code = String(barcode ?? '').trim();
    if (!code) return null;
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(PRODUCT_STORE, 'readonly');
        const store = transaction.objectStore(PRODUCT_STORE);
        if (!store.indexNames.contains('barcode')) {
            reject(new Error('Barcode Index ലഭ്യമല്ല. Application refresh ചെയ്ത് വീണ്ടും ശ്രമിക്കുക.'));
            return;
        }
        const request = store.index('barcode').get(code);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(new Error('Barcode പരിശോധിക്കാൻ കഴിഞ്ഞില്ല: ' + getDatabaseError(request.error)));
    });
}

async function addSale(product, saleAmount) {
    if (!product || !product.productName) throw new Error('ആദ്യം Barcode ഉപയോഗിച്ച് Product കണ്ടെത്തുക.');
    const amount = Number(saleAmount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('ശരിയായ Sale Amount നൽകുക.');

    const sale = {
        saleId: (crypto.randomUUID ? crypto.randomUUID() : 'sale-' + Date.now() + '-' + Math.random().toString(16).slice(2)),
        productName: product.productName,
        sku: product.productName,
        barcode: product.barcode || '',
        saleAmount: Math.round(amount * 100) / 100,
        createdAt: new Date().toISOString()
    };

    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(SALE_STORE, 'readwrite');
        transaction.objectStore(SALE_STORE).add(sale);
        transaction.oncomplete = () => resolve(sale);
        transaction.onabort = () => reject(new Error('Sale Save ചെയ്യാൻ കഴിഞ്ഞില്ല: ' + getDatabaseError(transaction.error)));
    });
}

async function getRecentSales() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(SALE_STORE, 'readonly');
        const request = transaction.objectStore(SALE_STORE).getAll();
        request.onsuccess = () => {
            const sales = request.result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            resolve(sales.slice(0, 20));
        };
        request.onerror = () => reject(new Error('Sale List ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല: ' + getDatabaseError(request.error)));
    });
}

function getDatabaseError(error) {
    if (!error) return 'അറിയാത്ത Storage Error';
    if (error.name === 'QuotaExceededError') return 'Browser Storage നിറഞ്ഞിരിക്കുന്നു. Storage സ്ഥലം പരിശോധിക്കുക.';
    if (error.name === 'SecurityError') return 'Browser Storage ഉപയോഗിക്കാൻ അനുമതിയില്ല.';
    if (error.name === 'NotAllowedError') return 'Browser Storage ഉപയോഗിക്കാൻ അനുമതിയില്ല.';
    return error.message || 'അറിയാത്ത Database Error';
}
