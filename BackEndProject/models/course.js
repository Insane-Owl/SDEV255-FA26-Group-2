const db = require('../db')

const courseSchema = db.Schema({
    course_code: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    subject_area: { type: String, required: true },
    credits: { type: Number, required: true, min: 0 },
    teacher: {
        type: db.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
})

module.exports = db.model('Course', courseSchema)
