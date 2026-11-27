const app = require('./app')
const { port, prisma } = require('./config')

const server = app.listen(port, () => {
  console.log(`API is running at http://localhost:${port}`)
})

async function shutdown(signal) {
  console.log(`${signal}: shutting down`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

module.exports = server
