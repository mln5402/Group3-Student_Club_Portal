(async function () {
    const root = document.getElementById("approvalRoot");
    let requests = [];
    let message = "";
    let busy = false;
    let render;


    async function refresh() {
        try {
            requests = await ClubPortal.api("returns");
        } catch (error) {
            message = error.message;
        }
    }


    async function decide(id, status) {
        if (busy) {
            return;
        }
        busy = true;
        render();

        try {
            await ClubPortal.api("returns/" + id, "PATCH", { status: status });
            message = "Return " + status + ".";
            await refresh();
        } catch (error) {
            message = error.message;
        } finally {
            busy = false;
            render();
        }
    }

    if (!window.React || !window.ReactDOM || !ReactDOM.createRoot) {
        root.textContent = "Unable to load React. Install the project dependencies and restart the server.";
        return;
    }

    const h = React.createElement;
    const target = ReactDOM.createRoot(root);


    function ReturnCard(request) {
        let actions = null;

        if (request.status === "pending") {
            const approveButton = h("button", {
                className: "btn btn-success",
                disabled: busy,
                onClick: function () {
                    decide(request.returnId, "approved");
                }
            }, "Approve");

            const rejectButton = h("button", {
                className: "btn btn-danger",
                disabled: busy,
                onClick: function () {
                    decide(request.returnId, "rejected");
                }
            }, "Reject");

            actions = h("div", { className: "d-flex gap-2" }, approveButton, rejectButton);
        }

        return h("article", {
            key: request.returnId,
            className: "product-tile mb-3"
        },
            h("h3", null, request.description),
            h("p", null, request.reason + " • " + request.condition + " • " + ClubPortal.money(request.price)),
            h("p", null, request.details || "No extra details"),
            h("p", null, "Status: " + request.status),
            actions
        );
    }


    function Review() {
        let cards;
        if (requests.length === 0) {
            cards = h("p", null, "No return requests yet.");
        } else {
            cards = requests.map(function (request) {
                return ReturnCard(request);
            });
        }
        return h("div", null, h("p", { role: "status" }, message), cards);
    }

    render = function () {
        target.render(h(Review));
    };

    await refresh();
    render();
})();
