const Course = require('../models/course')
const router = require('express').Router()

// get all courses
router.get('/', async(req, res) => {
    try {
        const courses = await Course.find({})
        res.json(courses)
    } catch (error) {
        res.status(400).send(error.message)
    }
})

// get course by id
router.get('/:id', async(req, res) => {
    try {
        const course = await Course.findById(req.params.id)
        if (!course) {
            return res.status(404).send('Course not found')
        }
        res.json(course)
    } catch (error) {
        res.status(400).send(error)
    }
})

// add course
router.post('/', async(req, res) => {
    try {
        const course = new Course(req.body)
        await course.save()
        res.status(201).json(course)
    } catch (error) {
        res.status(400).send(error.message)
    }
})

// delete course
router.delete('/:id', async(req, res) => {
    try {
        const result = await Course.deleteOne({ _id: req.params.id })
        if (result.deletedCount === 0) {
            res.sendStatus(400)
        } else {
            res.sendStatus(204)
        }
    } catch (error) {
        res.status(400).send(error)
    }
})

// update course
router.put('/:id', async(req, res) => {
    try {
        const course = req.body
        await Course.updateOne({ _id: req.params.id }, course)
        res.sendStatus(204)
    } catch (error) {
        res.status(400).send(error)
    }
})

module.exports = router