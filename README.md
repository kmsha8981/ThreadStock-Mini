# ThreadStock Mini - Texcore V1

Offline-first Product Management and Barcode Sale Test PWA.

## Files
- `index.html` - Application interface
- `style.css` - Tablet-first responsive design
- `app.js` - Product, front-camera scanner and sale test logic
- `database.js` - IndexedDB storage and safe version upgrade
- `manifest.json` - PWA manifest
- `sw.js` - Offline application cache

## Test Build 1.2 features
- Product Name remains the SKU.
- Optional unique Barcode Number per product.
- Product Name and Barcode duplicate prevention.
- Front-camera scanning using the ZXing JavaScript decoder (Code 128 and common retail barcode formats).
- The ZXing library is fetched from jsDelivr on the first online load and cached by the Service Worker for later offline use. Keep Internet on during the first update so the library can be cached.
- If ZXing cannot load, the app still requests camera permission; it uses the browser BarcodeDetector when available, otherwise manual Barcode entry remains available.
- Manual Barcode entry as a fallback if the browser does not support BarcodeDetector.
- Product lookup by Barcode.
- Sale Amount entry and local sale-test history.
- Product and Sale data are stored in IndexedDB and work offline after the application files have been cached.

## Existing data migration
IndexedDB database version is upgraded from 1 to 2. Existing `products` records are retained. A unique barcode index and a new `sales` store are added. Do not clear browser site data during the update.

## Camera requirements
- Open the application through its HTTPS GitHub Pages URL.
- Allow Camera permission in Chrome.
- The scanner requests the front camera (`facingMode: user`).
- Camera scanning requires HTTPS and Chrome camera permission. The first online load must successfully fetch and cache the ZXing library for offline scanning. If the library is unavailable and the browser has no supported native detector, use manual Barcode entry and Find.

## Important scope limits
- Sale entries are test records only.
- No stock deduction, purchase, GST, profit calculation, Firebase sync, or Google Sheets integration is included.
- Sale entries are stored locally in this browser's IndexedDB; they are not synchronized to other devices.

## Update instructions
Upload all project files to the existing GitHub repository root, replacing the corresponding files. Keep `icon-192.png` and `icon-512.png` unchanged. After deployment, open the GitHub Pages app while online and allow the new Service Worker to update. Existing IndexedDB product data should be preserved by the database upgrade.
