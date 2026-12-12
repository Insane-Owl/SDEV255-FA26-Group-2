const express = require('express')
const cors = require('cors')

const app = express()
app.use(cors())
app.use(express.json())

const router = express.Router()

router.use('/courses', require('./api/courses'))
router.use('/users', require('./api/users'))

app.use('/api', router)

const PORT = process.env.PORT || 3000

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Listening on port ${PORT}`)
    })
}

module.exports = app
