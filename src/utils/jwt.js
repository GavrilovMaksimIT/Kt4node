const jwt = require('jsonwebtoken')
const { jwtAccessSecret, jwtRefreshSecret } = require('../config')

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, jwtAccessSecret, { expiresIn: '15m' })
}

function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, jwtRefreshSecret, { expiresIn: '7d' })
}

function verifyAccessToken(token) {
  return jwt.verify(token, jwtAccessSecret)
}

function verifyRefreshToken(token) {
  return jwt.verify(token, jwtRefreshSecret)
}

module.exports = { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken }
