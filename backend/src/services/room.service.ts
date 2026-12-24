import { z } from 'zod';
import prisma from '~/configs/prisma';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { ErrorWithStatus } from '~/rules/error';

// Giờ được lưu đúng như admin nhập (không đổi múi giờ), giống cách web đang hiển thị
const time = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Thời gian không hợp lệ')
  .transform((value) => new Date(`${value}:00.000Z`))
  .refine((date) => !Number.isNaN(date.getTime()), 'Thời gian không hợp lệ');

export const roomSchema = z
  .object({
    teamId: z.string().min(1, 'Hãy chọn nhóm'),
    roomNumber: z.string().trim().min(1, 'Thiếu tên phòng').max(255, 'Tên phòng quá dài'),
    presentPhase: z.enum(['TRIAL', 'OFFICIAL']),
    modePresent: z.enum(['ONLINE', 'OFFLINE']),
    startTime: time,
    endTime: time,
  })
  .refine((room) => room.endTime > room.startTime, 'Giờ kết thúc phải sau giờ bắt đầu');

const fail = (message: string): never => {
  throw new ErrorWithStatus({ status: HTTP_STATUS.BAD_REQUEST, message });
};

const findRoom = async (id: string) => (await prisma.room.findUnique({ where: { id } })) ?? fail('Phòng không tồn tại');

export const saveRoom = async (data: z.infer<typeof roomSchema>, id?: string) => {
  if (id) await findRoom(id);
  const team = await prisma.team.findUnique({ where: { id: data.teamId } });
  if (!team) fail('Nhóm không tồn tại');

  const clash = await prisma.room.findFirst({
    where: {
      ...(id ? { id: { not: id } } : {}),
      startTime: { lt: data.endTime },
      endTime: { gt: data.startTime },
      OR: [{ teamId: data.teamId }, { roomNumber: data.roomNumber }],
    },
  });
  if (clash) fail(clash.teamId === data.teamId ? 'Nhóm này đã có lịch trùng giờ' : 'Phòng này đã có nhóm khác trùng giờ');

  return id ? prisma.room.update({ where: { id }, data }) : prisma.room.create({ data });
};

// Điểm đã chấm lưu theo giám khảo và ứng viên nên không mất khi xóa phòng
export const deleteRoom = async (id: string) => {
  await findRoom(id);
  await prisma.$transaction([
    prisma.judgeRoom.deleteMany({ where: { roomId: id } }),
    prisma.room.delete({ where: { id } }),
  ]);
};
