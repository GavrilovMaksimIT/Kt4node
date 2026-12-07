const app = require('./app')
const { port, prisma } = require('./config')
const { createServer } = require('node:http')
const { Server } = require('socket.io')
const { setupChat } = require('./socket')

const server = createServer(app)
const io = new Server(server)

setupChat(io)

server.listen(port, () => {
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
