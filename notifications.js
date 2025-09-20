const fs = require('fs');
const path = require('path');

// Simple notification system that saves orders to files
function saveOrderNotification(orderId, order, items, products) {
    try {
        const timestamp = new Date().toISOString();
        const orderData = {
            orderId,
            timestamp,
            customer: {
                email: order.email,
                phone: order.phone,
                address: `${order.address}, ${order.city}, ${order.governorate}, ${order.postal_code}`
            },
            items: items.map(item => {
                const product = products.find(p => p.id === item.product_id);
                return {
                    name: product ? product.title : 'Unknown Product',
                    quantity: item.quantity,
                    price: (item.price_cents / 100).toFixed(2) + ' LE',
                    total: ((item.price_cents * item.quantity) / 100).toFixed(2) + ' LE'
                };
            }),
            summary: {
                subtotal: (order.subtotal_cents / 100).toFixed(2) + ' LE',
                shipping: order.shipping_cents === 0 ? 'Free' : (order.shipping_cents / 100).toFixed(2) + ' LE',
                total: (order.total_cents / 100).toFixed(2) + ' LE'
            }
        };

        // Create orders directory if it doesn't exist
        const ordersDir = path.join(__dirname, '..', 'orders');
        if (!fs.existsSync(ordersDir)) {
            fs.mkdirSync(ordersDir, { recursive: true });
        }

        // Save order to file
        const filename = `order_${orderId}_${timestamp.replace(/[:.]/g, '-')}.json`;
        const filepath = path.join(ordersDir, filename);
        fs.writeFileSync(filepath, JSON.stringify(orderData, null, 2));

        // Also append to a simple text log
        const logFile = path.join(ordersDir, 'orders_log.txt');
        const logEntry = `
========================================
NEW ORDER #${orderId} - ${timestamp}
========================================
Customer: ${order.email} | ${order.phone}
Address: ${order.address}, ${order.city}, ${order.governorate}
Items: ${items.map(item => {
            const product = products.find(p => p.id === item.product_id);
            return `${product ? product.title : 'Unknown'} x${item.quantity}`;
        }).join(', ')}
Total: ${(order.total_cents / 100).toFixed(2)} LE
========================================
`;
        fs.appendFileSync(logFile, logEntry);

        console.log(`✅ Order #${orderId} saved to file: ${filename}`);
        console.log(`📁 Check the 'orders' folder for order details`);
        
        return true;
    } catch (error) {
        console.error('Error saving order notification:', error);
        return false;
    }
}

// Get all orders
function getAllOrders() {
    try {
        const ordersDir = path.join(__dirname, '..', 'orders');
        if (!fs.existsSync(ordersDir)) {
            return [];
        }

        const files = fs.readdirSync(ordersDir).filter(file => file.startsWith('order_') && file.endsWith('.json'));
        const orders = files.map(file => {
            const filepath = path.join(ordersDir, file);
            const data = fs.readFileSync(filepath, 'utf8');
            return JSON.parse(data);
        });

        return orders.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    } catch (error) {
        console.error('Error reading orders:', error);
        return [];
    }
}

module.exports = {
    saveOrderNotification,
    getAllOrders
};