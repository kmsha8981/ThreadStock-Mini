/* Texcore V1 - ThreadStock Mini: Product, Front Camera Barcode and Sale Test */
document.addEventListener('DOMContentLoaded', () => {
    const productForm = document.getElementById('productForm');
    const productNameInput = document.getElementById('productName');
    const productBarcodeInput = document.getElementById('productBarcode');
    const productList = document.getElementById('productList');
    const productCount = document.getElementById('productCount');
    const messageBox = document.getElementById('message');

    const startScannerButton = document.getElementById('startScannerButton');
    const stopScannerButton = document.getElementById('stopScannerButton');
    const scannerPanel = document.getElementById('scannerPanel');
    const scannerVideo = document.getElementById('scannerVideo');
    const scannerStatus = document.getElementById('scannerStatus');
    const scannedBarcodeInput = document.getElementById('scannedBarcode');
    const findProductButton = document.getElementById('findProductButton');
    const matchedProductBox = document.getElementById('matchedProduct');
    const matchedProductName = document.getElementById('matchedProductName');
    const matchedProductSku = document.getElementById('matchedProductSku');
    const saleForm = document.getElementById('saleForm');
    const saleAmountInput = document.getElementById('saleAmount');
    const saveSaleButton = document.getElementById('saveSaleButton');
    const saleMessage = document.getElementById('saleMessage');
    const saleList = document.getElementById('saleList');
    const saleCount = document.getElementById('saleCount');

    let currentMatchedProduct = null;
    let cameraStream = null;
    let barcodeDetector = null;
    let zxingReader = null;
    let scannerControls = null;
    let scanFrameId = null;
    let scanInProgress = false;
    let lastDetectedCode = '';
    let lastDetectedAt = 0;

    function showMessage(element, message, type = 'info') {
        element.textContent = message;
        element.className = 'message ' + type;
        element.hidden = false;
    }

    function clearMessage(element) {
        element.textContent = '';
        element.hidden = true;
    }

    function makeElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    async function loadProducts() {
        try {
            const products = await getAllProducts();
            productCount.textContent = products.length;
            productList.replaceChildren();
            if (!products.length) {
                productList.appendChild(makeElement('p', 'empty-message', 'ഇതുവരെ Products ചേർത്തിട്ടില്ല.'));
                return;
            }
            products.forEach((product, index) => {
                const item = makeElement('div', 'product-item');
                item.appendChild(makeElement('span', 'product-number', String(index + 1)));
                item.appendChild(makeElement('strong', 'product-name', product.productName));
                item.appendChild(makeElement('span', 'product-sku', 'SKU: ' + product.productName));
                item.appendChild(makeElement('span', 'product-barcode', 'Barcode: ' + (product.barcode || 'Not assigned')));
                productList.appendChild(item);
            });
        } catch (error) {
            showMessage(messageBox, error.message, 'error');
        }
    }

    window.refreshProductList = loadProducts;

    async function loadSales() {
        try {
            const sales = await getRecentSales();
            saleCount.textContent = sales.length;
            saleList.replaceChildren();
            if (!sales.length) {
                saleList.appendChild(makeElement('p', 'empty-message', 'ഇതുവരെ Sale Entry ഇല്ല.'));
                return;
            }
            sales.forEach((sale) => {
                const item = makeElement('div', 'sale-item');
                const details = makeElement('div', 'sale-details');
                details.appendChild(makeElement('strong', 'product-name', sale.productName));
                details.appendChild(makeElement('span', 'muted-text', 'Barcode: ' + (sale.barcode || 'N/A')));
                details.appendChild(makeElement('span', 'sale-date', new Date(sale.createdAt).toLocaleString()));
                item.append(details, makeElement('strong', 'sale-amount', '₹' + Number(sale.saleAmount).toFixed(2)));
                saleList.appendChild(item);
            });
        } catch (error) {
            showMessage(saleMessage, error.message, 'error');
        }
    }

    productForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearMessage(messageBox);
        const name = productNameInput.value.trim();
        const barcode = productBarcodeInput.value.trim();
        const button = document.getElementById('saveProductButton');
        button.disabled = true;
        try {
            await addProduct(name, barcode);
            showMessage(messageBox, 'Product വിജയകരമായി Save ചെയ്തു.', 'success');
            productForm.reset();
            await loadProducts();
            productNameInput.focus();
        } catch (error) {
            showMessage(messageBox, error.message, 'error');
        } finally {
            button.disabled = false;
        }
    });

    // Product-only JSON backup. Restore merges records and never deletes or overwrites.
    const exportBackupButton = document.getElementById('exportProductsBackupButton');
    const restoreBackupButton = document.getElementById('restoreProductsBackupButton');
    const restoreBackupFile = document.getElementById('restoreProductsBackupFile');
    const backupStatus = document.getElementById('productBackupStatus');

    function showBackupStatus(message, type = 'info') {
        backupStatus.textContent = message;
        backupStatus.className = 'field-help backup-status ' + type;
    }

    exportBackupButton.addEventListener('click', async () => {
        exportBackupButton.disabled = true;
        showBackupStatus('Products Backup തയ്യാറാക്കുന്നു...');
        try {
            const products = await getAllProducts();
            const backup = {
                app: 'ThreadStock Mini',
                backupType: 'products-only',
                schemaVersion: 1,
                exportedAt: new Date().toISOString(),
                productCount: products.length,
                products: products.map((product) => ({
                    productName: product.productName,
                    ...(product.barcode ? { barcode: product.barcode } : {})
                }))
            };
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const date = new Date().toISOString().slice(0, 10);
            link.href = url;
            link.download = 'ThreadStock_Products_Backup_' + date + '.json';
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            showBackupStatus(products.length + ' Products Backup File ആയി Export ചെയ്തു. File Downloads-ൽ പരിശോധിച്ച് Google Drive-ലേക്ക് Upload ചെയ്യാം.', 'success');
        } catch (error) {
            showBackupStatus('Backup Export പരാജയപ്പെട്ടു: ' + error.message, 'error');
        } finally {
            exportBackupButton.disabled = false;
        }
    });

    restoreBackupButton.addEventListener('click', () => restoreBackupFile.click());

    restoreBackupFile.addEventListener('change', async () => {
        const file = restoreBackupFile.files && restoreBackupFile.files[0];
        if (!file) return;
        restoreBackupButton.disabled = true;
        showBackupStatus('Backup File പരിശോധിക്കുന്നു...');
        try {
            const text = await file.text();
            const backup = JSON.parse(text);
            if (!backup || backup.app !== 'ThreadStock Mini' ||
                backup.backupType !== 'products-only' || backup.schemaVersion !== 1 ||
                !Array.isArray(backup.products)) {
                throw new Error('ഇത് സാധുവായ ThreadStock Mini Product Backup File അല്ല.');
            }

            const validProducts = backup.products.filter((product) =>
                product && typeof product.productName === 'string' &&
                product.productName.trim().length > 0 &&
                (product.barcode === undefined || typeof product.barcode === 'string')
            );
            if (validProducts.length !== backup.products.length) {
                throw new Error('Backup File-ൽ ശരിയായ Product വിവരങ്ങളില്ല. ഒന്നും Restore ചെയ്തിട്ടില്ല.');
            }

            if (!window.confirm(backup.products.length + ' Products Backup-ൽ ഉണ്ട്. നിലവിലുള്ള Products Delete ചെയ്യുകയോ Overwrite ചെയ്യുകയോ ചെയ്യാതെ പുതിയവ മാത്രം ചേർക്കും. തുടരട്ടേ?')) {
                showBackupStatus('Restore റദ്ദാക്കി. നിലവിലുള്ള Data മാറ്റിയിട്ടില്ല.');
                return;
            }

            const localProducts = await getAllProducts();
            const localNames = new Set(localProducts.map((product) => product.productName.trim().toLocaleLowerCase()));
            const localBarcodes = new Map(localProducts.filter((product) => product.barcode)
                .map((product) => [product.barcode, product.productName]));
            let added = 0;
            let alreadyPresent = 0;
            let conflicts = 0;

            for (const item of validProducts) {
                const name = item.productName.trim();
                const barcode = String(item.barcode || '').trim();
                const normalizedName = name.toLocaleLowerCase();

                if (localNames.has(normalizedName)) {
                    alreadyPresent++;
                    continue;
                }
                if (barcode && localBarcodes.has(barcode)) {
                    conflicts++;
                    continue;
                }

                try {
                    await addProduct(name, barcode);
                    added++;
                    localNames.add(normalizedName);
                    if (barcode) localBarcodes.set(barcode, name);
                } catch (error) {
                    if (error.message.includes('ഇതിനകം നിലവിലുണ്ട്')) alreadyPresent++;
                    else conflicts++;
                }
            }

            await loadProducts();
            showBackupStatus('Restore പൂർത്തിയായി. പുതുതായി ചേർത്തത്: ' + added +
                ' | ഇതിനകം ഉണ്ടായിരുന്നത്: ' + alreadyPresent +
                ' | Barcode / Data Conflict: ' + conflicts +
                '. നിലവിലുള്ള Products Delete ചെയ്യുകയോ Overwrite ചെയ്യുകയോ ചെയ്തിട്ടില്ല.', 'success');
        } catch (error) {
            showBackupStatus('Restore പരാജയപ്പെട്ടു: ' + error.message, 'error');
        } finally {
            restoreBackupButton.disabled = false;
            restoreBackupFile.value = '';
        }
    });

    function clearMatchedProduct() {
        currentMatchedProduct = null;
        matchedProductBox.hidden = true;
        matchedProductName.textContent = '';
        matchedProductSku.textContent = '';
        saleAmountInput.value = '';
        saleAmountInput.disabled = true;
        saveSaleButton.disabled = true;
    }

    async function findProductForBarcode(code) {
        clearMessage(saleMessage);
        clearMatchedProduct();
        const barcode = String(code || '').trim();
        if (!barcode) {
            showMessage(saleMessage, 'ആദ്യം Barcode Scan ചെയ്യുക അല്ലെങ്കിൽ നൽകുക.', 'error');
            return;
        }
        scannedBarcodeInput.value = barcode;
        try {
            const product = await getProductByBarcode(barcode);
            if (!product) {
                showMessage(saleMessage, 'ഈ Barcode-ന് Product കണ്ടെത്തിയില്ല. Product Add ചെയ്യുമ്പോൾ ഈ Barcode നൽകിയിട്ടുണ്ടെന്ന് പരിശോധിക്കുക.', 'error');
                return;
            }
            currentMatchedProduct = product;
            matchedProductName.textContent = product.productName;
            matchedProductSku.textContent = 'SKU: ' + product.productName;
            matchedProductBox.hidden = false;
            saleAmountInput.disabled = false;
            saveSaleButton.disabled = false;
            saleAmountInput.focus();
            showMessage(saleMessage, 'Product കണ്ടെത്തി. Sale Amount നൽകുക.', 'success');
        } catch (error) {
            showMessage(saleMessage, error.message, 'error');
        }
    }

    findProductButton.addEventListener('click', () => findProductForBarcode(scannedBarcodeInput.value));
    scannedBarcodeInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            findProductForBarcode(scannedBarcodeInput.value);
        }
    });

    saleForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearMessage(saleMessage);
        if (!currentMatchedProduct) {
            showMessage(saleMessage, 'ആദ്യം Barcode ഉപയോഗിച്ച് Product കണ്ടെത്തുക.', 'error');
            return;
        }
        saveSaleButton.disabled = true;
        try {
            await addSale(currentMatchedProduct, saleAmountInput.value);
            showMessage(saleMessage, 'Sale Test Entry വിജയകരമായി Save ചെയ്തു.', 'success');
            scannedBarcodeInput.value = '';
            saleAmountInput.value = '';
            clearMatchedProduct();
            await loadSales();
        } catch (error) {
            showMessage(saleMessage, error.message, 'error');
            saveSaleButton.disabled = false;
        }
    });

    async function startScanner() {
        clearMessage(saleMessage);
        if (!window.isSecureContext) {
            showMessage(saleMessage, 'Camera ഉപയോഗിക്കാൻ HTTPS ആവശ്യമാണ്. GitHub Pages Link ഉപയോഗിച്ച് തുറക്കുക.', 'error');
            return;
        }
        if (!navigator.mediaDevices?.getUserMedia) {
            showMessage(saleMessage, 'ഈ Browser-ൽ Camera Access ലഭ്യമല്ല. Chrome Camera Permission പരിശോധിക്കുക.', 'error');
            return;
        }

        // Show the camera area immediately. Permission is requested before checking
        // which barcode decoder is available, fixing the previous no-permission issue.
        scannerPanel.hidden = false;
        startScannerButton.disabled = true;
        stopScannerButton.disabled = false;
        scannerStatus.textContent = 'Front Camera Permission ആവശ്യപ്പെടുന്നു...';

        try {
            if (window.ZXing && typeof window.ZXing.BrowserMultiFormatReader === 'function') {
                // ZXing reads Code 128 and common retail barcode formats without
                // relying on the browser's experimental BarcodeDetector API.
                zxingReader = new ZXing.BrowserMultiFormatReader();
                scannerStatus.textContent = 'Front Camera തുറക്കുന്നു. Permission ചോദിച്ചാൽ Allow അമർത്തുക.';
                await zxingReader.decodeFromConstraints(
                    { audio: false, video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
                    scannerVideo,
                    (result, error, controls) => {
                        if (controls) scannerControls = controls;
                        if (result) {
                            const code = result.getText();
                            if (code) {
                                scannerStatus.textContent = 'Barcode കണ്ടെത്തി: ' + code;
                                scannedBarcodeInput.value = code;
                                stopScanner();
                                findProductForBarcode(code);
                            }
                        }
                    }
                );
                scannerStatus.textContent = 'Front Camera പ്രവർത്തിക്കുന്നു. Barcode ക്യാമറയ്ക്ക് മുന്നിൽ കാണിക്കുക.';
                return;
            }

            // Fallback: still request and open the camera first. If the browser has
            // its native detector, use it; otherwise keep manual barcode entry available.
            cameraStream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 } }
            });
            scannerVideo.srcObject = cameraStream;
            await scannerVideo.play();

            if ('BarcodeDetector' in window) {
                let formats = [];
                try { formats = await BarcodeDetector.getSupportedFormats(); } catch (_) {}
                const usable = formats.filter((format) => ['code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_39', 'itf'].includes(format));
                if (usable.length) {
                    barcodeDetector = new BarcodeDetector({ formats: usable });
                    scannerStatus.textContent = 'Front Camera പ്രവർത്തിക്കുന്നു. Barcode കാണിക്കുക.';
                    scanFrameId = requestAnimationFrame(scanBarcodeFrame);
                    return;
                }
            }
            scannerStatus.textContent = 'Camera തുറന്നു. ഈ Browser-ൽ Barcode decoder ലഭ്യമല്ല; Barcode Number കൈയോടെ നൽകി Find ഉപയോഗിക്കാം.';
        } catch (error) {
            stopScanner();
            let message = 'Camera തുറക്കാൻ കഴിഞ്ഞില്ല: ' + (error.message || 'Unknown error');
            if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
                message = 'Camera Permission അനുവദിക്കുക. Chrome Site Settings → Camera → Allow തിരഞ്ഞെടുക്കുക.';
            } else if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') {
                message = 'Front Camera കണ്ടെത്താനായില്ല. Tablet-ൽ Camera ലഭ്യമാണെന്ന് പരിശോധിക്കുക.';
            } else if (error.name === 'NotReadableError') {
                message = 'Camera മറ്റൊരു App ഉപയോഗിക്കുന്നുണ്ടാകാം. Camera App അടച്ച് വീണ്ടും ശ്രമിക്കുക.';
            }
            showMessage(saleMessage, message, 'error');
        }
    }

    async function scanBarcodeFrame() {
        if (!cameraStream || !barcodeDetector || scannerVideo.readyState < 2) {
            if (cameraStream) scanFrameId = requestAnimationFrame(scanBarcodeFrame);
            return;
        }
        if (!scanInProgress) {
            scanInProgress = true;
            try {
                const detections = await barcodeDetector.detect(scannerVideo);
                if (detections.length) {
                    const code = detections[0].rawValue;
                    if (code) {
                        scannedBarcodeInput.value = code;
                        scannerStatus.textContent = 'Barcode കണ്ടെത്തി: ' + code;
                        stopScanner();
                        await findProductForBarcode(code);
                        return;
                    }
                }
            } catch (error) {
                scannerStatus.textContent = 'Scan ചെയ്യുമ്പോൾ പ്രശ്നം. Barcode വ്യക്തമായി കാണിക്കുക.';
            } finally {
                scanInProgress = false;
            }
        }
        if (cameraStream) scanFrameId = requestAnimationFrame(scanBarcodeFrame);
    }

    function stopScanner() {
        if (scanFrameId) cancelAnimationFrame(scanFrameId);
        scanFrameId = null;
        if (scannerControls) {
            try { scannerControls.stop(); } catch (_) {}
            scannerControls = null;
        }
        if (zxingReader) {
            try { zxingReader.reset(); } catch (_) {}
            zxingReader = null;
        }
        if (cameraStream) {
            cameraStream.getTracks().forEach((track) => track.stop());
            cameraStream = null;
        }
        scannerVideo.srcObject = null;
        scannerPanel.hidden = true;
        startScannerButton.disabled = false;
        stopScannerButton.disabled = true;
    }

    startScannerButton.addEventListener('click', startScanner);
    stopScannerButton.addEventListener('click', stopScanner);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopScanner();
    });
    window.addEventListener('pagehide', stopScanner);

    loadProducts();
    loadSales();
});
