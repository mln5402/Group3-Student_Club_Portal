$(async function () {
    const app = ClubPortal;
    function fieldValue(id) {
        return $('#' + id).val().trim();
    }
    const button = $('#billingForm button[type=submit]');
    button.prop('disabled', true);
    const orderId = localStorage.getItem('portalOrderId');
    try {
        if (!orderId) {
            throw new Error('Finalize an order before opening billing.');
        }
        const order = await app.api('shipping/' + orderId);
        $('#billingName').val(order.customer.fullName);
        const summary = $('#billingOrderSummary').empty();
        order.items.forEach(function (i) {
            return $('<p>').text(i.description + ' × ' + i.quantity + ' — ' + app.money(i.price * i.quantity)).appendTo(summary);
        });
        $('<p>').text('Fulfillment: ' + order.fulfillmentMethod + ' • ' + order.preferredLocation + ' • ' + order.deliverySpeed).appendTo(summary);
        $('<strong>').text('Total: ' + app.money(order.total)).appendTo(summary);
        button.prop('disabled', false);
    } catch (e) {
        app.error('#billingMessage', e);
    }
    $('#billingForm').on('submit', async function (e) {
        e.preventDefault();
        button.prop('disabled', true);
        try {
            if (fieldValue('cardNumber') !== '4242424242424242' || fieldValue('expirationDate') !== '12/30' || fieldValue('securityCode') !== '123') {
                throw new Error('Use the fictional demo payment values only.');
            }
            const saved = await app.api('billing', 'POST', {
                orderId,
                fullName: fieldValue('billingName'),
                street: fieldValue('billingAddress'),
                city: fieldValue('billingCity'),
                state: fieldValue('billingState'),
                zip: fieldValue('billingZip')
            });
            app.message('#billingMessage', 'Billing draft saved. No payment charged. Reference: ' + saved.billingId, 'success');
        } catch (e) {
            app.error('#billingMessage', e);
            button.prop('disabled', false);
        } finally {
            $('#cardNumber,#expirationDate,#securityCode').val('');
        }
    });
});
