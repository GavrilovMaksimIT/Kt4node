const { verifyAccessToken } = require('./utils/jwt')

function setupChat(io) {
  const onlineUsers = new Map()

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token

    if (!token) return next(new Error('Authentication required'))

    try {
      socket.user = verifyAccessToken(token)
      next()
    } catch {
      next(new Error('Invalid or expired access token'))
    }
  })

  io.on('connection', (socket) => {
    const userId = String(socket.user.sub)
    const user = { id: userId, email: socket.user.email }

    const onlineUser = onlineUsers.get(userId)
    if (onlineUser) {
      onlineUser.sockets.add(socket.id)
    } else {
      onlineUsers.set(userId, { user, sockets: new Set([socket.id]) })
    }
    socket.emit('user:online', [...onlineUsers.values()].map(({ user }) => user))
    if (!onlineUser) socket.broadcast.emit('user:online', user)

    socket.on('message:send', (message) => {
      io.emit('message:new', { user, message })
    })

    socket.on('room:join', (room) => {
      if (typeof room === 'string' && room.length > 0) socket.join(room)
    })

    socket.on('room:leave', (room) => {
      if (typeof room === 'string' && room.length > 0) socket.leave(room)
    })

    socket.on('room:message', (payload = {}) => {
      const { room, message } = payload || {}
      if (typeof room === 'string' && room.length > 0 && socket.rooms.has(room)) {
        io.to(room).emit('room:message', { user, message })
      }
    })

    socket.on('disconnect', () => {
      const onlineUser = onlineUsers.get(userId)
      if (!onlineUser) return

      onlineUser.sockets.delete(socket.id)
      if (onlineUser.sockets.size === 0) {
        onlineUsers.delete(userId)
        socket.broadcast.emit('user:offline', user)
      }
    })
  })
}

module.exports = { setupChat }
