const express = require('express');
const { listProducts, getProduct, createOrder, listOrders, getOrder, updateOrder, deleteOrder, canEditOrder } = require('./models');
const { sendOrderConfirmation } = require('./email');
const { sendOrderNotification, getCurrentQR } = require('./whatsapp');
const { openDatabase } = require('./db');

const router = express.Router();

function formatPrice(cents) {
    return `LE ${(cents / 100).toFixed(2)}`;
}

router.get('/', async(req, res, next) => {
    try {
        const products = await listProducts();
        const cart = req.session.cart || {};
        const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);
        res.render('index', { products, cart, cartCount, formatPrice });
    } catch (e) {
        next(e);
    }
});

router.get('/product/:id', async(req, res, next) => {
    try {
        const product = await getProduct(req.params.id);
        if (!product) return res.status(404).send('Not found');
        res.render('product', { product, formatPrice });
    } catch (e) {
        next(e);
    }
});

router.post('/cart/add', (req, res) => {
    const { productId, quantity = 1 } = req.body;
    if (!req.session.cart) req.session.cart = {};
    req.session.cart[productId] = (req.session.cart[productId] || 0) + parseInt(quantity);
    res.redirect(req.get('Referer') || '/');
});

router.post('/cart/remove', (req, res) => {
    const { productId } = req.body;
    if (req.session.cart && req.session.cart[productId]) {
        delete req.session.cart[productId];
    }
    res.redirect('/cart');
});

router.get('/cart', async(req, res, next) => {
    try {
        const cart = req.session.cart || {};
        const ids = Object.keys(cart).map((s) => parseInt(s, 10));
        const products = await listProducts();
        const items = products.filter((p) => ids.includes(p.id)).map((p) => ({
            ...p,
            quantity: cart[p.id],
            line_cents: cart[p.id] * p.price_cents,
        }));
        const total_cents = items.reduce((acc, it) => acc + it.line_cents, 0);
        res.render('cart', { items, total_cents, formatPrice });
    } catch (e) {
        next(e);
    }
});

router.get('/checkout', async(req, res, next) => {
    try {
        const cart = req.session.cart || {};
        if (!Object.keys(cart).length) return res.redirect('/');
        const products = await listProducts();
        const items = products
            .filter((p) => cart[p.id])
            .map((p) => ({ product_id: p.id, quantity: cart[p.id], price_cents: p.price_cents }));
        const subtotal_cents = items.reduce((acc, it) => acc + it.price_cents * it.quantity, 0);
        const shipping_cents = subtotal_cents >= 50000 ? 0 : 1500; // Free shipping over 500 LE, otherwise 15 LE
        const tax_cents = Math.round(subtotal_cents * 0.07); // 7% tax
        const total_cents = subtotal_cents + shipping_cents + tax_cents;
        res.render('checkout', { subtotal_cents, shipping_cents, total_cents, formatPrice });
    } catch (e) {
        next(e);
    }
});

router.post('/checkout', async(req, res, next) => {
    try {
        const cart = req.session.cart || {};
        const products = await listProducts();
        const items = products
            .filter((p) => cart[p.id])
            .map((p) => ({ product_id: p.id, quantity: cart[p.id], price_cents: p.price_cents }));
        const subtotal_cents = items.reduce((acc, it) => acc + it.price_cents * it.quantity, 0);

        // Calculate shipping based on governorate
        let shipping_cents = 0;
        const governorate = (req.body.governorate || '').toLowerCase();
        if (subtotal_cents >= 50000) {
            shipping_cents = 0; // Free shipping over 500 LE
        } else {
            switch (governorate) {
                case 'cairo':
                case 'giza':
                case 'alexandria':
                    shipping_cents = 1500; // 15 LE for major cities
                    break;
                case 'sharkia':
                case 'dakahlia':
                case 'qalyubia':
                case 'monufia':
                case 'beheira':
                    shipping_cents = 2500; // 25 LE for nearby governorates
                    break;
                default:
                    shipping_cents = 3500; // 35 LE for other governorates
                    break;
            }
        }

        // Calculate 7% tax
        const tax_cents = Math.round(subtotal_cents * 0.07);
        const total_cents = subtotal_cents + shipping_cents + tax_cents;

        // Format phone number - add +20 if it starts with 0
        let phone = req.body.phone || '';
        if (phone.startsWith('0')) {
            phone = '+20' + phone.substring(1);
        } else if (phone && !phone.startsWith('+20')) {
            phone = '+20' + phone;
        }

        const order = {
            email: req.body.email,
            phone: phone,
            address: req.body.address || '',
            city: req.body.city || '',
            governorate: req.body.governorate || '',
            postal_code: req.body.postal_code || '',
            subtotal_cents,
            shipping_cents,
            total_cents,
        };
        const result = await createOrder(order, items);

        // Send order confirmation email
        try {
            await sendOrderConfirmation(result.id, order, items, products);
            console.log(`Order confirmation email sent for order #${result.id}`);
        } catch (emailError) {
            console.error('Failed to send order confirmation email:', emailError);
            // Don't fail the order if email fails
        }

        // Send WhatsApp notification
        try {
            await sendOrderNotification(result.id, order, items, products);
            console.log(`WhatsApp notification sent for order #${result.id}`);
        } catch (whatsappError) {
            console.error('Failed to send WhatsApp notification:', whatsappError);
            // Don't fail the order if WhatsApp fails
        }

        req.session.cart = {};
        res.redirect(`/order/${result.id}`);
    } catch (e) {
        next(e);
    }
});

router.get('/order/:id', async(req, res, next) => {
    try {
        const order = await getOrder(req.params.id);
        if (!order) {
            return res.status(404).send('Order not found');
        }

        res.render('order-success', {
            order,
            formatPrice: (cents) => (cents / 100).toFixed(2) + ' LE'
        });
    } catch (e) {
        next(e);
    }
});

// WhatsApp QR Code page
router.get('/whatsapp-qr', (req, res) => {
    const qrCode = getCurrentQR();
    if (!qrCode) {
        return res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>WhatsApp QR Code</title>
                <style>
                    body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
                    .error { color: red; font-size: 18px; }
                </style>
            </head>
            <body>
                <h1>WhatsApp QR Code</h1>
                <p class="error">QR Code not available yet. Please wait for WhatsApp to initialize...</p>
                <p><a href="/">← Back to Store</a></p>
            </body>
            </html>
        `);
    }

    res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>WhatsApp QR Code - Nada Store</title>
            <style>
                body { 
                    font-family: Arial, sans-serif; 
                    text-align: center; 
                    padding: 50px; 
                    background: #f5f5f5;
                }
                .container {
                    background: white;
                    padding: 30px;
                    border-radius: 10px;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                    max-width: 500px;
                    margin: 0 auto;
                }
                h1 { color: #25D366; margin-bottom: 20px; }
                .qr-container {
                    background: white;
                    padding: 20px;
                    border: 2px solid #25D366;
                    border-radius: 10px;
                    margin: 20px 0;
                }
                .instructions {
                    background: #e8f5e8;
                    padding: 15px;
                    border-radius: 5px;
                    margin: 20px 0;
                }
                .btn {
                    background: #25D366;
                    color: white;
                    padding: 10px 20px;
                    text-decoration: none;
                    border-radius: 5px;
                    display: inline-block;
                    margin: 10px;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>📱 WhatsApp Setup</h1>
                <div class="qr-container">
                    <div id="qrcode"></div>
                </div>
                <div class="instructions">
                    <h3>How to connect:</h3>
                    <p>1. Open WhatsApp on your phone</p>
                    <p>2. Go to Settings → Linked Devices → Link a Device</p>
                    <p>3. Scan the QR code above</p>
                    <p>4. Wait for "WhatsApp client is ready!" message</p>
                </div>
                <a href="/" class="btn">← Back to Store</a>
                <button onclick="location.reload()" class="btn">🔄 Refresh QR Code</button>
            </div>
            
            <script src="https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js"></script>
            <script>
                QRCode.toCanvas(document.getElementById('qrcode'), '${qrCode}', {
                    width: 300,
                    margin: 2,
                    color: {
                        dark: '#000000',
                        light: '#FFFFFF'
                    }
                }, function (error) {
                    if (error) console.error(error);
                });
            </script>
        </body>
        </html>
    `);
});

// Admin Orders Management
router.get('/admin/orders', async(req, res, next) => {
    try {
        const orders = await listOrders();
        res.render('admin-orders', {
            orders,
            formatPrice,
            canEditOrder: (orderDate) => canEditOrder(orderDate)
        });
    } catch (e) {
        next(e);
    }
});

router.get('/admin/orders/:id', async(req, res, next) => {
    try {
        const order = await getOrder(req.params.id);
        if (!order) {
            return res.status(404).send('Order not found');
        }
        res.render('admin-order-details', {
            order,
            formatPrice,
            canEdit: canEditOrder(order.created_at)
        });
    } catch (e) {
        next(e);
    }
});

router.post('/admin/orders/:id/update', async(req, res, next) => {
    try {
        const order = await getOrder(req.params.id);
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        if (!canEditOrder(order.created_at)) {
            return res.status(400).json({ error: 'Order cannot be edited after 24 hours' });
        }

        const updates = {};
        if (req.body.email) updates.email = req.body.email;
        if (req.body.phone) updates.phone = req.body.phone;
        if (req.body.address) updates.address = req.body.address;
        if (req.body.city) updates.city = req.body.city;
        if (req.body.governorate) updates.governorate = req.body.governorate;
        if (req.body.postal_code) updates.postal_code = req.body.postal_code;

        await updateOrder(req.params.id, updates);
        res.json({ success: true, message: 'Order updated successfully' });
    } catch (e) {
        next(e);
    }
});

router.post('/admin/orders/:id/delete', async(req, res, next) => {
    try {
        const order = await getOrder(req.params.id);
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        if (!canEditOrder(order.created_at)) {
            return res.status(400).json({ error: 'Order cannot be deleted after 24 hours' });
        }

        await deleteOrder(req.params.id);
        res.json({ success: true, message: 'Order deleted successfully' });
    } catch (e) {
        next(e);
    }
});

module.exports = router;

// Admin minimal CRUD
router.get('/admin/products', async(req, res, next) => {
    try {
        const products = await listProducts();
        res.render('admin_products', { products, formatPrice });
    } catch (e) { next(e); }
});

router.post('/admin/products', (req, res) => {
    const db = openDatabase();
    const { title, description, price_cents, image_url } = req.body;
    db.run(
        'INSERT INTO products (title, description, price_cents, image_url) VALUES (?, ?, ?, ?)', [title, description, parseInt(price_cents, 10), image_url],
        () => {
            db.close();
            res.redirect('/admin/products');
        }
    );
});

router.post('/admin/products/:id/delete', (req, res) => {
    const db = openDatabase();
    db.run('DELETE FROM products WHERE id = ?', [req.params.id], () => {
        db.close();
        res.redirect('/admin/products');
    });
});