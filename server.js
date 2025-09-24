// Minimal MERN Notes App - Server
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Static client
app.use(express.static(path.join(__dirname, 'public')));

// Mongo connection
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mern_notes_app';
mongoose
    .connect(mongoUri, { dbName: undefined })
    .then(() => console.log('MongoDB connected'))
    .catch((err) => {
        console.error('MongoDB connection error:', err.message);
        process.exit(1);
    });

// Model
const Note = require('./src/models/Note');
const User = require('./src/models/User');

// Auth helpers
const jwtSecret = process.env.JWT_SECRET || 'dev_secret_change_me';
function createToken(user) {
    return jwt.sign({ userId: user._id, email: user.email }, jwtSecret, { expiresIn: '7d' });
}

function authMiddleware(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Missing token' });
    try {
        const payload = jwt.verify(token, jwtSecret);
        req.user = { id: payload.userId, email: payload.email };
        next();
    } catch (_e) {
        return res.status(401).json({ message: 'Invalid token' });
    }
}

// Auth routes
const auth = express.Router();
auth.post('/register', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
        if (!/^[^@\s]+@gmail\.com$/i.test(email)) {
            return res.status(400).json({ message: 'Email must end with @gmail.com' });
        }
        const existing = await User.findOne({ email });
        if (existing) return res.status(409).json({ message: 'Email already in use' });
        const passwordHash = await bcrypt.hash(password, 10);
        const user = await User.create({ email, passwordHash });
        const token = createToken(user);
        res.status(201).json({ token, user: { id: user._id, email: user.email } });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Server error' });
    }
});

auth.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!/^[^@\s]+@gmail\.com$/i.test(email)) {
            return res.status(401).json({ message: 'Only @gmail.com accounts allowed' });
        }
        const user = await User.findOne({ email });
        if (!user) return res.status(401).json({ message: 'Invalid credentials' });
        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
        const token = createToken(user);
        res.json({ token, user: { id: user._id, email: user.email } });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Server error' });
    }
});

app.use('/api/auth', auth);

// Routes (CRUD)
const router = express.Router();
router.use(authMiddleware);

// Create
router.post('/', async (req, res) => {
    try {
        const { title, content } = req.body;
        if (!title && !content) {
            return res.status(400).json({ message: 'Title or content is required' });
        }
        const note = await Note.create({ title: title || '', content: content || '', userId: req.user.id });
        res.status(201).json(note);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Read all
router.get('/', async (req, res) => {
    try {
        const notes = await Note.find({ userId: req.user.id }).sort({ updatedAt: -1 });
        res.json(notes);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Read one
router.get('/:id', async (req, res) => {
    try {
        const note = await Note.findOne({ _id: req.params.id, userId: req.user.id });
        if (!note) return res.status(404).json({ message: 'Not found' });
        res.json(note);
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'Invalid id' });
    }
});

// Update
router.put('/:id', async (req, res) => {
    try {
        const { title, content } = req.body;
        const note = await Note.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.id },
            { title, content },
            { new: true, runValidators: true }
        );
        if (!note) return res.status(404).json({ message: 'Not found' });
        res.json(note);
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'Invalid data or id' });
    }
});

// Delete
router.delete('/:id', async (req, res) => {
    try {
        const note = await Note.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!note) return res.status(404).json({ message: 'Not found' });
        res.json({ message: 'Deleted' });
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'Invalid id' });
    }
});

app.use('/api/notes', router);

// Fallback to client
app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on http://localhost:${port}`));


