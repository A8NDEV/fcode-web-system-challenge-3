import { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '~/configs/prisma';
import redisClient from '~/configs/redis';
import { RoleType } from '~/constants/enums';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { ErrorWithStatus } from '~/rules/error';
import { revokeSessions } from '~/services/access.service';

const text = (label: string, max: number) =>
  z.string().trim().min(1, `Thiếu ${label}`).max(max, `${label} dài quá ${max} ký tự`);
const email = z.string().trim().toLowerCase().email('Email không hợp lệ');
const optional = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`);
const group = z.coerce.number({ message: 'Số nhóm phải là số' }).int().positive('Số nhóm phải lớn hơn 0');
const candidateShape = {
  studentCode: text('MSSV', 10),
  phone: text('SĐT', 12),
  major: text('ngành', 50),
  semester: text('học kỳ', 255),
};

// Thứ tự cột trong file .txt, ngăn cách bằng dấu |
const IMPORTS = {
  mentors: {
    columns: ['fullName', 'email', 'phone', 'facebook', 'discord'],
    schema: z.object({
      fullName: text('họ tên', 255),
      email,
      phone: text('SĐT', 12),
      facebook: optional(255),
      discord: optional(255),
    }),
  },
  teams: {
    columns: ['group', 'mentorEmail', 'topicTitle', 'topicLink'],
    schema: z.object({
      group,
      // nhóm 2 mentor thì ghi 2 email cách nhau dấu phẩy
      mentorEmail: z
        .string()
        .transform((value) => value.split(',').map((item) => item.trim()))
        .pipe(z.array(email).min(1).max(2, 'Mỗi nhóm tối đa 2 mentor')),
      topicTitle: text('tên đề', 255),
      topicLink: text('link đề', 255).url('Link đề không hợp lệ'),
    }),
  },
  candidates: {
    columns: ['fullName', 'email', 'studentCode', 'phone', 'major', 'semester', 'group'],
    schema: z.object({
      fullName: text('họ tên', 255),
      email,
      ...candidateShape,
      group: z.union([z.literal(''), group]),
    }),
  },
};
export type ImportType = keyof typeof IMPORTS;

export const updateUserSchema = z.object({
  fullName: text('họ tên', 255),
  email,
  resetPassword: z.boolean().default(false),
  candidate: z.object({ ...candidateShape, group: z.union([z.literal(''), group]) }).optional(),
});

type Tx = Prisma.TransactionClient;
type CandidateInput = { studentCode: string; phone: string; major: string; semester: string; group: number | '' };

const fail = (message: string): never => {
  throw new ErrorWithStatus({ status: HTTP_STATUS.BAD_REQUEST, message });
};

const addRole = async (tx: Tx, userId: string, role: RoleType) => {
  const found = (await tx.roles.findFirst({ where: { role } })) ?? (await tx.roles.create({ data: { role } }));
  await tx.userRole.upsert({
    where: { userId_roleId: { userId, roleId: found.id } },
    update: {},
    create: { userId, roleId: found.id },
  });
};

const upsertUser = (tx: Tx, { email, fullName }: { email: string; fullName: string }) =>
  tx.user.upsert({ where: { email }, update: { fullName }, create: { email, fullName, password: '' } });

const saveCandidate = async (tx: Tx, userId: string, input: CandidateInput) => {
  // chỉ lấy đúng các cột của bảng candidates (dòng import còn có email, fullName)
  const { group, studentCode, phone, major, semester } = input;
  const data = { studentCode, phone, major, semester };
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { candidateId: true } });
  const owner = await tx.candidate.findUnique({ where: { studentCode: data.studentCode } });
  if (owner && owner.id !== user.candidateId) fail(`MSSV ${data.studentCode} đã thuộc người khác`);

  let teamId: string | null = null;
  if (group !== '') {
    const team = await tx.team.findUnique({ where: { group } });
    teamId = team?.id ?? fail(`Chưa có nhóm ${group}, hãy nhập danh sách nhóm trước`);
  }

  if (user.candidateId) {
    // đổi nhóm thì không còn là trưởng nhóm cũ
    await tx.team.updateMany({
      where: { leaderId: user.candidateId, NOT: { id: teamId ?? '' } },
      data: { leaderId: null },
    });
    await tx.candidate.update({ where: { id: user.candidateId }, data: { ...data, teamId } });
  } else {
    const candidate = await tx.candidate.create({ data: { ...data, teamId } });
    await tx.user.update({ where: { id: userId }, data: { candidateId: candidate.id } });
  }
};

const importRow = {
  mentors: async (tx: Tx, row: any) => {
    const user = await upsertUser(tx, row);
    await addRole(tx, user.id, RoleType.MENTOR);
    const data = { phone: row.phone, facebook: row.facebook, discord: row.discord };
    const current = await tx.mentorship.findFirst({ where: { mentorId: user.id } });
    if (current) await tx.mentorship.update({ where: { id: current.id }, data });
    else await tx.mentorship.create({ data: { ...data, mentorId: user.id } });
  },
  teams: async (tx: Tx, row: any) => {
    const ids: string[] = [];
    for (const mentorEmail of row.mentorEmail) {
      const found = await tx.mentorship.findFirst({ where: { mentor: { email: mentorEmail } } });
      if (!found) fail(`Chưa có mentor ${mentorEmail}, hãy nhập danh sách mentor trước`);
      ids.push(found!.id);
    }
    const found = await tx.topic.findFirst({ where: { title: row.topicTitle } });
    // link Google Drive phải ở dạng /preview mới hiện được trên web
    const filePath = row.topicLink.replace(/(drive\.google\.com\/file\/d\/[^/]+)\/view.*$/, '$1/preview');
    const topic = found
      ? await tx.topic.update({ where: { id: found.id }, data: { filePath } })
      : await tx.topic.create({ data: { title: row.topicTitle, filePath } });
    const data = { mentorshipId: ids[0], coMentorshipId: ids[1] ?? null, topicId: topic.id };
    await tx.team.upsert({ where: { group: row.group }, update: data, create: { ...data, group: row.group } });
  },
  candidates: async (tx: Tx, row: any) => {
    const user = await upsertUser(tx, row);
    await addRole(tx, user.id, RoleType.CANDIDATE);
    await saveCandidate(tx, user.id, row);
  },
};

const ROLLBACK = Symbol('rollback');

export const importText = async (type: ImportType, content: string, dryRun: boolean) => {
  const config = IMPORTS[type];
  if (!config || typeof content !== 'string') fail('Dữ liệu không hợp lệ');

  const errors: { line: number; message: string }[] = [];
  const rows: { line: number; data: any }[] = [];
  const seen = new Set<string>();
  content
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .forEach((raw, index) => {
      const line = index + 1;
      const value = raw.trim();
      // bỏ dòng trống, dòng ghi chú (#) và dòng tiêu đề
      if (!value || value.startsWith('#') || /^(ho_ten|nhom)\s*\|/i.test(value)) return;
      const cells = value.split('|').map((cell) => cell.trim());
      if (cells.length !== config.columns.length) {
        return errors.push({ line, message: `Cần ${config.columns.length} cột, đang có ${cells.length}` });
      }
      const parsed = config.schema.safeParse(Object.fromEntries(config.columns.map((c, i) => [c, cells[i]])));
      if (!parsed.success) return errors.push({ line, message: parsed.error.issues[0].message });
      const data = parsed.data as any;
      for (const key of [type === 'teams' ? 'group' : 'email', 'studentCode']) {
        if (data[key] === undefined) continue;
        const id = `${key}:${String(data[key]).toLowerCase()}`;
        if (seen.has(id)) return errors.push({ line, message: `Trùng với dòng trên: ${data[key]}` });
        seen.add(id);
      }
      rows.push({ line, data });
    });
  if (!rows.length && !errors.length) fail('File không có dòng dữ liệu nào');

  let created = 0;
  let updated = 0;
  try {
    await prisma.$transaction(
      async (tx) => {
        const client = tx as unknown as Tx;
        for (const { line, data } of rows) {
          const exists =
            type === 'teams'
              ? await client.team.findUnique({ where: { group: data.group } })
              : await client.user.findUnique({ where: { email: data.email } });
          try {
            await importRow[type](client, data);
            if (exists) updated++;
            else created++;
          } catch (error: any) {
            errors.push({ line, message: error instanceof ErrorWithStatus ? error.message : 'Không ghi được dòng này' });
            if (!(error instanceof ErrorWithStatus)) console.error(error);
          }
        }
        // xem trước hoặc có lỗi thì hủy toàn bộ
        if (dryRun || errors.length) throw ROLLBACK;
      },
      { timeout: 60_000 },
    );
  } catch (error) {
    if (error !== ROLLBACK) throw error;
  }

  return { created, updated, errors: errors.sort((a, b) => a.line - b.line), saved: !dryRun && !errors.length };
};

export const updateUser = async (adminId: string, userId: string, body: z.infer<typeof updateUserSchema>) => {
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!current) fail('Người dùng không tồn tại');
  const emailChanged = current!.email.toLowerCase() !== body.email;
  if (userId === adminId && (emailChanged || body.resetPassword)) {
    fail('Không thể tự đổi email hoặc đặt lại mật khẩu của chính mình');
  }
  if (emailChanged && (await prisma.user.findUnique({ where: { email: body.email } }))) {
    fail('Email này đã có người dùng');
  }
  // đổi email thì link/mật khẩu cũ không còn giá trị, người dùng kích hoạt lại
  const reset = emailChanged || body.resetPassword;

  await prisma.$transaction(async (tx) => {
    const client = tx as unknown as Tx;
    await client.user.update({
      where: { id: userId },
      data: { fullName: body.fullName, email: body.email, ...(reset ? { password: '' } : {}) },
    });
    if (body.candidate) await saveCandidate(client, userId, body.candidate);
  });

  if (reset) {
    await revokeSessions(userId);
    await Promise.all(['activateAccountToken', 'activateAccountCounter'].map((k) => redisClient.del(`${k}:${userId}`)));
  }
};
