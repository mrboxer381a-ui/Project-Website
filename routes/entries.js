const express = require('express');
const router = express.Router();
const Entry = require('../models/Entry');

// ──────────────────────────────────────────────────────────────
// Helper: format a YYYY-MM-DD string into "dd MMM yyyy"
// ──────────────────────────────────────────────────────────────
function formatDate(dateString) {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ──────────────────────────────────────────────────────────────
// GET  /  → Dashboard
// ──────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        const entries = await Entry.find().sort({ date: -1 });

        // Stats
        const totalTransactions = entries.length;
        const totalProfit = entries.reduce((sum, e) => sum + e.profit, 0);
        const pendingBills = entries.filter(e => e.status === 'Pending').length;

        // Current month profit
        const now = new Date();
        const currentPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const monthlyProfit = entries
            .filter(e => e.date && e.date.startsWith(currentPrefix))
            .reduce((sum, e) => sum + e.profit, 0);

        // Recent 5
        const recentEntries = entries.slice(0, 5);

        res.render('dashboard', {
            page: 'dashboard',
            totalTransactions,
            totalProfit,
            pendingBills,
            monthlyProfit,
            recentEntries,
            formatDate
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// ──────────────────────────────────────────────────────────────
// GET  /add-entry  → Show add entry form
// ──────────────────────────────────────────────────────────────
router.get('/add-entry', (req, res) => {
    res.render('add-entry', { page: 'add-entry' });
});

// ──────────────────────────────────────────────────────────────
// POST /add-entry  → Create new entry(s)
// ──────────────────────────────────────────────────────────────
router.post('/add-entry', async (req, res) => {
    try {
        const { customerName, date, status, deliveryOption, deliveryCharge,
            productName, buyingPrice, sellingPrice, quantity } = req.body;

        // Normalise to arrays (single product → string, multiple → array)
        const names = Array.isArray(productName) ? productName : [productName];
        const buyings = Array.isArray(buyingPrice) ? buyingPrice : [buyingPrice];
        const sellings = Array.isArray(sellingPrice) ? sellingPrice : [sellingPrice];
        const qtys = Array.isArray(quantity) ? quantity : [quantity];

        const numProducts = names.length;
        const totalDelivery = deliveryOption === 'yes' ? (parseFloat(deliveryCharge) || 0) : 0;
        const deductionPerProduct = numProducts > 0 ? totalDelivery / numProducts : 0;

        const docs = [];
        for (let i = 0; i < numProducts; i++) {
            const bp = parseFloat(buyings[i]) || 0;
            const sp = parseFloat(sellings[i]) || 0;
            const qty = parseInt(qtys[i]) || 1;
            const rowProfit = (sp - bp) * qty - deductionPerProduct;

            docs.push({
                customerName: customerName.trim(),
                productName: names[i].trim(),
                buyingPrice: bp,
                sellingPrice: sp,
                quantity: qty,
                profit: parseFloat(rowProfit.toFixed(2)),
                date,
                status: status || 'Pending',
                deliveryCharge: deductionPerProduct
            });
        }

        await Entry.insertMany(docs);
        res.redirect('/');
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// ──────────────────────────────────────────────────────────────
// GET  /records  → All entries with optional filter params
// ──────────────────────────────────────────────────────────────
router.get('/records', async (req, res) => {
    try {
        const { status, month } = req.query;

        // Build query
        const query = {};
        if (status && status !== 'All') {
            query.status = status;
        }
        if (month) {
            query.date = { $regex: `^${month}` };
        }

        const entries = await Entry.find(query).sort({ date: -1 });

        // All entries for month filter options + monthly profit
        const allEntries = await Entry.find().sort({ date: -1 });

        // Unique month prefixes for filter dropdown
        const monthPrefixes = [...new Set(
            allEntries.filter(e => e.date && e.date.length >= 7).map(e => e.date.slice(0, 7))
        )].sort();

        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthOptions = monthPrefixes.map(prefix => {
            const [year, m] = prefix.split('-');
            const label = `${monthNames[parseInt(m, 10) - 1]} ${year}`;
            return { value: prefix, label };
        });

        // Monthly profit for selected or current month
        const now = new Date();
        const selectedMonth = month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const monthlyProfit = allEntries
            .filter(e => e.date && e.date.startsWith(selectedMonth))
            .reduce((sum, e) => sum + e.profit, 0);

        res.render('records', {
            page: 'records',
            entries,
            monthOptions,
            monthlyProfit,
            currentStatus: status || 'All',
            currentMonth: month || '',
            currentTime: now.toLocaleString(),
            formatDate
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// ──────────────────────────────────────────────────────────────
// POST /entries/:id/toggle-status  → Mark as Complete
// ──────────────────────────────────────────────────────────────
router.post('/entries/:id/toggle-status', async (req, res) => {
    try {
        await Entry.findByIdAndUpdate(req.params.id, { status: 'Complete' });
        res.redirect('/records');
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// ──────────────────────────────────────────────────────────────
// POST /entries/:id/delete  → Delete entry
// ──────────────────────────────────────────────────────────────
router.post('/entries/:id/delete', async (req, res) => {
    try {
        await Entry.findByIdAndDelete(req.params.id);
        res.redirect('/records');
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// ──────────────────────────────────────────────────────────────
// GET  /calculators  → Calculator page
// ──────────────────────────────────────────────────────────────
router.get('/calculators', (req, res) => {
    res.render('calculators', { page: 'calculators' });
});

module.exports = router;
