const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rto_office: { type: String, required: true },
    appointment_date: { type: Date, required: true },
    time_slot: { type: String, required: true },
    status: { type: String, enum: ['scheduled', 'completed', 'cancelled'], default: 'scheduled' }
});

module.exports = mongoose.model('Appointment', appointmentSchema);
