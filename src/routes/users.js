const express = require('express')
const Joi = require('joi')
const { prisma } = require('../config')
const validate = require('../middleware/validate')
const { authenticate, requireRoles } = require('../middleware/auth')

const router = express.Router()
const idSchema = Joi.object({ id: Joi.number().integer().positive().required() })
const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10)
})
router.get('/', authenticate, requireRoles('MODERATOR', 'ADMIN'), validate(paginationSchema, 'query'), async (req, res) => {
  const { page, limit } = req.query
  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, createdAt: true },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' }
    }),
    prisma.user.count()
  ])

  res.json({ data, meta: { total, page, limit, pages: Math.ceil(total / limit) } })
})

router.get('/:id', authenticate, requireRoles('MODERATOR', 'ADMIN'), validate(idSchema, 'params'), async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: {
      id: true, email: true, name: true, role: true, createdAt: true,
      posts: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }
    }
  })

  if (!user) return res.status(404).json({ error: 'User not found' })
  res.json(user)
})

module.exports = router
