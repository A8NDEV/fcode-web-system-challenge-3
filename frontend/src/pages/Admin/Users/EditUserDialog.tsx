import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import type { AdminUserType } from '~/types/admin.types';
import { privateApi } from '~/utils/axiosInstance';
import Notification from '~/utils/notification';

const CANDIDATE_FIELDS = [
  ['studentCode', 'MSSV'],
  ['phone', 'Số điện thoại'],
  ['major', 'Ngành'],
  ['semester', 'Học kỳ'],
  ['group', 'Số nhóm (để trống nếu chưa xếp)'],
] as const;

const initialForm = (user: AdminUserType) => ({
  fullName: user.fullName,
  email: user.email,
  studentCode: user.candidate?.studentCode ?? '',
  phone: user.candidate?.phone ?? '',
  major: user.candidate?.major ?? '',
  semester: user.candidate?.semester ?? '',
  group: String(user.candidate?.team?.group ?? ''),
});

const EditUserDialog = ({ user }: { user: AdminUserType }) => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => initialForm(user));
  const [resetPassword, setResetPassword] = useState(false);
  const isCandidate = !!user.candidate || user.roles.includes('CANDIDATE');

  const mutation = useMutation({
    mutationFn: () => {
      const { fullName, email, ...candidate } = form;
      return privateApi.patch(`/admin/users/${user.id}`, {
        fullName,
        email,
        resetPassword,
        candidate: isCandidate ? candidate : undefined,
      });
    },
    onSuccess: () => {
      Notification.success({ text: 'Đã cập nhật người dùng!' });
      setOpen(false);
      queryClient.invalidateQueries();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      Notification.error({ text: error.response?.data?.message || 'Cập nhật thất bại!' });
    },
  });

  const field = (key: keyof typeof form, label: string, type = 'text') => (
    <div key={key} className="grid gap-1.5">
      <Label htmlFor={`${user.id}-${key}`}>{label}</Label>
      <Input
        id={`${user.id}-${key}`}
        type={type}
        value={form[key]}
        required={key !== 'group'}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </div>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setForm(initialForm(user));
          setResetPassword(false);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Sửa ${user.fullName}`}>
          Sửa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <DialogHeader>
            <DialogTitle>Sửa thông tin</DialogTitle>
            <DialogDescription>Đổi email thì người dùng phải kích hoạt lại và đặt mật khẩu mới.</DialogDescription>
          </DialogHeader>
          {field('fullName', 'Họ và tên')}
          {field('email', 'Email', 'email')}
          {isCandidate && CANDIDATE_FIELDS.map(([key, label]) => field(key, label))}
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={resetPassword} onCheckedChange={(value) => setResetPassword(value === true)} />
            Đặt lại mật khẩu (người dùng quên mật khẩu)
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Đang lưu...' : 'Lưu'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditUserDialog;
