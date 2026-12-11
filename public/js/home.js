// Load the homepage counters from the backend.
$(async function () {
    try {
        const members = await ClubPortal.api("members");
        const products = await ClubPortal.api("products");
        const cart = await ClubPortal.api("cart");

        let quantity = 0;
        cart.items.forEach(function (item) {
            quantity += item.quantity;
        });

        $("#memberCount").text(members.length);
        $("#productCount").text(products.length);
        $("#cartCount").text(quantity);
    } catch (error) {
        $(".stat-number").text("—");
    }
});
