const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');
const multer = require('multer');
const bcrypt = require('bcryptjs');

// Models
const User = require('./models/User');
const Officer = require('./models/Officer');
const Document = require('./models/Document');
const Verification = require('./models/Verification');
const Appointment = require('./models/Appointment');
const RtoStaff = require('./models/RtoStaff');

const app = express();

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname))); // Serve all static files from root for simplicity (e.g. assets)
// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: 'smart_parivahan_secret',
    resave: false,
    saveUninitialized: false
}));

// Set layout variables globally
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.officer = req.session.officer || null;
    res.locals.rto_staff = req.session.rto_staff || req.session.officer || null; // for navigation fallback
    res.locals.role = req.session.role || null;
    next();
});

// MongoDB Connection
const uri = "mongodb://raaghavct23_db_user:ksr2005@ac-gztdaj5-shard-00-00.owpcgfm.mongodb.net:27017,ac-gztdaj5-shard-00-01.owpcgfm.mongodb.net:27017,ac-gztdaj5-shard-00-02.owpcgfm.mongodb.net:27017/smart_parivahan?authSource=admin&replicaSet=atlas-774s5y-shard-0&tls=true&appName=Cluster0";
mongoose.connect(uri).then(async () => {
    console.log("Connected to MongoDB Atlas database.");
    
    // Seed initial Admin in Officer model
    const adminExists = await Officer.findOne({ login_id: 'admin@parivahan.gov.in' });
    if (!adminExists) {
        const hashedPwd = await bcrypt.hash('password', 10);
        await Officer.create({
            name: 'Admin',
            designation: 'System Administrator',
            rto_office: 'Headquarters',
            login_id: 'admin@parivahan.gov.in',
            password: hashedPwd
        });
        console.log("Seeded default Admin account in Officer model (admin@parivahan.gov.in / password)");
        
        // Remove from User model if it exists there
        await User.deleteOne({ email: 'admin@parivahan.gov.in' });
    }

    // Seed initial Officer - Erode South
    const officerSouthExists = await Officer.findOne({ login_id: 'officer1' });
    if (!officerSouthExists) {
        const hashedPwd = await bcrypt.hash('password', 10);
        await Officer.create({
            name: 'Erode South',
            designation: 'Senior Verification Officer',
            rto_office: 'Erode South',
            login_id: 'officer1',
            password: hashedPwd
        });
        console.log("Seeded Erode South Officer (officer1 / password)");
    } else {
        await Officer.updateOne({ login_id: 'officer1' }, { name: 'Erode South', rto_office: 'Erode South' });
    }

    // Seed initial Officer - Erode North
    const officerNorthExists = await Officer.findOne({ login_id: 'officer2' });
    if (!officerNorthExists) {
        const hashedPwd = await bcrypt.hash('password', 10);
        await Officer.create({
            name: 'Erode North',
            designation: 'Verification Officer',
            rto_office: 'Erode North',
            login_id: 'officer2',
            password: hashedPwd
        });
        console.log("Seeded Erode North Officer (officer2 / password)");
    }

    // Seed initial RTO Staff - RTO South
    const rtoSouthExists = await RtoStaff.findOne({ login_id: 'rto1' });
    if (!rtoSouthExists) {
        const hashedPwd = await bcrypt.hash('password', 10);
        await RtoStaff.create({
            name: 'RTO South',
            login_id: 'rto1',
            password: hashedPwd,
            rto_office: 'Erode South',
            designation: 'License Issuer'
        });
        console.log("Seeded RTO South Staff (rto1 / password)");
    } else {
        await RtoStaff.updateOne({ login_id: 'rto1' }, { name: 'RTO South', rto_office: 'Erode South' });
    }

    // Seed initial RTO Staff - RTO North
    const rtoNorthExists = await RtoStaff.findOne({ login_id: 'rto2' });
    if (!rtoNorthExists) {
        const hashedPwd = await bcrypt.hash('password', 10);
        await RtoStaff.create({
            name: 'RTO North',
            login_id: 'rto2',
            password: hashedPwd,
            rto_office: 'Erode North',
            designation: 'RTO'
        });
        console.log("Seeded RTO North Staff (rto2 / password)");
    }
}).catch(err => {
    console.error("MongoDB Connection Error: ", err);
});

// Setup Multer for document uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const name = Date.now() + '-' + Math.round(Math.random() * 1E9) + ext;
        cb(null, name);
    }
});
const upload = multer({ storage: storage });

// ======================= AUTH ROUTES =======================

app.get('/', (req, res) => {
    if(req.session.user) {
        return res.redirect(req.session.role === 'admin' ? '/admin_dashboard' : '/welcome');
    } else if(req.session.officer) {
        return res.redirect('/officer_dashboard');
    } else if(req.session.rto_staff) {
        return res.redirect('/rto_dashboard');
    }
    res.render('index', { error: null });
});

app.post('/login', async (req, res) => {
    const { login_id, password } = req.body;
    try {
        const user = await User.findOne({ $or: [{ email: login_id }, { mobile: login_id }] });
        if(user && await bcrypt.compare(password, user.password)) {
            req.session.user = { id: user._id, name: user.name, role: user.role };
            req.session.role = user.role;
            return res.redirect(user.role === 'admin' ? '/admin_dashboard' : '/welcome');
        }
        res.render('index', { error: 'Invalid Login ID or Password.' });
    } catch(err) {
        console.error("Login Error: ", err);
        res.render('index', { error: 'Server error during login.' });
    }
});

app.get('/register', (req, res) => {
    if(req.session.user || req.session.officer || req.session.rto_staff) return res.redirect('/');
    res.render('register', { error: null, success: null });
});

app.post('/register', async (req, res) => {
    const { name, email, mobile, aadhaar, password, zone } = req.body;
    
    if(aadhaar.length !== 12) return res.render('register', { error: 'Aadhaar must be exactly 12 digits.', success: null });
    if(mobile.length < 10) return res.render('register', { error: 'Enter a valid mobile number.', success: null });

    try {
        const existing = await User.findOne({ $or: [{email}, {mobile}, {aadhaar}] });
        if(existing) return res.render('register', { error: 'Email, Mobile, or Aadhaar already registered.', success: null });

        const hashedPwd = await bcrypt.hash(password, 10);
        await User.create({ name, email, mobile, aadhaar, password: hashedPwd, zone });
        res.render('register', { error: null, success: 'Registration successful! You can now <a href="/">Login</a>.' });
    } catch(err) {
        res.render('register', { error: 'Something went wrong.', success: null });
    }
});

app.get('/officer_login', (req, res) => {
    if(req.session.officer) return res.redirect('/officer_dashboard');
    if(req.session.rto_staff) return res.redirect('/rto_dashboard');
    if(req.session.user) return res.redirect('/');
    res.render('officer_login', { error: null });
});

app.post('/officer_login', async (req, res) => {
    const { login_id, password } = req.body;
    try {
        const officer = await Officer.findOne({ login_id });
        if(officer && await bcrypt.compare(password, officer.password)) {
            if (officer.login_id === 'admin@parivahan.gov.in') {
                req.session.user = { id: officer._id, name: officer.name, role: 'admin' };
                req.session.role = 'admin';
                return res.redirect('/admin_dashboard');
            }
            req.session.officer = { id: officer._id, name: officer.name, rto: officer.rto_office, designation: officer.designation };
            req.session.role = 'officer';
            return res.redirect('/officer_dashboard');
        }

        const rto_staff = await RtoStaff.findOne({ login_id });
        if(rto_staff && await bcrypt.compare(password, rto_staff.password)) {
            req.session.rto_staff = { id: rto_staff._id, name: rto_staff.name, rto: rto_staff.rto_office, designation: rto_staff.designation };
            req.session.role = 'rto_staff';
            return res.redirect('/rto_dashboard');
        }

        res.render('officer_login', { error: 'Invalid Login ID or Password.' });
    } catch(err) {
        res.render('officer_login', { error: 'Server error.' });
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// ======================= DASHBOARD ROUTES =======================

// Citizen Welcome Screen
app.get('/welcome', (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    res.render('citizen_welcome', { error: null });
});

// Citizen Dashboard (Summary)
app.get('/citizen_dashboard', async (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    try {
        const docCount = await Document.countDocuments({ user_id: req.session.user.id });
        const pendingCount = await Document.countDocuments({ user_id: req.session.user.id, status: 'pending' });
        const approvedCount = await Document.countDocuments({ user_id: req.session.user.id, status: 'approved' });
        const documents = await Document.find({ user_id: req.session.user.id }).sort({ upload_date: -1 });
        res.render('citizen_dashboard', { 
            error: null, 
            success: null, 
            stats: { docCount, pendingCount, approvedCount },
            documents
        });
    } catch(err) {
        res.render('citizen_dashboard', { 
            error: 'Failed to load dashboard.', 
            success: null, 
            stats: { docCount:0, pendingCount:0, approvedCount:0 },
            documents: []
        });
    }
});

// Apply Overview
app.get('/apply_overview', (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    res.render('apply_overview', { error: null });
});

// License Application Form
app.get('/license_application', (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    res.render('license_application', { error: null, success: null });
});

// Application Tracking
app.get('/tracking', async (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    try {
        const documents = await Document.find({ user_id: req.session.user.id }).sort({ upload_date: -1 });
        const appointment = await Appointment.findOne({ user_id: req.session.user.id }).sort({ upload_date: -1 });
        res.render('tracking', { error: null, documents, appointment });
    } catch(err) {
        res.render('tracking', { error: 'Failed to load tracking data.', documents: [], appointment: null });
    }
});

app.post('/citizen_dashboard/upload', upload.single('document_file'), async (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    const { document_type, extracted_text } = req.body;
    let documents = await Document.find({ user_id: req.session.user.id }).sort({ upload_date: -1 });

    if(!req.file) {
        return res.render('citizen_dashboard', { error: 'Please select a file to upload.', success: null, documents });
    }

    try {
        // Check duplicate pending/approved
        const existingDoc = await Document.findOne({ user_id: req.session.user.id, document_type, status: { $ne: 'rejected' } });
        if(existingDoc) {
            return res.render('citizen_dashboard', { error: 'You already have a pending or approved document of this type.', success: null, documents });
        }

        const remarks = extracted_text ? "Auto-Extracted Data: " + extracted_text.substring(0, 100) + "..." : "No OCR data.";
        const newDoc = await Document.create({
            user_id: req.session.user.id,
            document_type,
            file_path: 'uploads/' + req.file.filename,
            remarks
        });

        documents = await Document.find({ user_id: req.session.user.id }).sort({ upload_date: -1 });
        res.render('citizen_dashboard', { error: null, success: 'Document uploaded successfully.', documents });
    } catch(err) {
        res.render('citizen_dashboard', { error: 'Failed to upload document.', success: null, documents });
    }
});

// Citizen Appointments
app.get('/appointments', async (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    try {
        const approvedCount = await Document.countDocuments({ user_id: req.session.user.id, status: 'approved' });
        const has_approved = approvedCount > 0;
        const appointments = await Appointment.find({ user_id: req.session.user.id }).sort({ appointment_date: -1 });
        
        res.render('appointments', { error: null, success: null, has_approved, appointments });
    } catch(err) {
        res.redirect('/');
    }
});

app.post('/appointments/book', async (req, res) => {
    if(!req.session.user || req.session.role !== 'citizen') return res.redirect('/');
    const { rto_office, appointment_date, time_slot } = req.body;
    try {
        const approvedCount = await Document.countDocuments({ user_id: req.session.user.id, status: 'approved' });
        if(approvedCount === 0) {
            const appointments = await Appointment.find({ user_id: req.session.user.id }).sort({ appointment_date: -1 });
            return res.render('appointments', { error: 'You need an approved document first.', success: null, has_approved: false, appointments });
        }

        await Appointment.create({
            user_id: req.session.user.id,
            rto_office,
            appointment_date,
            time_slot
        });

        const appointments = await Appointment.find({ user_id: req.session.user.id }).sort({ appointment_date: -1 });
        res.render('appointments', { error: null, success: 'Appointment successfully scheduled! <br><small>Email simulated: "Confirmed visit on ' + appointment_date + '"</small>', has_approved: true, appointments });
    } catch(err) {
        res.redirect('/appointments');
    }
});

// Officer Dashboard
app.get('/officer_dashboard', async (req, res) => {
    if(!req.session.officer) return res.redirect('/officer_login');
    try {
        const usersInZone = await User.find({ zone: req.session.officer.rto }).select('_id');
        const userIds = usersInZone.map(u => u._id);
        const pending_docs = await Document.find({ 
            status: 'pending', 
            user_id: { $in: userIds } 
        }).populate('user_id', 'name aadhaar mobile zone').sort({ upload_date: 1 });
        res.render('officer_dashboard', { error: null, success: null, pending_docs });
    } catch(err) {
        res.redirect('/');
    }
});

app.post('/officer_dashboard/verify', async (req, res) => {
    if(!req.session.officer) return res.redirect('/officer_login');
    const { doc_id, status, remarks } = req.body;
    try {
        await Document.findByIdAndUpdate(doc_id, { status, remarks });
        await Verification.create({
            doc_id,
            officer_id: req.session.officer.id,
            status,
            remarks
        });
        const pending_docs = await Document.find({ status: 'pending' }).populate('user_id', 'name aadhaar mobile').sort({ upload_date: 1 });
        res.render('officer_dashboard', { error: null, success: 'Document successfully ' + status + '.', pending_docs });
    } catch(err) {
        res.redirect('/officer_dashboard');
    }
});

// RTO Staff Dashboard
app.get('/rto_dashboard', async (req, res) => {
    if(!req.session.rto_staff) return res.redirect('/rto_login');
    try {
        // Find appointments
        let scheduled = await Appointment.find({ status: 'scheduled', rto_office: req.session.rto_staff.rto })
            .populate('user_id', 'name email mobile aadhaar')
            .sort({ appointment_date: 1 });
            
        let completed = await Appointment.find({ status: 'completed', rto_office: req.session.rto_staff.rto })
            .populate('user_id', 'name email mobile aadhaar')
            .sort({ appointment_date: -1 });

        // Filter out orphaned records where user no longer exists
        scheduled = scheduled.filter(app => app.user_id);
        completed = completed.filter(app => app.user_id);
            
        res.render('rto_dashboard', { error: null, appointments: scheduled, history: completed });
    } catch(err) {
        res.render('rto_dashboard', { error: 'Failed to load records.', appointments: [], history: [] });
    }
});

app.post('/rto_dashboard/complete/:id', async (req, res) => {
    if(!req.session.rto_staff) return res.redirect('/rto_login');
    try {
        await Appointment.findByIdAndUpdate(req.params.id, { status: 'completed' });
        res.redirect('/rto_dashboard');
    } catch(err) {
        res.redirect('/rto_dashboard');
    }
});

// Admin Dashboard
app.get('/admin_dashboard', async (req, res) => {
    if(!req.session.user || req.session.role !== 'admin') return res.redirect('/');
    try {
        const total_pending = await Document.countDocuments({ status: 'pending' });
        const total_approved = await Document.countDocuments({ status: 'approved' });
        const total_rejected = await Document.countDocuments({ status: 'rejected' });
        const total_users = await User.countDocuments({ role: 'citizen' });

        const officers = await Officer.find({ login_id: { $ne: 'admin@parivahan.gov.in' } });
        const rto_staff = await RtoStaff.find({});
        const citizens = await User.find({ role: 'citizen' }).sort({ createdAt: -1 });

        const recent_logs = await Verification.find().sort({ verified_date: -1 }).limit(10)
            .populate('officer_id', 'name')
            .populate({
                path: 'doc_id',
                select: 'document_type user_id',
                populate: { path: 'user_id', select: 'name' }
            });

        res.render('admin_dashboard', { 
            error: null, 
            success: null, 
            stats: { total_users, total_pending, total_approved, total_rejected }, 
            recent_logs,
            officers,
            rto_staff,
            citizens
        });
    } catch(err) {
        console.error(err);
        res.redirect('/');
    }
});

// Admin User CRUD
app.post('/admin/users/update/:id', async (req, res) => {
    if(!req.session.user || req.session.role !== 'admin') return res.redirect('/');
    const { name, email, mobile, aadhaar, zone } = req.body;
    try {
        await User.findByIdAndUpdate(req.params.id, { name, email, mobile, aadhaar, zone });
        res.redirect('/admin_dashboard');
    } catch(err) {
        res.redirect('/admin_dashboard');
    }
});

app.post('/admin/users/delete/:id', async (req, res) => {
    if(!req.session.user || req.session.role !== 'admin') return res.redirect('/');
    try {
        await User.findByIdAndDelete(req.params.id);
        res.redirect('/admin_dashboard#users');
    } catch(err) {
        res.redirect('/admin_dashboard');
    }
});

app.post('/admin_dashboard/add_officer', async (req, res) => {
    if(!req.session.user || req.session.role !== 'admin') return res.redirect('/');
    const { name, staff_role, designation, rto_office, login_id, password } = req.body;
    try {
        const hashedPwd = await bcrypt.hash(password, 10);
        if (staff_role === 'rto_staff') {
            await RtoStaff.create({ name, designation, rto_office, login_id, password: hashedPwd });
        } else {
            await Officer.create({ name, designation, rto_office, login_id, password: hashedPwd });
        }
        res.redirect('/admin_dashboard'); // Quick reload
    } catch(err) {
        res.redirect('/admin_dashboard');
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Node Server is running on http://localhost:${PORT}`);
});
