const jwt = require('jsonwebtoken')

const secret = process.env.JWT_SECRET || 'secret'

function extractToken(req) {
    if (req.headers['x-auth']) {
        return req.headers['x-auth']
    }
    const authHeader = req.headers.authorization
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
        return authHeader.slice(7).trim()
    }
    return null
}

function requireAuth(req, res, next) {
    const token = extractToken(req)
    if (!token) {
        return res.status(401).send('Missing authentication token')
    }

    try {
        const decoded = jwt.verify(token, secret)
        req.user = decoded
        next()
    } catch (err) {
        return res.status(401).send('Invalid or expired authentication token')
    }
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).send('Forbidden: insufficient permissions')
        }
        next()
    }
}

module.exports = {
    secret,
    requireAuth,
    requireRole
}
