const { openDatabase } = require('./db');

function listProducts() {
    const db = openDatabase();
    return new Promise((resolve, reject) => {
        db.all('SELECT * FROM products ORDER BY created_at DESC', (err, rows) => {
            db.close();
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function getProduct(id) {
    const db = openDatabase();
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM products WHERE id = ?', [id], (err, row) => {
            db.close();
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function createOrder(order, items) {
    const db = openDatabase();
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            db.run('BEGIN');
            db.run(
                `INSERT INTO orders (email, phone, address, city, governorate, postal_code, subtotal_cents, shipping_cents, total_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                    order.email,
                    order.phone,
                    order.address,
                    order.city,
                    order.governorate,
                    order.postal_code,
                    order.subtotal_cents,
                    order.shipping_cents,
                    order.total_cents,
                ],
                function onOrderInserted(err) {
                    if (err) {
                        db.run('ROLLBACK');
                        db.close();
                        reject(err);
                        return;
                    }
                    const orderId = this.lastID;
                    const stmt = db.prepare(
                        'INSERT INTO order_items (order_id, product_id, quantity, price_cents) VALUES (?, ?, ?, ?)'
                    );
                    items.forEach((it) => stmt.run([orderId, it.product_id, it.quantity, it.price_cents]));
                    stmt.finalize((e) => {
                        if (e) {
                            db.run('ROLLBACK');
                            db.close();
                            reject(e);
                            return;
                        }
                        db.run('COMMIT');
                        db.close();
                        resolve({ id: orderId });
                    });
                }
            );
        });
    });
}

function listOrders() {
    const db = openDatabase();
    return new Promise((resolve, reject) => {
        db.all(`
            SELECT o.*, 
                   GROUP_CONCAT(p.title || ' x' || oi.quantity) as items_summary,
                   COUNT(oi.id) as item_count
            FROM orders o
            LEFT JOIN order_items oi ON o.id = oi.order_id
            LEFT JOIN products p ON oi.product_id = p.id
            GROUP BY o.id
            ORDER BY o.created_at DESC
        `, (err, rows) => {
            db.close();
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function getOrder(id) {
    const db = openDatabase();
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM orders WHERE id = ?', [id], (err, order) => {
            if (err) {
                db.close();
                reject(err);
                return;
            }
            if (!order) {
                db.close();
                resolve(null);
                return;
            }

            // Get order items with product details
            db.all(`
                SELECT oi.*, p.title, p.image_url, p.price_cents as product_price_cents
                FROM order_items oi
                JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id = ?
            `, [id], (err, items) => {
                db.close();
                if (err) reject(err);
                else resolve({...order, items });
            });
        });
    });
}

function updateOrder(id, updates) {
    const db = openDatabase();
    return new Promise((resolve, reject) => {
        const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
        const values = Object.values(updates);
        values.push(id);

        db.run(`UPDATE orders SET ${fields} WHERE id = ?`, values, function(err) {
            db.close();
            if (err) reject(err);
            else resolve({ id, changes: this.changes });
        });
    });
}

function deleteOrder(id) {
    const db = openDatabase();
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            db.run('BEGIN');
            db.run('DELETE FROM order_items WHERE order_id = ?', [id], (err) => {
                if (err) {
                    db.run('ROLLBACK');
                    db.close();
                    reject(err);
                    return;
                }
                db.run('DELETE FROM orders WHERE id = ?', [id], function(err) {
                    if (err) {
                        db.run('ROLLBACK');
                        db.close();
                        reject(err);
                        return;
                    }
                    db.run('COMMIT');
                    db.close();
                    resolve({ id, changes: this.changes });
                });
            });
        });
    });
}

function canEditOrder(orderDate) {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return new Date(orderDate) > oneDayAgo;
}

module.exports = {
    listProducts,
    getProduct,
    createOrder,
    listOrders,
    getOrder,
    updateOrder,
    deleteOrder,
    canEditOrder,
};