import { Prisma } from '@prisma/client';
import http from 'http';
import { Server } from 'socket.io';
import { judgeBaremOfficial } from '~/constants/barems/oficial';
import { judgeBaremTeam } from '~/constants/barems/team';
import { judgeBaremTrial } from '~/constants/barems/trial';
import { CandidateStatus, RoleType } from '~/constants/enums';
import { mentorBarem } from '~/controllers/mentor.controllers';
import { authenticate, isJudgeOfTeam, isMentorOfTeam, teamOfCandidate } from '~/services/access.service';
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
      await authenticate(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  // điểm tối đa của từng tiêu chí, để không ai gửi điểm vượt khung
  const collect = (node: any, into = new Map<string, number>()) => {
    if (Array.isArray(node)) node.forEach((item) => collect(item, into));
    else if (node) {
      if (node.code && node.maxScore !== undefined) into.set(node.code, node.maxScore);
      if (node.partitions) collect(node.partitions, into);
    }
    return into;
  };
  const maxScores: Record<string, Map<string, number>> = {
    MENTOR: collect(mentorBarem),
    JUDGE: collect([judgeBaremTrial, judgeBaremOfficial, judgeBaremTeam]),
  };

  io.on('connection', (socket) => {
    // kiểm tra lại mỗi lần ghi: tài khoản có thể vừa bị gỡ quyền
    const currentUser = () => authenticate(socket.handshake.auth?.token).catch(() => null);

    socket.on('SAVE_SCORE', async (input) => {
      const user = await currentUser();
      if (!user) return;
      // Người chấm lấy từ token, không tin mentorId do client gửi
      const mentorId = user.userId;
      const { codeBarem, candidateId, role = RoleType.MENTOR } = input || {};

      if (typeof codeBarem !== 'string' || typeof candidateId !== 'string') return;
      if ((role !== RoleType.MENTOR && role !== RoleType.JUDGE) || !user.roles.includes(role)) return;
      const max = maxScores[role].get(codeBarem);
      const score = parseFloat(input.score || '0');
      if (max === undefined || !Number.isFinite(score) || score < 0 || score > max) return;

      // mentor chỉ chấm nhóm mình, giám khảo chỉ chấm nhóm trong phòng mình
      const teamId = await teamOfCandidate(candidateId);
      const allowed = role === RoleType.MENTOR ? isMentorOfTeam : isJudgeOfTeam;
      if (!teamId || !(await allowed(mentorId, teamId))) return;

      let type = 'PROCESSING';
      if (role === RoleType.JUDGE) {
        type = input.type === 'TRIAL_PRESENTATION' ? 'TRIAL_PRESENTATION' : 'OFFICIAL_PRESENTATION';
      }
      const payload = { score, note: String(input.note || '').slice(0, 5000), role, type };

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
                  score: latestPayload.score,
                  note: latestPayload.note,
                },
                create: {
                  mentorId,
                  candidateId,
                  codeBarem,
                  score: latestPayload.score,
                  note: latestPayload.note,
                  role: latestPayload.role,
                  type: latestPayload.type,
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
      if (!(await currentUser())?.roles.includes(RoleType.ADMIN)) return;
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
