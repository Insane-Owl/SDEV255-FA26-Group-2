const User = require('../models/user')
const Course = require('../models/course')
const router = require('express').Router()
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const { secret, requireAuth, requireRole } = require('../middleware/auth')

function signUserToken(user) {
    return jwt.sign(
        {
            id: user._id.toString(),
            username: user.username,
            role: user.role
        },
        secret,
        { expiresIn: '24h' }
    )
}

// register new user
router.post('/', async(req, res) => {
    const username = req.body.username || req.body.email
    const rawPassword = req.body.password || req.body.passHash

    if (!username || !rawPassword) {
        return res.status(400).send('Missing username and/or password')
    }

    try {
        const existing = await User.findOne({ username: username.trim() })
        if (existing) {
            return res.status(409).send('Username already exists')
        }

        const hash = await bcrypt.hash(rawPassword, 10)
        const user = new User({
            username: username.trim(),
            fullname: req.body.fullname,
            passHash: hash,
            role: req.body.role
        })

        await user.save()
        const token = signUserToken(user)

        res.status(201).json({
            id: user._id,
            username: user.username,
            fullname: user.fullname,
            role: user.role,
            token
        })
    } catch (err) {
        res.status(400).send(err.message)
    }
})

// user login (supports /login and /auth)
async function handleLogin(req, res) {
    const username = req.body.username || req.body.email
    const rawPassword = req.body.password || req.body.passHash

    if (!username || !rawPassword) {
        return res.status(400).send('Missing username and/or password')
    }

    try {
        const user = await User.findOne({ username: username.trim() })
        if (!user) {
            return res.status(401).send('Invalid username or password')
        }

        const validPassword = await bcrypt.compare(rawPassword, user.passHash)
        if (!validPassword) {
            return res.status(401).send('Invalid username or password')
        }

        const token = signUserToken(user)
        res.json({
            id: user._id,
            username: user.username,
            fullname: user.fullname,
            role: user.role,
            token
        })
    } catch (err) {
        res.status(400).send(err.message)
    }
}

router.post('/login', handleLogin)
router.post('/auth', handleLogin)

// get currently authenticated user profile
router.get('/me', requireAuth, async(req, res) => {
    try {
        const user = await User.findById(req.user.id)
            .select('-passHash')
            .populate('schedule')
        if (!user) {
            return res.status(404).send('User not found')
        }
        res.json(user)
    } catch (err) {
        res.status(400).send(err.message)
    }
})

// get logged-in student's course schedule
router.get('/schedule', requireAuth, requireRole('student'), async(req, res) => {
    try {
        const user = await User.findById(req.user.id).populate('schedule')
        if (!user) {
            return res.status(404).send('User not found')
        }
        res.json(user.schedule)
    } catch (err) {
        res.status(400).send(err.message)
    }
})

// add a course to logged-in student's schedule
async function addCourseToSchedule(req, res) {
    const courseId = req.params.courseId || req.body.courseId
    if (!courseId) {
        return res.status(400).send('Missing courseId')
    }

    try {
        const course = await Course.findById(courseId)
        if (!course) {
            return res.status(404).send('Course not found')
        }

        const user = await User.findById(req.user.id)
        if (!user) {
            return res.status(404).send('User not found')
        }

        const alreadyEnrolled = user.schedule.some(
            id => id.toString() === course._id.toString()
        )
        if (alreadyEnrolled) {
            return res.status(400).send('Course already in schedule')
        }

        user.schedule.push(course._id)
        await user.save()
        await user.populate('schedule')

        res.status(201).json(user.schedule)
    } catch (err) {
        res.status(400).send(err.message)
    }
}

router.post('/schedule', requireAuth, requireRole('student'), addCourseToSchedule)
router.post('/schedule/:courseId', requireAuth, requireRole('student'), addCourseToSchedule)

// drop a course from logged-in student's schedule
router.delete('/schedule/:courseId', requireAuth, requireRole('student'), async(req, res) => {
    try {
        const user = await User.findById(req.user.id)
        if (!user) {
            return res.status(404).send('User not found')
        }

        const initialLength = user.schedule.length
        user.schedule = user.schedule.filter(
            id => id.toString() !== req.params.courseId
        )

        if (user.schedule.length === initialLength) {
            return res.status(404).send('Course not found in schedule')
        }

        await user.save()
        res.sendStatus(204)
    } catch (err) {
        res.status(400).send(err.message)
    }
})

module.exports = router
