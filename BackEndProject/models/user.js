const db = require('../db')

const userSchema = db.Schema({
    username: { type: String, required: true, unique: true },
    passHash: { type: String, required: true },
    role: {
        type: String,
        enum: ['student', 'teacher'],
        default: 'student',
        required: true
    }
})

module.exports = db.model('User', userSchema)