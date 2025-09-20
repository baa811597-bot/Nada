const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = path.join(__dirname, '..', 'data.sqlite');

function openDatabase() {
    const db = new sqlite3.Database(DB_PATH);
    return db;
}

function migrate() {
    const db = openDatabase();
    db.serialize(() => {
        db.run(`CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      price_cents INTEGER NOT NULL,
      image_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
            if (err) console.error('Products table error:', err);
        });

        db.run(`CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      city TEXT,
      governorate TEXT,
      postal_code TEXT,
      subtotal_cents INTEGER NOT NULL,
      shipping_cents INTEGER NOT NULL,
      total_cents INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
            if (err) console.error('Orders table error:', err);
        });

        db.run(`CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price_cents INTEGER NOT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    )`, (err) => {
            if (err) console.error('Order items table error:', err);
        });
    });

    // Close database after a short delay to ensure tables are created
    setTimeout(() => {
        db.close();
    }, 1000);
}

function seed() {
    // Wait a bit for tables to be created
    setTimeout(() => {
        const db = openDatabase();
        db.serialize(() => {
            db.get('SELECT COUNT(*) as count FROM products', (err, row) => {
                if (err) {
                    console.error('Seed error:', err);
                    db.close();
                    return;
                }
                if (row && row.count === 0) {
                    console.log('Seeding products...');
                    const stmt = db.prepare(
                        'INSERT INTO products (title, description, price_cents, image_url) VALUES (?, ?, ?, ?)'
                    );
                    const items = [
                        // 100 LE Collection
                        ['Small Hand Bag', 'Handmade small crocheted bag with intricate patterns', 10000, '/static/images/100/IMG-20250915-WA0007.jpg'],
                        ['White Phone Strap', 'Elegant white crocheted phone strap with braided design', 10000, '/static/images/100/IMG-20250915-WA0008.jpg'],
                        ['Baby Blue Phone Strap', 'Soft blue crocheted phone strap with delicate details', 10000, '/static/images/100/IMG-20250915-WA0009.jpg'],
                        ['Pink Phone Strap', 'Charming pink crocheted phone strap with floral accents', 10000, '/static/images/100/IMG-20250915-WA0010.jpg'],
                        ['Purple Phone Strap', 'Beautiful purple crocheted phone strap with unique pattern', 10000, '/static/images/100/IMG-20250915-WA0011.jpg'],
                        ['Multi-Color Strap', 'Vibrant multi-colored crocheted phone strap', 10000, '/static/images/100/WhatsApp Image 2025-09-15 at 13.21.28_e87b682d.jpg'],

                        // 200 LE Collection
                        ['Yellow Crocheted Bag', 'Bright yellow crocheted bag with textured pattern', 20000, '/static/images/200/IMG-20250915-WA0022.jpg'],
                        ['Yellow Tall Handle Bag', 'Yellow crocheted bag with extended handle design', 20000, '/static/images/200/IMG-20250915-WA0023.jpg'],
                        ['Black Crocheted Bag', 'Classic black crocheted bag with modern style', 20000, '/static/images/200/IMG-20250915-WA0024.jpg'],
                        ['Colorful Mesh Bag', 'Vibrant mesh crocheted bag in multiple colors', 20000, '/static/images/200/IMG-20250915-WA0025.jpg'],
                        ['Blue Crocheted Bag', 'Elegant blue crocheted bag with intricate details', 20000, '/static/images/200/IMG-20250916-WA0001.jpg'],

                        // 250 LE Collection
                        ['Pink Premium Bag', 'Luxurious pink crocheted bag with premium finish', 25000, '/static/images/250/IMG-20250915-WA0012.jpg'],
                        ['Red Premium Bag', 'Stunning red crocheted bag with sophisticated design', 25000, '/static/images/250/IMG-20250915-WA0013.jpg'],
                        ['Red & Pink Basket', 'Beautiful red and pink crocheted basket bag', 25000, '/static/images/250/IMG-20250915-WA0014.jpg'],
                        ['White Crocheted Bag', 'Pure white crocheted bag with elegant simplicity', 25000, '/static/images/250/IMG-20250915-WA0015.jpg'],
                        ['Green Crocheted Bag', 'Fresh green crocheted bag with natural appeal', 25000, '/static/images/250/IMG-20250915-WA0016.jpg'],
                        ['Purple Crocheted Bag', 'Rich purple crocheted bag with royal elegance', 25000, '/static/images/250/IMG-20250915-WA0017.jpg'],
                        ['Orange Crocheted Bag', 'Vibrant orange crocheted bag with warm tones', 25000, '/static/images/250/IMG-20250915-WA0018.jpg'],
                        ['Teal Crocheted Bag', 'Modern teal crocheted bag with contemporary style', 25000, '/static/images/250/IMG-20250915-WA0019.jpg'],
                        ['Coral Crocheted Bag', 'Soft coral crocheted bag with gentle beauty', 25000, '/static/images/250/IMG-20250915-WA0020.jpg'],
                        ['Lavender Crocheted Bag', 'Delicate lavender crocheted bag with floral charm', 25000, '/static/images/250/IMG-20250915-WA0021.jpg']
                    ];
                    items.forEach((p) => stmt.run(p));
                    stmt.finalize((err) => {
                        if (err) console.error('Stmt finalize error:', err);
                        else console.log('Products seeded successfully!');
                        db.close();
                    });
                } else {
                    console.log('Products already exist, skipping seed');
                    db.close();
                }
            });
        });
    }, 1500);
}

module.exports = {
    openDatabase,
    migrate,
    seed,
};