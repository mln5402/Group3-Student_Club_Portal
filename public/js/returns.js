$(async function () {
    const app = ClubPortal;
    let selected = null;
    function fieldValue(id) {
        return $('#' + id).val().trim();
    }
    let products = [];

    function search() {
        const q = fieldValue('returnSearch').toLowerCase();
        const results = $('#returnSearchResults').empty();
        const matches = products.filter(function (p) {
            return [p.productId, p.description, p.category].some(function (t) {
                return t.toLowerCase().includes(q);
            });
        });
        if (!matches.length) {
            results.text('No matching products.');
        }
        matches.forEach(function (p) {
            const row = $('<div class="d-flex align-items-center flex-wrap gap-2 mb-2">').appendTo(results);
            $('<span>').text(p.productId + ' — ' + p.description + ' — ' + app.money(p.price)).appendTo(row);
            $('<button type="button" class="btn btn-sm btn-outline-light">Select</button>').on('click', function () {
                selected = p;
                $('#selectedProduct').text(p.productId + ' • ' + p.description);
                $('#returnProductName').val(p.description);
                $('#returnProductPrice').val(app.money(p.price));
            }).appendTo(row);
        });
    }
    $('#returnSearchBtn').on('click', search);
    $('#returnSearch').on('input', search);
    $('#returnForm').on('submit', async function (e) {
        e.preventDefault();
        if (!selected) {
            return app.message('#returnMessage', 'Select a product first.', 'danger');
        }
        const button = $(this).find('button[type=submit]');
        button.prop('disabled', true);
        try {
            const r = await app.api('returns', 'POST', {
                productId: selected.productId,
                reason: fieldValue('returnReason'),
                condition: fieldValue('productCondition'),
                details: fieldValue('returnDetails')
            });
            app.message('#returnMessage', 'Return request submitted. Status: ' + r.status + '.', 'success');
            this.reset();
            selected = null;
            $('#selectedProduct').text('No product selected.');
        } catch (e) {
            app.error('#returnMessage', e);
        } finally {
            button.prop('disabled', false);
        }
    });
    try {
        products = await app.loadProducts();
        search();
    } catch (e) {
        app.error('#returnMessage', e);
    }
});
