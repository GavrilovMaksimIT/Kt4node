process.env.DATABASE_URL = 'file:./test.db'
process.env.NODE_ENV = 'test'

const request = require('supertest')
const bcrypt = require('bcrypt')
const app = require('../src/app')
const { prisma } = require('../src/config')
const { signAccessToken, verifyAccessToken } = require('../src/utils/jwt')

beforeAll(async () => {
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "_PostToTag"')
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "Post"')
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "Tag"')
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "User"')
  await prisma.$executeRawUnsafe('CREATE TABLE "User" ("id" INTEGER PRIMARY KEY AUTOINCREMENT, "email" TEXT NOT NULL UNIQUE, "name" TEXT NOT NULL, "passwordHash" TEXT NOT NULL, "role" TEXT NOT NULL DEFAULT \'USER\', "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
  await prisma.$executeRawUnsafe('CREATE TABLE "Post" ("id" INTEGER PRIMARY KEY AUTOINCREMENT, "title" TEXT NOT NULL, "content" TEXT, "published" BOOLEAN NOT NULL DEFAULT false, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "authorId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE)')
  await prisma.$executeRawUnsafe('CREATE TABLE "Tag" ("id" INTEGER PRIMARY KEY AUTOINCREMENT, "name" TEXT NOT NULL UNIQUE)')
  await prisma.$executeRawUnsafe('CREATE TABLE "_PostToTag" ("A" INTEGER NOT NULL, "B" INTEGER NOT NULL, UNIQUE("A", "B"), FOREIGN KEY("A") REFERENCES "Post"("id") ON DELETE CASCADE, FOREIGN KEY("B") REFERENCES "Tag"("id") ON DELETE CASCADE)')
})

afterAll(async () => { await prisma.$disconnect() })

async function register(email, name = 'User') {
  return request(app).post('/auth/register').send({ email, name, password: 'password123' })
}

async function login(email) {
  const response = await request(app).post('/auth/login').send({ email, password: 'password123' })
  return response.body.accessToken
}

test('registers a user with bcrypt password hash', async () => {
  const response = await register('one@example.com')
  expect(response.statusCode).toBe(201)
  const user = await prisma.user.findUnique({ where: { email: 'one@example.com' } })
  expect(user.passwordHash).not.toBe('password123')
  expect(await bcrypt.compare('password123', user.passwordHash)).toBe(true)
})

test('rejects duplicate email', async () => {
  const response = await register('one@example.com')
  expect(response.statusCode).toBe(409)
})

test('logs in and returns access and refresh tokens', async () => {
  const response = await request(app).post('/auth/login').send({ email: 'one@example.com', password: 'password123' })
  expect(response.statusCode).toBe(200)
  expect(response.body.accessToken).toBeTruthy()
  expect(response.body.refreshToken).toBeTruthy()
  expect(response.headers['set-cookie']).toBeTruthy()
})

test('rejects invalid password', async () => {
  const response = await request(app).post('/auth/login').send({ email: 'one@example.com', password: 'wrong-password' })
  expect(response.statusCode).toBe(401)
})

test('protects me route without and with token', async () => {
  expect((await request(app).get('/auth/me')).statusCode).toBe(401)
  expect((await request(app).get('/auth/me').set('Authorization', `Bearer ${await login('one@example.com')}`)).statusCode).toBe(200)
})

test('owner can delete own post', async () => {
  const token = await login('one@example.com')
  const post = await prisma.post.create({ data: { title: 'Own', authorId: 1 } })
  const response = await request(app).delete(`/api/posts/${post.id}`).set('Authorization', `Bearer ${token}`)
  expect(response.statusCode).toBe(204)
})

test('another user receives 403 deleting post', async () => {
  await register('two@example.com', 'Two')
  const post = await prisma.post.create({ data: { title: 'Protected', authorId: 1 } })
  const response = await request(app).delete(`/api/posts/${post.id}`).set('Authorization', `Bearer ${await login('two@example.com')}`)
  expect(response.statusCode).toBe(403)
})

test('authenticated user can list posts and unauthenticated user cannot', async () => {
  expect((await request(app).get('/api/posts')).statusCode).toBe(401)
  expect((await request(app).get('/api/posts').set('Authorization', `Bearer ${await login('one@example.com')}`)).statusCode).toBe(200)
})

test('admin role can update user role', async () => {
  const admin = await prisma.user.update({ where: { email: 'one@example.com' }, data: { role: 'ADMIN' } })
  const response = await request(app).patch('/admin/users/2/role').set('Authorization', `Bearer ${signAccessToken(admin)}`).send({ role: 'MODERATOR' })
  expect(response.statusCode).toBe(200)
  expect(response.body.role).toBe('MODERATOR')
})

test('JWT utility creates a token accepted by me route', async () => {
  const user = await prisma.user.findUnique({ where: { email: 'one@example.com' } })
  const token = signAccessToken(user)
  expect(verifyAccessToken(token).sub).toBe(user.id)
  const response = await request(app).get('/auth/me').set('Authorization', `Bearer ${token}`)
  expect(response.statusCode).toBe(200)
})
