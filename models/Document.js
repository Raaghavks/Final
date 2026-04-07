const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    document_type: { 
        type: String, 
        enum: ['Aadhaar', 'Address Proof', 'Age Proof', 'Passport Photo', 'Medical Certificate', 'Vehicle RC', 'Insurance Copy', 'Driving Licence Application'], 
        required: true 
    },
    file_path: { type: String, required: true },
    upload_date: { type: Date, default: Date.now },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    remarks: { type: String }
});

module.exports = mongoose.model('Document', documentSchema);
