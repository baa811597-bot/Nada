const nodemailer = require('nodemailer');

// Create a transporter using Gmail SMTP
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'marwanshehata328@gmail.com', // Your email
        pass: 'Zaqmlp123!' // You'll need to generate an App Password
    }
});

function formatPrice(cents) {
    return (cents / 100).toFixed(2) + ' LE';
}

async function sendOrderConfirmation(orderId, order, items, products) {
    try {
        // Create order details HTML
        let orderItemsHtml = '';
        items.forEach(item => {
            const product = products.find(p => p.id === item.product_id);
            if (product) {
                orderItemsHtml += `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #eee;">${product.title}</td>
            <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
            <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">${formatPrice(item.price_cents)}</td>
            <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">${formatPrice(item.price_cents * item.quantity)}</td>
          </tr>
        `;
            }
        });

        const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Order Confirmation - Nada Crochet</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .order-info { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th { background: #f4f4f4; padding: 10px; text-align: left; font-weight: bold; }
          .total { font-size: 18px; font-weight: bold; color: #667eea; }
          .footer { text-align: center; margin-top: 30px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
        <div class="header">
            <h1>🛍️ New Order Received</h1>
            <p>Order #${orderId} from ${order.email}</p>
        </div>
          
          <div class="content">
            <div class="order-info">
              <h2>Order #${orderId}</h2>
              <p><strong>Order Date:</strong> ${new Date().toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}</p>
              
              <h3>Shipping Information:</h3>
              <p><strong>Email:</strong> ${order.email}</p>
              <p><strong>Phone:</strong> ${order.phone}</p>
              <p><strong>Address:</strong> ${order.address}</p>
              <p><strong>City:</strong> ${order.city}</p>
              <p><strong>Governorate:</strong> ${order.governorate}</p>
              <p><strong>Postal Code:</strong> ${order.postal_code}</p>
            </div>

            <h3>Order Items:</h3>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Quantity</th>
                  <th>Unit Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${orderItemsHtml}
              </tbody>
            </table>

            <div class="order-info">
              <h3>Order Summary:</h3>
              <p><strong>Subtotal:</strong> ${formatPrice(order.subtotal_cents)}</p>
              <p><strong>Shipping:</strong> ${order.shipping_cents === 0 ? 'Free' : formatPrice(order.shipping_cents)}</p>
              <p class="total"><strong>Total:</strong> ${formatPrice(order.total_cents)}</p>
            </div>

            <div class="footer">
              <p>Please contact the customer to confirm payment and arrange delivery.</p>
              <p>Customer Email: ${order.email} | Phone: ${order.phone}</p>
              <p><strong>Nada Crochet Store - Order Management</strong></p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

        const mailOptions = {
            from: 'marwanshehata328@gmail.com',
            to: 'marwanshehata328@gmail.com', // Send only to your email
            subject: `New Order #${orderId} - Customer: ${order.email}`,
            html: htmlContent
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Order confirmation email sent:', info.messageId);
        return info;
    } catch (error) {
        console.error('Error sending email:', error);
        throw error;
    }
}

module.exports = { sendOrderConfirmation };
module.exports = { sendOrderConfirmation };
module.exports = { sendOrderConfirmation };
module.exports = { sendOrderConfirmation };