import prisma from '~/configs/prisma';
import redisClient from '~/configs/redis';
import { ExpiresInTokenType, RoleType, TokenType } from '~/constants/enums';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { ErrorWithStatus } from '~/rules/error';
import AlgoJwt from '~/utils/jwt';

// Quyền luôn đọc từ DB, không tin danh sách role nằm trong token (token sống 30 ngày)
export const authenticate = async (token: string) => {
  const payload = (await AlgoJwt.verifyToken({ token })) as { userId: string; type: TokenType; iat: number };
  if (payload.type !== TokenType.AccessToken) throw new Error('Sai loại token');
  const validAfter = await redisClient.get(`tokensValidAfter:${payload.userId}`);
  if (validAfter && payload.iat < Number(validAfter)) throw new Error('Phiên đã bị thu hồi');
  const userRoles = await prisma.userRole.findMany({ where: { userId: payload.userId }, include: { role: true } });
  return { userId: payload.userId, roles: userRoles.map((item) => item.role.role as RoleType) };
};

// Đổi mật khẩu/email thì mọi phiên đăng nhập cũ hết hiệu lực
export const revokeSessions = async (userId: string) => {
  const now = String(Math.floor(Date.now() / 1000));
  await redisClient.set(`tokensValidAfter:${userId}`, now, ExpiresInTokenType.AccessToken);
  await redisClient.del(`refreshToken:${userId}`);
};

export const forbid = (): never => {
  throw new ErrorWithStatus({ status: HTTP_STATUS.FORBIDDEN, message: 'Bạn không có quyền để thao tác!' });
};

export const isMentorOfTeam = async (userId: string, teamId: string) =>
  !!(await prisma.team.findFirst({ where: { id: teamId, OR: [{ mentorship: { mentorId: userId } }, { coMentorship: { mentorId: userId } }] }, select: { id: true } }));

export const isMemberOfTeam = async (userId: string, teamId: string) =>
  !!(await prisma.user.findFirst({ where: { id: userId, candidate: { teamId } }, select: { id: true } }));

export const isJudgeOfTeam = async (userId: string, teamId: string) =>
  !!(await prisma.judgeRoom.findFirst({ where: { judgeId: userId, room: { teamId } }, select: { id: true } }));

export const isJudgeInRoom = async (userId: string, roomId: string) =>
  !!(await prisma.judgeRoom.findFirst({ where: { judgeId: userId, roomId }, select: { id: true } }));

export const teamOfCandidate = async (candidateId: string) =>
  (await prisma.candidate.findUnique({ where: { id: candidateId }, select: { teamId: true } }))?.teamId ?? '';
