import { NextFunction, Request, Response, Router } from 'express';
import prisma from '~/configs/prisma';
import { RoleType } from '~/constants/enums';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { auth, isRole } from '~/middlewares/auth.middlewares';
import { ResponseClient } from '~/rules/response';

// Các chức năng Admin được bật/tắt. Chưa có dòng trong DB = đang tắt.
const FEATURES = ['SUBMISSION', 'CHOICE_LEADER', 'SCHEDULE_PRESENT'] as const;
type Feature = (typeof FEATURES)[number];

export const feature = (key: Feature) => async (_req: Request, res: Response, next: NextFunction) => {
  const setting = await prisma.setting.findUnique({ where: { key } });
  if (setting?.enabled) return next();
  return res.status(HTTP_STATUS.FORBIDDEN).json({ message: 'Chức năng này đang đóng!' });
};

const settingRouter = Router();

settingRouter.get('/', auth, async (_req, res) => {
  const rows = await prisma.setting.findMany();
  const result = Object.fromEntries(FEATURES.map((key) => [key, rows.some((r) => r.key === key && r.enabled)]));
  return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
});

settingRouter.patch('/', auth, isRole([RoleType.ADMIN]), async (req, res) => {
  const { key, enabled } = req.body || {};
  if (!FEATURES.includes(key) || typeof enabled !== 'boolean') {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({ message: 'Dữ liệu không hợp lệ!' });
  }
  await prisma.setting.upsert({ where: { key }, update: { enabled }, create: { key, enabled } });
  return res.status(HTTP_STATUS.OK).json(new ResponseClient({ message: 'Đã lưu cài đặt!' }));
});

export default settingRouter;
