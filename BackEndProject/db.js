const mongoose = require('mongoose')

if (process.env.MONGO_DB_URL) {
    mongoose.connect(process.env.MONGO_DB_URL).catch(err => {
        console.error('MongoDB connection error:', err.message)
    })
} else {
    console.warn('Warning: MONGO_DB_URL is not defined')
}

module.exports = mongoose
