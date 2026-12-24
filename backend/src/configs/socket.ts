import { Prisma } from '@prisma/client';
import http from 'http';
import { Server } from 'socket.io';
import { CandidateStatus, RoleType, TokenType } from '~/constants/enums';
import AlgoJwt from '~/utils/jwt';
import prisma from './prisma';
import redisClient from './redis'; // Import cái class bạn vừa đưa

export const initSocket = (server: http.Server) => {
  const io = new Server(server, {
    cors: {
      origin: process.env.NODE_ENV === 'development' ? 'http://localhost:5173' : process.env.CLIENT_URL,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // Chỉ người đã đăng nhập mới kết nối được
  io.use(async (socket, next) => {
    try {
      const payload = await AlgoJwt.verifyToken({ token: socket.handshake.auth?.token });
      if (payload.type !== TokenType.AccessToken) throw new Error();
      socket.data.userId = payload.userId;
      socket.data.roles = payload.roles ?? [];
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const roles: RoleType[] = socket.data.roles;
    socket.on('SAVE_SCORE', async (payload) => {
      console.log('Received SAVE_SCORE event with payload:', payload);
      // Người chấm lấy từ token, không tin mentorId do client gửi
      const mentorId: string = socket.data.userId;
      const { codeBarem, candidateId, role = RoleType.MENTOR } = payload || {};

      if (!codeBarem || !candidateId) return;
      if ((role !== RoleType.MENTOR && role !== RoleType.JUDGE) || !roles.includes(role)) return;
      const score = parseFloat(payload.score || '0');
      if (!Number.isFinite(score) || score < 0) return;

      const dataKey = `score_data:${mentorId}:${candidateId}:${codeBarem}`;
      const lockKey = `score_lock:${mentorId}:${candidateId}:${codeBarem}`;

      try {
        await redisClient.set(dataKey, JSON.stringify(payload), 60);

        const isLocked = await redisClient.exists(lockKey);

        if (!isLocked) {
          await redisClient.set(lockKey, 'locked', 1.5);

          setTimeout(async () => {
            try {
              const rawData = await redisClient.get(dataKey);
              if (!rawData) return;
              const latestPayload = JSON.parse(rawData);

              const result = await prisma.baremScore.upsert({
                where: {
                  mentorId_codeBarem_candidateId: { mentorId, codeBarem, candidateId },
                },
                update: {
                  score: parseFloat(latestPayload.score || '0'),
                  note: latestPayload.note || '',
                },
                create: {
                  mentorId,
                  candidateId,
                  codeBarem,
                  score: parseFloat(latestPayload.score || '0'),
                  note: latestPayload.note || '',
                  role: latestPayload.role || 'MENTOR',
                  type: latestPayload.type || 'PROCESSING',
                },
              });

              socket.emit('SCORE_SAVED', { success: true, data: result });
            } catch (dbError) {
              if (!(dbError instanceof Prisma.PrismaClientKnownRequestError && dbError.code === 'P2002')) {
                console.error('Database Sync Error:', dbError);
              }
            }
          }, 1000);
        }
      } catch (redisError) {
        console.error('Redis Error:', redisError);
      }
    });

    socket.on('APPROVE_CANDIDATE', async (payload: { candidateId: string; status: CandidateStatus }) => {
      if (!roles.includes(RoleType.ADMIN)) return;
      const { candidateId, status } = payload || {};
      if (!candidateId || !Object.values(CandidateStatus).includes(status)) return;
      try {
        const updatedCandidate = await prisma.candidate.update({
          where: { id: candidateId },
          data: { statusC3: status },
        });
        socket.emit('CANDIDATE_APPROVED', { success: true, data: updatedCandidate });
      } catch (error) {
        console.error('Error approving candidate:', error);
      }
    });
  });
};
