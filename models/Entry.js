const mongoose = require('mongoose');

const entrySchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true },
    productName:  { type: String, required: true, trim: true },
    buyingPrice:  { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    quantity:     { type: Number, required: true, min: 1, default: 1 },
    profit:       { type: Number, required: true },
    date:         { type: String, required: true },          // stored as YYYY-MM-DD
    status:       { type: String, enum: ['Pending', 'Complete'], default: 'Pending' },
    deliveryCharge: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Entry', entrySchema);
