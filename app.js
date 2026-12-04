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
            showMessage(saleMessage, 'ഈ Browser-ൽ Camera Access ലഭ്യമല്ല.', 'error');
            return;
        }
        if (!('BarcodeDetector' in window)) {
            showMessage(saleMessage, 'ഈ Chrome പതിപ്പിൽ Native Barcode Scanner ലഭ്യമല്ല. Barcode Number താഴെ നൽകി Find ഉപയോഗിച്ച് Sale Test തുടരാം.', 'error');
            return;
        }
        try {
            const supported = await BarcodeDetector.getSupportedFormats();
            if (!supported.includes('code_128')) {
                showMessage(saleMessage, 'ഈ Browser Code 128 Barcode വായിക്കുന്നതിനെ പിന്തുണയ്ക്കുന്നില്ല. Barcode Number കൈയോടെ നൽകി Find ഉപയോഗിക്കുക.', 'error');
                return;
            }
            barcodeDetector = new BarcodeDetector({ formats: ['code_128'] });
            cameraStream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: { facingMode: { exact: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 } }
            });
            scannerVideo.srcObject = cameraStream;
            scannerPanel.hidden = false;
            startScannerButton.disabled = true;
            stopScannerButton.disabled = false;
            scannerStatus.textContent = 'Front Camera പ്രവർത്തിക്കുന്നു. Barcode ക്യാമറയ്ക്ക് മുന്നിൽ കാണിക്കുക.';
            await scannerVideo.play();
            scanFrameId = requestAnimationFrame(scanBarcodeFrame);
        } catch (error) {
            stopScanner();
            let message = 'Camera തുറക്കാൻ കഴിഞ്ഞില്ല: ' + (error.message || 'Unknown error');
            if (error.name === 'NotAllowedError') message = 'Camera Permission അനുവദിക്കുക. Chrome Site Settings-ൽ Camera Allow ചെയ്യുക.';
            if (error.name === 'NotFoundError') message = 'Front Camera കണ്ടെത്താനായില്ല.';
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
                    const now = Date.now();
                    if (code && (code !== lastDetectedCode || now - lastDetectedAt > 2500)) {
                        lastDetectedCode = code;
                        lastDetectedAt = now;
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
