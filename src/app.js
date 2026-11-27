const express = require('express')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const usersRouter = require('./routes/users')
const postsRouter = require('./routes/posts')
const authRouter = require('./routes/auth')
const adminRouter = require('./routes/admin')
const { errorHandler, notFound } = require('./middleware/errorHandler')

const app = express()

app.use(helmet())
app.use(express.json({ limit: '10kb' }))
app.use(cookieParser())
app.get('/health', (req, res) => res.json({ status: 'ok' }))
app.use('/auth', authRouter)
app.use('/api/users', usersRouter)
app.use('/api/posts', postsRouter)
app.use('/admin', adminRouter)
app.use(notFound)
app.use(errorHandler)

module.exports = app
