import { Request, Router } from 'express';
import { RoleType } from '~/constants/enums';
import adminController from '~/controllers/admin.controllers';
import { auth, isRole } from '~/middlewares/auth.middlewares';
import { deleteRoom, roomSchema, saveRoom } from '~/services/room.service';
import { importText, updateUser, updateUserSchema } from '~/services/manage.service';

const adminRouter = Router();

adminRouter.get('/users', auth, isRole([RoleType.ADMIN]), adminController.getAllUsers);
adminRouter.get('/users/:id', auth, isRole([RoleType.ADMIN]), adminController.getUserById);
adminRouter.post('/users', auth, isRole([RoleType.ADMIN]), adminController.createUser);
adminRouter.post('/users/:id/roles', auth, isRole([RoleType.ADMIN]), adminController.addRoleToUser);
adminRouter.delete('/users/:id/roles/:roleId', auth, isRole([RoleType.ADMIN]), adminController.removeRoleFromUser);
// adminRouter.patch("/approve/:candidateId", auth, isRole([RoleType.ADMIN]), adminController.approveCandidate);

adminRouter.get('/rooms', auth, isRole([RoleType.ADMIN]), adminController.getAllRooms);
adminRouter.get('/rooms/:id', auth, isRole([RoleType.ADMIN]), adminController.getRoomDetail);
adminRouter.post('/rooms/:roomId/judges', auth, isRole([RoleType.ADMIN]), adminController.addJudgeToRoom);
adminRouter.delete('/rooms/judges/:judgeRoomId', auth, isRole([RoleType.ADMIN]), adminController.removeJudgeFromRoom);
adminRouter.get('/judges', auth, isRole([RoleType.ADMIN]), adminController.getJudgeUsers);
adminRouter.get('/teams', auth, isRole([RoleType.ADMIN]), adminController.getAllTeams);

adminRouter.patch('/users/:id', auth, isRole([RoleType.ADMIN]), async (req, res) => {
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  await updateUser((req as unknown as Request).userId!, String(req.params.id), parsed.data);
  return res.status(200).json({ message: 'Đã cập nhật người dùng!' });
});
adminRouter.post('/import', auth, isRole([RoleType.ADMIN]), async (req, res) => {
  const { type, content, dryRun = true } = req.body || {};
  const result = await importText(type, content, dryRun !== false);
  return res.status(200).json({ result });
});

adminRouter.post('/rooms', auth, isRole([RoleType.ADMIN]), async (req, res) => {
  const parsed = roomSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  await saveRoom(parsed.data);
  return res.status(201).json({ message: 'Đã tạo phòng!' });
});
adminRouter.patch('/rooms/:id', auth, isRole([RoleType.ADMIN]), async (req, res) => {
  const parsed = roomSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  await saveRoom(parsed.data, String(req.params.id));
  return res.status(200).json({ message: 'Đã cập nhật phòng!' });
});
adminRouter.delete('/rooms/:id', auth, isRole([RoleType.ADMIN]), async (req, res) => {
  await deleteRoom(String(req.params.id));
  return res.status(200).json({ message: 'Đã xóa phòng!' });
});

export default adminRouter;
