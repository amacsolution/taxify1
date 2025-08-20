import express from 'express'
import http from 'http'
import config from './config'
import { Server as SocketIOServer } from 'socket.io'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import userLogin from './routes/auth/login'
import verifyOTP from './routes/auth/verifyOTP'
import authenticateToken from './controllers/authenticate'
import { userLogout } from './routes/auth/logout'
import { refreshUserToken } from './routes/auth/refresh'
import { getUserProfile } from './routes/user/profile'
import jwt from 'jsonwebtoken'
import supabase from './controllers/supabase'

const app = express()

const server = http.createServer(app)

const io = new SocketIOServer(server, {
  cors: {
    origin: config.NODE_ENV === 'development' ? "*" : config.FRONTEND_URL,
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
  }
})

const corsOptions = {
  origin: config.NODE_ENV === 'development' ? "*" : config.FRONTEND_URL,
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
}

app.use(cors(corsOptions))

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.NODE_ENV === 'development' ? 100 : 5, // Limit each IP to 100 requests per windowMs
  message: "Too many OTP requests from this IP, please try again later."
})

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.NODE_ENV === 'development' ? 10 : 3, // Limit each IP to 100 requests per windowMs
  message: "Too many Login requests from this IP, please try again later."
})

app.post('/api/auth/login',
  loginLimiter,
  userLogin
)

app.post('/api/auth/verify-otp',
  otpLimiter,
  verifyOTP
)

app.post('/api/auth/refresh',
  refreshUserToken
)

app.post('/api/auth/logout',
  authenticateToken,
  userLogout
)

app.get('/api/user/profile',
  authenticateToken,
  getUserProfile
)

const connectedUsers = new Map()

io.use((socket, next) => {
  const token = socket.handshake.auth.token

  if(!token){
    next(new Error('Authentication Error'))
    return;
  }

  jwt.verify(token, config.JWT_SECRET, (err: jwt.VerifyErrors | null, decoded: jwt.JwtPayload | string | undefined) => {
    if(err || !decoded) {
      next(new Error('Authentication Error'))
      return
    }

    if (typeof decoded === 'object' && decoded !== null) {
      socket.userId = (decoded as jwt.JwtPayload).userId as string;
      socket.userRole = (decoded as jwt.JwtPayload).role as string;
    }
    next()
  })
})

io.on('connection', (socket) => {
  if (!socket.userId || !socket.userRole) {
    console.warn('Socket missing userId or userRole, disconnecting');
    socket.disconnect();
    return;
  }

  console.log(`User ${socket.userId} connected`)

  connectedUsers.set(socket.userId, {
    socketId: socket.id,
    role: socket.userRole,
    connectedAt: new Date()
  })

  socket.join(socket.userRole)

  socket.on('pair-request', async (data) => {
    if(socket.userRole === 'client'){
      socket.to('accountant').emit('pair-request', {
        clientId: socket.userId,
        clientData: data
      })
    }
  });

  socket.on('pair-accept', async (data) => {
    if(socket.userRole === 'accountant') {
      const clientSocket = [...connectedUsers.entries()].find(([userId, userData]) => userId === data?.clientId)?.[1]

      if( clientSocket ) {
        await supabase.from('client_accountant_pairs').insert({
          client_id: data.clientId,
          accountant_id: socket.userId,
          paired_at: new Date().toISOString()
        })

        io.to(clientSocket.socketId).emit('pair-accepted', {
          accountantId: socket.userId
        })

        socket.emit('pair-connected', {
          clientId: data.clientId
        })
      }
    }
  })

  socket.on('share-file', async (data) => {
    try {
      await supabase.from('file_shares').insert({
        sender_id: socket.userId,
        receiver_id: data.receiver_id,
        filePath: data.filePath,
        shared_at: new Date().toISOString()
      })
    } catch (err) {
      console.error("File sharing error:", err)
      socket.emit("error", { message: "Błąd podczas udostępniania pliku" })
    }
  });

  socket.on('dissconnect', async () => {
    console.log(`User ${socket.userId} dissconnected`)

    connectedUsers.delete(socket.userId)

    try {
      await supabase.from('audit_logs').insert({
        user_id: socket.userId,
        action: 'websocket_dissconnect',
        details: 'websocket dissconnect',
        ip_address: socket.handshake.address
      })

      if(socket.userRole === 'accountant') {
        await supabase
          .from('refresh_tokens')
          .update({ revoked_at: new Date().toISOString() })
          .eq('user_id', socket.userId)
          .is('revoked_at', null)
      }

    } catch (err) {
      console.error("Disconnect logging error:", err)
    }
  })
})

server.listen(config.PORT, () => {
  console.log(`server is running on http://localhost:${config.PORT}`)
})


