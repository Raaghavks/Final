const mongoose = require('mongoose');

const officerSchema = new mongoose.Schema({
    name: { type: String, required: true },
    designation: { type: String, required: true },
    rto_office: { type: String, required: true },
    login_id: { type: String, required: true, unique: true },
    password: { type: String, required: true }
});

module.exports = mongoose.model('Officer', officerSchema);
