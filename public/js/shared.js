/* Shared browser-side storage and JSON helpers. Load this before each page script. */
window.ClubPortal = (function () {

    async function api(resource, method = 'GET', data) {
        const options = { method, headers: { 'Accept': 'application/json' } };
        if (data !== undefined) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(data);
        }
        const response = await fetch('/api/' + resource, options);
        let result;
        try {
            result = await response.json();
        } catch {
            throw new Error('Start the Node server and open localhost:8000.');
        }
        if (!response.ok) {
            throw new Error(result.message || 'Request failed.');
        }
        return result;
    }
    const loadProducts = function () {
        return api('products');
    };
    const error = function (selector, e) {
        return message(selector, e.message || 'Unable to reach the server.', 'danger');
    };

    async function ajax(resource, data) {
        try {
            return await $.ajax({
                url: '/api/' + resource,
                method: 'POST',
                contentType: 'application/json',
                dataType: 'json',
                data: JSON.stringify(data)
            });
        } catch (e) {
            throw new Error(e.responseJSON?.message || 'Unable to reach the server.');
        }
    }

    function money(amount) {
        return '$' + Number(amount).toFixed(2);
    }

    function message(selector, text, kind = 'info') {
        $(selector).attr('class', 'alert alert-' + kind + ' mt-3').text(text);
    }

    function cell(row, value) {
        $('<td>').text(value === undefined || value === null ? '' : String(value)).appendTo(row);
    }

    function emptyRow(body, columns, text) {
        $('<tr>').append($('<td>').attr('colspan', columns).addClass('text-soft py-4').text(text)).appendTo(body);
    }

    function downloadJSON(filename, items) {
        const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () {
            return URL.revokeObjectURL(url);
        }, 1000);
    }
    return {
        api,
        ajax,
        error,
        loadProducts,
        money,
        message,
        cell,
        emptyRow,
        downloadJSON
    };
})();
$(async function () {
    const status = $('<div class="storage-status" role="status">').text('Connecting to server…').insertAfter('nav');
    try {
        const h = await ClubPortal.api('health');
        status.text('MongoDB connected • ' + h.database);
    } catch (e) {
        status.text('Server unavailable — start Node.js on port 8000.').addClass('unavailable');
    }
});
