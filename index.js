require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const morgan = require('morgan');
const cors = require('cors');

const { migrate, seed } = require('./db');
const routes = require('./routes');
const { startWhatsApp } = require('./whatsapp');

const app = express();

// Database setup
migrate();
seed();

// App setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.use('/static', express.static(path.join(__dirname, '..', 'public')));
app.use(cors());
app.use(morgan('dev'));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(
    session({
        secret: 'nada-store-secret',
        resave: false,
        saveUninitialized: true,
    })
);

app.use('/', routes);

app.use((err, req, res, next) => {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).send('Internal Server Error');
});

// Start WhatsApp client
startWhatsApp().catch(console.error);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Server running on http://localhost:${PORT}`);
});