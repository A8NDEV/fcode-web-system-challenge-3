import { NextFunction, Request, Response } from 'express';
import prisma from '~/configs/prisma';
import { judgeBaremOfficial } from '~/constants/barems/oficial';
import { judgeBaremTeam } from '~/constants/barems/team';
import { judgeBaremTrial } from '~/constants/barems/trial';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { ResponseClient } from '~/rules/response';
import {
  forbid,
  isJudgeInRoom,
  isJudgeOfTeam,
  teamOfCandidate,
} from '~/services/access.service';
import judgeService from '~/services/judge.service';
import teamService from '~/services/team.service';
import authService from '~/services/user.service';

const isAdmin = (req: { roles?: string[] }) => !!req.roles?.includes('ADMIN');

// Giám khảo chỉ xem dữ liệu của chính mình; admin xem được của mọi người
const assertSelf = (req: { userId?: string; roles?: string[] }, judgeId: string) => {
  if (judgeId !== req.userId && !isAdmin(req)) forbid();
};

const fetchBaremScore = async (judgeId: string, candidateId: string, codeBarem: string) => {
  return await prisma.baremScore.findFirst({
    where: {
      mentorId: judgeId,
      candidateId,
      codeBarem,
    },
  });
};

const enrichPartitionWithScore = async (partition: any, judgeId: string, candidateId: string) => {
  const score = await fetchBaremScore(judgeId, candidateId, partition.code);
  return {
    ...partition,
    scoreCurrent: score?.score ?? '',
    note: score?.note ?? '',
  };
};

const processNestedPartitions = async (partitions: any[], judgeId: string, candidateId: string) => {
  return await Promise.all(
    partitions.map((nestedPartition) => enrichPartitionWithScore(nestedPartition, judgeId, candidateId)),
  );
};

const processPartition = async (partition: any, judgeId: string, candidateId: string) => {
  if (partition.partitions && Array.isArray(partition.partitions)) {
    const nestedPartitions = await processNestedPartitions(partition.partitions, judgeId, candidateId);
    return {
      ...partition,
      partitions: nestedPartitions,
    };
  }
  return await enrichPartitionWithScore(partition, judgeId, candidateId);
};

const processBaremItem = async (item: any, judgeId: string, candidateId: string) => {
  const partitions = await Promise.all(
    item.partitions.map((partition: any) => processPartition(partition, judgeId, candidateId)),
  );
  return {
    ...item,
    partitions,
  };
};

export const getJudgeRooms = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const result = await judgeService.getJudgeRooms(userId);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};
export const getJudgeInfo = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const judgeId = req.params.judgeId;
    assertSelf(req, judgeId);
    const result = await authService.getInfo(judgeId);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};
export const getDetailRoom = async (req: Request<{ roomId: string }>, res: Response, next: NextFunction) => {
  try {
    const { roomId } = req.params;
    if (!isAdmin(req) && !(await isJudgeInRoom(req.userId!, roomId))) forbid();
    const result = await judgeService.getDetailRoom(roomId);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};
export const getTeamsByRoom = async (
  req: Request<{ roomId: string; judgeId: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.userId!;
    const { roomId, judgeId } = req.params;
    assertSelf(req, judgeId);
    const result = await judgeService.getTeamsByRoom(judgeId ? judgeId : userId, roomId);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};

export const getBarem = async (
  req: Request<{ candidateId: string; roomId: string; judgeId: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { candidateId, roomId = '', judgeId } = req.params;
    const userId = judgeId ? judgeId : req.userId!;
    assertSelf(req, userId);
    const room = await judgeService.getDetailRoom(roomId);
    if (!isAdmin(req) && !(await isJudgeInRoom(userId, roomId))) forbid();
    if (!room?.teamId || room.teamId !== (await teamOfCandidate(candidateId))) forbid();
    const barem = room?.modePresent === 'ONLINE' ? judgeBaremTrial : judgeBaremOfficial;
    const result = await Promise.all(barem.map((item) => processBaremItem(item, userId, candidateId)));
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};

export const getBaremTeam = async (req: Request<{ candidateId: string }>, res: Response, next: NextFunction) => {
  try {
    const { candidateId } = req.params;
    const judgeId = req.userId!;
    if (!isAdmin(req) && !(await isJudgeOfTeam(judgeId, await teamOfCandidate(candidateId)))) forbid();
    const leaderId = await teamService.getLeaderByMemberId(candidateId);
    const result = await Promise.all(judgeBaremTeam.map((item) => processBaremItem(item, judgeId, leaderId!)));
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};

export const updateNote = async (
  req: Request<{ id: string }, {}, { note: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.userId!;
    const { id: teamId } = req.params;
    const { note } = req.body;
    if (!isAdmin(req) && !(await isJudgeOfTeam(userId, teamId))) forbid();
    const result = await judgeService.updateNote(userId, teamId, note);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};
