const db = require('../db')

const userSchema = db.Schema({
    username: { type: String, required: true, unique: true, trim: true },
    fullname: { type: String, trim: true },
    passHash: { type: String, required: true },
    role: {
        type: String,
        enum: ['student', 'teacher'],
        default: 'student',
        required: true
    },
    schedule: [{
        type: db.Schema.Types.ObjectId,
        ref: 'Course'
    }]
})

module.exports = db.model('User', userSchema)
