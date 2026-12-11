$(async function () {
    let products = [];
    let editingId = null;


    function showMessage(message, isError = false) {
        if (isError) {
            ClubPortal.message("#productMessage", message, "danger");
        } else {
            ClubPortal.message("#productMessage", message, "success");
        }
    }


    function resetForm() {
        $("#productForm")[0].reset();
        $("#productId").prop("readOnly", false);
        $("#unit").val("Each");
        $("#saveProduct").text("Add Product");
        editingId = null;
    }


    async function loadProducts() {
        products = await ClubPortal.api("products");
        displayProducts();
    }


    function displayProducts() {
        const searchText = String($("#searchId").val() || "").trim().toLowerCase();
        const tableBody = $("#productTableBody").empty();

        const matchingProducts = products.filter(function (item) {
            const values = [item.productId, item.description, item.category, item.additionalInfo];
            return values.some(function (value) {
                return String(value || "").toLowerCase().includes(searchText);
            });
        });

        if (matchingProducts.length === 0) {
            ClubPortal.emptyRow(tableBody, 6, "No matching products.");
            return;
        }

        matchingProducts.forEach(function (item) {
            const row = $("<tr>");
            const values = [
                item.productId,
                item.description,
                item.category,
                item.unitOfMeasure,
                "$" + Number(item.price).toFixed(2)
            ];

            values.forEach(function (value) {
                ClubPortal.cell(row, value);
            });

            const editButton = $("<button>")
                .attr("type", "button")
                .addClass("btn btn-sm btn-outline-light me-2")
                .text("Edit")
                .on("click", function () {
                    editProduct(item);
                });

            const deleteButton = $("<button>")
                .attr("type", "button")
                .addClass("btn btn-sm btn-danger")
                .text("Delete")
                .on("click", function () {
                    deleteProduct(item);
                });

            const actions = $("<td>").addClass("text-nowrap");
            actions.append(editButton, deleteButton);
            row.append(actions);
            tableBody.append(row);
        });
    }


    function editProduct(product) {
        $("#productId").val(product.productId).prop("readOnly", true);
        $("#description").val(product.description);
        $("#category").val(product.category);
        $("#unit").val(product.unitOfMeasure);
        $("#price").val(product.price);
        $("#additionalInfo").val(product.additionalInfo || "");
        editingId = product.productId;
        $("#saveProduct").text("Update Product");
        $("#description").trigger("focus");
    }


    async function deleteProduct(product) {
        if (confirm("Delete product " + product.productId + "?")) {
            try {
                await ClubPortal.api("products/" + encodeURIComponent(product.productId), "DELETE");
                resetForm();
                await loadProducts();
                showMessage("Product deleted.");
            } catch (error) {
                ClubPortal.error("#productMessage", error);
            }
        }
    }

    $("#productForm").on("submit", async function (event) {
        event.preventDefault();

        const productId = String($("#productId").val() || "").trim().toUpperCase();
        const description = String($("#description").val() || "").trim();
        const category = String($("#category").val() || "").trim();
        const unitOfMeasure = String($("#unit").val() || "").trim();
        const priceText = String($("#price").val() || "").trim();
        const additionalInfo = String($("#additionalInfo").val() || "").trim();
        const price = Number(priceText);

        if (!/^[A-Z0-9_-]{3,20}$/.test(productId) || description.length < 3 ||
            !category || !unitOfMeasure || !Number.isFinite(price) || price <= 0) {
            showMessage("Enter a valid ID (3–20 letters/numbers), description, category, unit, and positive price.", true);
            return;
        }

        const product = {
            productId: productId,
            description: description,
            category: category,
            unitOfMeasure: unitOfMeasure,
            price: Math.round(price * 100) / 100,
            additionalInfo: additionalInfo
        };

        const existing = products.findIndex(function (item) {
            return item.productId === productId;
        });

        if (editingId === null && existing !== -1) {
            showMessage("Product ID already exists. Use Edit to update it.", true);
            return;
        }

        if (editingId !== null && editingId !== productId) {
            showMessage("Product IDs cannot be changed while editing.", true);
            return;
        }

        try {
            $("#saveProduct").prop("disabled", true);
            let action;
            if (editingId === null) {
                await ClubPortal.api("products", "POST", product);
                action = "added";
            } else {
                await ClubPortal.api("products/" + encodeURIComponent(editingId), "PUT", product);
                action = "updated";
            }
            resetForm();
            await loadProducts();
            showMessage("Product " + action + " successfully. Saved on server.");
        } catch (error) {
            ClubPortal.error("#productMessage", error);
        } finally {
            $("#saveProduct").prop("disabled", false);
        }
    });

    $("#resetProduct").on("click", resetForm);
    $("#searchId").on("input", displayProducts);
    $("#searchBtn").on("click", displayProducts);
    $("#exportProducts").on("click", function () {
        ClubPortal.downloadJSON("products-updated.json", products);
    });

    try {
        await loadProducts();
    } catch (error) {
        ClubPortal.error("#productMessage", error);
    }
});
