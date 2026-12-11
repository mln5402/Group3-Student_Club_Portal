$(async function () {
    const app = ClubPortal;
    let products = [];
    let cart = [];
    let busy = false;

    async function saveCart(next, message) {
        if (busy) {
            return;
        }
        busy = true;
        try {
            const saved = await app.ajax('cart', { items: next });
            cart = saved.items;
            displayCart();
            app.message('#ajaxMessage', message || 'Cart saved on server.', 'success');
        } catch (e) {
            app.error('#ajaxMessage', e);
        } finally {
            busy = false;
        }
    }

    function searchProducts() {
        const query = $('#cartSearch').val().trim().toLowerCase();
        const matches = $.grep(products, function (product) {
            return [product.productId, product.description, product.category, product.additionalInfo]
                .some(function (value) {
                return String(value || '').toLowerCase().includes(query);
            });
        });
        displayProducts(matches);
    }

    function displayProducts(matches) {
        $('#resultCount').text(matches.length + ' product(s) found');
        const results = $('#searchResults').empty();
        if (!matches.length) {
            $('<p class="text-soft">No products found.</p>').appendTo(results);
            return;
        }
        matches.forEach(function (product) {
            const outer = $('<div class="col-md-6 col-xl-4">');
            const tile = $('<div class="product-tile d-flex flex-column">');
            $('<h3>').text(product.description).appendTo(tile);
            $('<p class="small mb-2">').text(product.productId + ' • ' + product.category + ' • ' + product.unitOfMeasure).appendTo(tile);
            $('<p class="small flex-grow-1">').text(product.additionalInfo || 'Club merchandise').appendTo(tile);
            $('<p class="price">').text(app.money(product.price)).appendTo(tile);
            $('<button type="button" class="btn btn-primary">Add to Cart</button>')
                .on('click', function () {
                return addToCart(product);
            }).appendTo(tile);
            outer.append(tile).appendTo(results);
        });
    }

    function copyCart() {
        return cart.map(function (item) {
            return {
                productId: item.productId,
                description: item.description,
                category: item.category,
                unitOfMeasure: item.unitOfMeasure,
                price: item.price,
                quantity: item.quantity
            };
        });
    }

    function addToCart(product) {
        const next = copyCart();
        const existing = next.find(function (i) {
            return i.productId === product.productId;
        });
        if (existing) {
            if (existing.quantity >= 99) {
                return app.message('#ajaxMessage', 'Maximum 99 of each item.', 'warning');
            }
            existing.quantity++;
        } else {
            next.push({
                productId: product.productId,
                description: product.description,
                category: product.category,
                unitOfMeasure: product.unitOfMeasure,
                price: product.price,
                quantity: 1
            });
        }
        saveCart(next, product.description + ' added to your cart.');
    }

    function changeQuantity(productId, difference) {
        const next = copyCart();
        const item = next.find(function (i) {
            return i.productId === productId;
        });
        if (!item) {
            return;
        }
        item.quantity = Math.max(0, Math.min(99, item.quantity + difference));
        saveCart(next.filter(function (i) {
            return i.quantity > 0;
        }), 'Cart quantity updated.');
    }

    function removeFromCart(productId) {
        const items = cart.filter(function (product) {
            return product.productId !== productId;
        });
        saveCart(items, 'Product removed from cart.');
    }

    function displayCart() {
        const body = $('#cartTableBody').empty();
        let total = 0;
        if (!cart.length) {
            app.emptyRow(body, 8, 'Your cart is empty. Add an item above.');
        }
        cart.forEach(function (item) {
            const quantity = Number(item.quantity);
            const subtotal = Number(item.price) * quantity;
            total += subtotal;
            const row = $('<tr>');
            [item.productId, item.description, item.category, item.unitOfMeasure,
                app.money(item.price), quantity, app.money(subtotal)]
                .forEach(function (value) {
                return app.cell(row, value);
            });
            const actions = $('<td>').addClass('text-nowrap');
            $('<button type="button" class="btn btn-sm btn-outline-light me-1" aria-label="Decrease quantity">−</button>')
                .on('click', function () {
                return changeQuantity(item.productId, -1);
            }).appendTo(actions);
            $('<button type="button" class="btn btn-sm btn-outline-light me-1" aria-label="Increase quantity">+</button>')
                .on('click', function () {
                return changeQuantity(item.productId, 1);
            }).appendTo(actions);
            $('<button type="button" class="btn btn-sm btn-danger">Remove</button>')
                .on('click', function () {
                removeFromCart(item.productId);
            })
                .appendTo(actions);
            row.append(actions).appendTo(body);
        });
        $('#cartTotal').text(app.money(total));
        $('#sendCartBtn').prop('disabled', !cart.length);
    }
    $('#cartSearch').on('input', searchProducts);
    $('#cartSearchBtn').on('click', searchProducts);
    $('#sendCartBtn').on('click', function () {
        return saveCart(cart, 'Cart saved through AJAX.');
    });
    displayCart();
    try {
        cart = (await app.api('cart')).items;
        displayCart();
        products = await app.loadProducts();
        searchProducts();
    } catch (error) {
        app.error('#ajaxMessage', error);
    }
});
