const express = require('express');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'bookings.json');

// Default initial fleet fallback if cars array is empty
const defaultFleet = [
    { id: 1, name: 'Skoda Rapid', category: 'Sedan', price: 1500, img: './images/rapid.jpg', specs: '1.5L Petrol • 4 Door Sedan' },
    { id: 2, name: 'Maruti Suzuki Swift', category: 'Hatchback', price: 1000, img: './images/swift.avif', specs: '1.2L Petrol • 4 Door Hatchback' },
    { id: 3, name: 'Hyundai Creta', category: 'SUV', price: 1500, img: './images/creta.cms', specs: '1.5L Petrol • 4x2 SUV' },
    { id: 4, name: 'Honda Amaze', category: 'Compact Sedan', price: 1500, img: './images/amaze.jpg', specs: '1.2L Petrol • 4 Door Sedan' },
    { id: 5, name: 'Hyundai Verna', category: 'Sedan', price: 2000, img: './images/verna.jpg', specs: '1.5L Petrol • 4 Door Sedan' },
    { id: 6, name: 'Mahindra Scorpio', category: 'SUV', price: 2000, img: './images/scorpio.avif', specs: '2.2L mHawk Turbo • 4x4 SUV' },
    { id: 7, name: 'Mahindra Thar Roxx', category: 'SUV', price: 1500, img: './images/tharrox.avif', specs: '2.2L mHawk Turbo • 4x4 SUV' },
    { id: 8, name: 'Mahindra XUV500', category: 'SUV', price: 2000, img: './images/xuv500.jpg', specs: '2.2L mHawk Turbo • 4x4 SUV' },
    { id: 9, name: 'Toyota Fortuner', category: 'SUV', price: 3000, img: './images/fortuner.avif', specs: '2.0L Diesel • 4x4 SUV' },
    { id: 10, name: 'Toyota Innova Crysta', category: 'MPV', price: 2500, img: './images/innova.avif', specs: '2.0L Diesel • 4x2 MPV' },
    { id: 11, name: 'MG Astor', category: 'SUV', price: 1500, img: './images/astor.avif', specs: '1.5L Petrol • 4x2 SUV' },
    { id: 12, name: 'MG Hector', category: 'SUV', price: 2000, img: './images/hector.jpg', specs: '2.0L Diesel • 4x2 SUV' }
];

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res, next) => {
    res.setHeader('Bypass-Tunnel-Reminder', 'true');
    res.setHeader('ngrok-skip-browser-warning', 'true');
    next();
});

// Helper function to read data safely
function readData() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            const initial = { cars: defaultFleet, bookings: [], canceledBookings: [] };
            fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
            return initial;
        }
        const fileContent = fs.readFileSync(DATA_FILE, 'utf8');
        let parsed = JSON.parse(fileContent);

        if (Array.isArray(parsed)) {
            parsed = { cars: defaultFleet, bookings: parsed, canceledBookings: [] };
        }
        if (!Array.isArray(parsed.cars) || parsed.cars.length === 0) {
            parsed.cars = defaultFleet;
        }
        if (!Array.isArray(parsed.bookings)) parsed.bookings = [];
        if (!Array.isArray(parsed.canceledBookings)) parsed.canceledBookings = [];

        return parsed;
    } catch (err) {
        console.error('Error reading JSON:', err);
        return { cars: defaultFleet, bookings: [], canceledBookings: [] };
    }
}

// Helper function to write data safely
function writeData(data) {
    try {
        const formattedData = {
            cars: Array.isArray(data.cars) ? data.cars : defaultFleet,
            bookings: Array.isArray(data.bookings) ? data.bookings : [],
            canceledBookings: Array.isArray(data.canceledBookings) ? data.canceledBookings : []
        };
        fs.writeFileSync(DATA_FILE, JSON.stringify(formattedData, null, 2), 'utf8');
        return true;
    } catch (err) {
        console.error('Error writing JSON:', err);
        return false;
    }
}

// Helper function to verify owner authorization header
function isOwnerAuthorized(req) {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
    const ownerId = process.env.OWNER_ID;
    const ownerPassword = process.env.OWNER_PASSWORD;
    if (!ownerId || !ownerPassword) return false;
    return authHeader.slice('Bearer '.length) === `${ownerId}:${ownerPassword}`;
}

// GET: Fetch entire car fleet list
app.get('/api/cars', (req, res) => {
    const data = readData();
    res.json({ success: true, cars: data.cars });
});

// POST: Add a new car to the fleet
app.post('/api/cars', (req, res) => {
    if (!isOwnerAuthorized(req)) {
        return res.status(403).json({ success: false, message: 'Unauthorized access.' });
    }

    const { name, category, price, img, specs } = req.body;

    if (!name || !category || !price || !img || !specs) {
        return res.status(400).json({ success: false, message: 'All car fields are required.' });
    }

    const data = readData();
    const newCar = {
        id: Date.now(),
        name,
        category,
        price: Number(price),
        img,
        specs
    };

    data.cars.push(newCar);
    const saved = writeData(data);

    if (!saved) {
        return res.status(500).json({ success: false, message: 'Failed to save new car.' });
    }

    res.status(201).json({ success: true, message: 'Car added successfully.', car: newCar });
});

// DELETE: Remove a car from the fleet by ID
app.delete('/api/cars/:id', (req, res) => {
    if (!isOwnerAuthorized(req)) {
        return res.status(403).json({ success: false, message: 'Unauthorized access.' });
    }

    const carId = Number(req.params.id);
    const data = readData();

    const carIndex = data.cars.findIndex(c => c.id === carId);
    if (carIndex === -1) {
        return res.status(404).json({ success: false, message: 'Car not found in fleet.' });
    }

    data.cars.splice(carIndex, 1);
    writeData(data);

    res.json({ success: true, message: 'Car removed from fleet successfully.' });
});

// GET: Public availability of active bookings
app.get('/api/booked-cars', (req, res) => {
    const data = readData();
    const sanitizedBookings = data.bookings.map(b => ({
        carModel: b.carModel,
        startDate: b.startDate,
        endDate: b.endDate
    }));
    res.json({ success: true, bookings: sanitizedBookings });
});

// POST: Create a new car reservation
app.post('/api/book-car', (req, res) => {
    const { customerName, customerPhone, licenseNumber, licenseImage, carModel, startDate, endDate, totalPrice } = req.body;

    if (!customerName || !customerPhone || !licenseNumber || !carModel || !startDate || !endDate) {
        return res.status(400).json({ success: false, message: 'Missing required booking details.' });
    }

    const data = readData();

    const reqStart = new Date(startDate);
    const reqEnd = new Date(endDate);

    const isConflict = data.bookings.some(b => {
        if (b.carModel !== carModel) return false;
        const bStart = new Date(b.startDate);
        const bEnd = new Date(b.endDate);
        return reqStart <= bEnd && bStart <= reqEnd;
    });

    if (isConflict) {
        return res.status(400).json({ success: false, message: 'This vehicle is already reserved for the selected dates.' });
    }

    const bookingId = 'BK-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const newBooking = {
        id: bookingId,
        customerName,
        customerPhone,
        licenseNumber,
        licenseImage: licenseImage || null,
        carModel,
        startDate,
        endDate,
        totalPrice: totalPrice || '₹0',
        createdAt: new Date().toISOString()
    };

    data.bookings.push(newBooking);
    const saved = writeData(data);

    if (!saved) {
        return res.status(500).json({ success: false, message: 'Failed to write booking to database.' });
    }

    res.json({ success: true, booking: newBooking });
});

// DELETE: Cancel booking anytime via Booking ID
app.delete('/api/cancel-booking/:id', (req, res) => {
    const bookingId = req.params.id.trim().toUpperCase();
    const data = readData();

    const index = data.bookings.findIndex(b => b.id.toUpperCase() === bookingId);

    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Booking ID not found.' });
    }

    const [canceledBooking] = data.bookings.splice(index, 1);
    canceledBooking.canceledAt = new Date().toISOString();

    data.canceledBookings.push(canceledBooking);
    writeData(data);

    res.json({ success: true, message: 'Booking canceled successfully.' });
});

// POST: Owner Login Authentication
app.post('/api/owner/login', (req, res) => {
    const { ownerId, password } = req.body;

    if (!process.env.OWNER_ID || !process.env.OWNER_PASSWORD) {
        return res.status(503).json({ success: false, message: 'Owner login is not configured.' });
    }

    if (ownerId === process.env.OWNER_ID && password === process.env.OWNER_PASSWORD) {
        res.json({ success: true, message: 'Owner authenticated successfully.' });
    } else {
        res.status(401).json({ success: false, message: 'Invalid Owner ID or Password.' });
    }
});

// GET: Secure Owner Access to all bookings, cars, and logs
app.get('/api/owner/booked-cars', (req, res) => {
    if (!isOwnerAuthorized(req)) {
        return res.status(403).json({ success: false, message: 'Unauthorized access.' });
    }

    const data = readData();
    res.json({
        success: true,
        cars: data.cars || [],
        bookings: data.bookings || [],
        canceledBookings: data.canceledBookings || []
    });
});

// Serve index.html for root requests
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`=================================`);
    console.log(`DRIVEX Server running on port ${PORT}`);
    console.log(`Local Access: http://localhost:${PORT}`);
    console.log(`=================================`);
});