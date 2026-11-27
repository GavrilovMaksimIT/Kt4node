const express = require('express')
const Joi = require('joi')
const { prisma } = require('../config')
const validate = require('../middleware/validate')
const { authenticate, requireRoles } = require('../middleware/auth')

const router = express.Router()
const idSchema = Joi.object({ id: Joi.number().integer().positive().required() })
const roleSchema = Joi.object({ role: Joi.string().valid('USER', 'MODERATOR', 'ADMIN').required() })

router.patch('/users/:id/role', authenticate, requireRoles('ADMIN'), validate(idSchema, 'params'), validate(roleSchema), async (req, res) => {
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { role: req.body.role } })
  res.json({ id: user.id, email: user.email, name: user.name, role: user.role })
})

module.exports = router
