const express = require('express')
const Joi = require('joi')
const bcrypt = require('bcrypt')
const { prisma, env } = require('../config')
const validate = require('../middleware/validate')
const { authenticate } = require('../middleware/auth')
const { loginRateLimit } = require('../middleware/rateLimit')
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt')

const router = express.Router()
const credentialsSchema = Joi.object({
  email: Joi.string().trim().email().required(),
  password: Joi.string().min(6).max(200).required()
})
const registerSchema = credentialsSchema.keys({ name: Joi.string().trim().min(1).max(100).required() })
const publicUser = (user) => ({ id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt })
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: env === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 }

router.post('/register', validate(registerSchema), async (req, res) => {
  const passwordHash = await bcrypt.hash(req.body.password, 12)
  const user = await prisma.user.create({
    data: { email: req.body.email, name: req.body.name, passwordHash }
  })
  res.status(201).json({ user: publicUser(user) })
})

router.post('/login', loginRateLimit, validate(credentialsSchema), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } })
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password' })
  }

  const accessToken = signAccessToken(user)
  const refreshToken = signRefreshToken(user)
  res.cookie('refreshToken', refreshToken, cookieOptions)
  res.json({ accessToken, refreshToken, user: publicUser(user) })
})

router.post('/refresh', async (req, res) => {
  const token = req.cookies && req.cookies.refreshToken
  if (!token) return res.status(401).json({ error: 'Refresh token required' })

  try {
    const payload = verifyRefreshToken(token)
    const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } })
    if (!user) return res.status(401).json({ error: 'Invalid refresh token' })
    res.json({ accessToken: signAccessToken(user) })
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' })
  }
})

router.post('/logout', (req, res) => {
  res.clearCookie('refreshToken', { httpOnly: true, sameSite: 'strict', secure: env === 'production' })
  res.json({ message: 'Logged out' })
})

router.get('/me', authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: Number(req.user.sub) } })
  if (!user) return res.status(404).json({ error: 'User not found' })
  res.json({ user: publicUser(user) })
})

module.exports = router
