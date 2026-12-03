
/*
 * Texcore V1
 * ThreadStock Mini
 * Application Logic
 *
 * Features:
 * 1. Product Add
 * 2. Product View
 */

document.addEventListener("DOMContentLoaded", () => {

    const productForm = document.getElementById("productForm");
    const productNameInput = document.getElementById("productName");
    const productList = document.getElementById("productList");
    const messageBox = document.getElementById("message");
    const productCount = document.getElementById("productCount");

    /**
     * Display application messages
     */
    function showMessage(message, type = "info") {
        if (!messageBox) return;

        messageBox.textContent = message;
        messageBox.className = "message " + type;
        messageBox.hidden = false;
    }

    /**
     * Clear application messages
     */
    function clearMessage() {
        if (!messageBox) return;

        messageBox.textContent = "";
        messageBox.hidden = true;
    }

    /**
     * Load and display all products
     */
    async function loadProducts() {

        if (!productList) return;

        productList.replaceChildren();

        try {
            const products = await getAllProducts();

            if (productCount) {
                productCount.textContent = products.length;
            }

            if (products.length === 0) {
                const emptyMessage = document.createElement("p");
                emptyMessage.textContent = "ഇതുവരെ Products ചേർത്തിട്ടില്ല.";
                emptyMessage.className = "empty-message";

                productList.appendChild(emptyMessage);
                return;
            }

            products.forEach((product, index) => {

                const item = document.createElement("div");
                item.className = "product-item";

                const number = document.createElement("span");
                number.className = "product-number";
                number.textContent = index + 1;

                const name = document.createElement("span");
                name.className = "product-name";
                name.textContent = product.productName;

                const sku = document.createElement("span");
                sku.className = "product-sku";
                sku.textContent = "SKU: " + product.productName;

                item.append(number, name, sku);
                productList.appendChild(item);

            });

        } catch (error) {
            showMessage(error.message, "error");
        }
    }

    /**
     * Add a new product
     */
    async function handleProductAdd(event) {

        event.preventDefault();
        clearMessage();

        const productName = productNameInput.value.trim();

        if (!productName) {
            showMessage("ദയവായി Product Name നൽകുക.", "error");
            productNameInput.focus();
            return;
        }

        const submitButton = productForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
        }

        try {

            await addProduct(productName);

            showMessage(
                "Product വിജയകരമായി Save ചെയ്തു.",
                "success"
            );

            productForm.reset();

            await loadProducts();

            productNameInput.focus();

        } catch (error) {

            showMessage(error.message, "error");

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
            }

        }
    }

    /**
     * Initialize application
     */
    if (productForm) {
        productForm.addEventListener(
            "submit",
            handleProductAdd
        );
    }

    loadProducts();

});
