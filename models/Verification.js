const mongoose = require('mongoose');

const verificationSchema = new mongoose.Schema({
    doc_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    officer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Officer', required: true },
    status: { type: String, enum: ['approved', 'rejected'], required: true },
    remarks: { type: String },
    verified_date: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Verification', verificationSchema);
