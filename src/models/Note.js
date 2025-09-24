const mongoose = require('mongoose');

const NoteSchema = new mongoose.Schema(
    {
        title: { type: String, trim: true, default: '' },
        content: { type: String, trim: true, default: '' },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true, required: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Note', NoteSchema);


