const db = require('../db')

const courseSchema = db.Schema({
    course_code: { type: String, required: true },
    title: { type: String, required: true },
    description: String,
    subject_area: String,
    credits: Number
})

module.exports = db.model('Course', courseSchema)