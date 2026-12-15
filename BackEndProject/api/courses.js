const Course = require('../models/course')
const User = require('../models/user')
const router = require('express').Router()
const { requireAuth, requireRole } = require('../middleware/auth')

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// get all courses (optional ?search= query filters by course name or number)
router.get('/', async(req, res) => {
    try {
        const query = {}
        const searchTerm = (req.query.search || req.query.q || '').trim()

        if (searchTerm) {
            const regex = new RegExp(escapeRegex(searchTerm), 'i')
            query.$or = [
                { title: regex },
                { course_code: regex }
            ]
        }

        if (req.query.subject_area) {
            query.subject_area = new RegExp(`^${escapeRegex(req.query.subject_area.trim())}$`, 'i')
        }

        const courses = await Course.find(query).populate('teacher', 'username fullname')
        res.json(courses)
    } catch (error) {
        res.status(400).send(error.message)
    }
})

// get course by id
router.get('/:id', async(req, res) => {
    try {
        const course = await Course.findById(req.params.id).populate('teacher', 'username fullname')
        if (!course) {
            return res.status(404).send('Course not found')
        }
        res.json(course)
    } catch (error) {
        res.status(400).send(error.message)
    }
})

// add course (teachers only)
router.post('/', requireAuth, requireRole('teacher'), async(req, res) => {
    try {
        const course = new Course({
            course_code: req.body.course_code,
            title: req.body.title,
            description: req.body.description,
            subject_area: req.body.subject_area,
            credits: req.body.credits,
            teacher: req.user.id
        })
        await course.save()
        res.status(201).json(course)
    } catch (error) {
        res.status(400).send(error.message)
    }
})

// delete course (creator teacher only)
router.delete('/:id', requireAuth, requireRole('teacher'), async(req, res) => {
    try {
        const course = await Course.findById(req.params.id)
        if (!course) {
            return res.status(404).send('Course not found')
        }

        if (!course.teacher || course.teacher.toString() !== req.user.id) {
            return res.status(403).send('You can only delete courses you created')
        }

        await Course.deleteOne({ _id: course._id })
        await User.updateMany(
            { schedule: course._id },
            { $pull: { schedule: course._id } }
        )

        res.sendStatus(204)
    } catch (error) {
        res.status(400).send(error.message)
    }
})

// update course (creator teacher only)
router.put('/:id', requireAuth, requireRole('teacher'), async(req, res) => {
    try {
        const course = await Course.findById(req.params.id)
        if (!course) {
            return res.status(404).send('Course not found')
        }

        if (!course.teacher || course.teacher.toString() !== req.user.id) {
            return res.status(403).send('You can only edit courses you created')
        }

        const updates = {}
        const allowedFields = ['course_code', 'title', 'description', 'subject_area', 'credits']
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field]
            }
        }

        await Course.updateOne(
            { _id: course._id },
            { $set: updates },
            { runValidators: true }
        )
        res.sendStatus(204)
    } catch (error) {
        res.status(400).send(error.message)
    }
})

module.exports = router
