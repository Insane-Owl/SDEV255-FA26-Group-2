const User = require('../models/user')
const router = require('express').Router()
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')

const secret = process.env.JWT_SECRET || 'secret'

// add new user
router.post('/', async(req, res) => {
    if (!req.body.username || !req.body.passHash) {
        res.status(400).send('Missing username and/or password')
        return
    }

    const hash = await bcrypt.hash(req.body.passHash, 10)
    const user = new User({
        username: req.body.username,
        passHash: hash,
        role: req.body.role
    })

    try {
        await user.save()
        res.sendStatus(201) // user created
    } catch (err) {
        res.status(400).send(err.message)
    }
})