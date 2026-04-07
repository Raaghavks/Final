const mongoose = require('mongoose');

const rtoStaffSchema = new mongoose.Schema({
    name: { type: String, required: true },
    rto_office: { type: String, required: true },
    login_id: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    designation: { type: String, default: 'RTO License Issuer' }
});

module.exports = mongoose.model('RtoStaff', rtoStaffSchema);
