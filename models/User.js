const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    mobile: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    aadhaar: { type: String, required: true, unique: true },
    zone: { type: String, enum: ['Erode South', 'Erode North'], default: 'Erode South' },
    role: { type: String, enum: ['citizen', 'admin'], default: 'citizen' },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);
