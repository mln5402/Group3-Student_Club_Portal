$(async function () {
    const app = ClubPortal;
    function fieldValue(id) {
        return $('#' + id).val().trim();
    }
    const button = $('#finalizationForm button[type=submit]');
    button.prop('disabled', true);
    try {
        const cart = await app.api('cart');
        $('#finalizationSummary').text(cart.items.length ? cart.items.map(function (i) {
            return i.description + ' × ' + i.quantity;
        }).join(' • ') + ' | Total: ' + app.money(cart.total) : 'Cart is empty. Add an item first.');
        button.prop('disabled', !cart.items.length);
    } catch (e) {
        app.error('#finalizationMessage', e);
    }
    $('#finalizationForm').on('submit', async function (e) {
        e.preventDefault();
        button.prop('disabled', true);
        try {
            const order = await app.api('shipping', 'POST', {
                fullName: fieldValue('fullName'),
                email: fieldValue('email'),
                fulfillmentMethod: fieldValue('fulfillmentMethod'),
                preferredLocation: fieldValue('preferredLocation'),
                deliverySpeed: fieldValue('deliverySpeed'),
                notes: fieldValue('notes'),
                confirmed: $('#confirmation').prop('checked')
            });
            localStorage.setItem('portalOrderId', order.orderId);
            app.message('#finalizationMessage', 'Order finalized and saved. Reference: ' + order.orderId, 'success');
            $('#goBilling').removeClass('d-none');
        } catch (e) {
            app.error('#finalizationMessage', e);
            button.prop('disabled', false);
        }
    });
});
