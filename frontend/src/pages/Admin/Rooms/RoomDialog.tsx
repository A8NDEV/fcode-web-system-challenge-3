import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { useState } from 'react';
import AdminApi from '~/api-requests/admin.requests';
import { Button } from '~/components/ui/button';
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
import type { AdminRoomType } from '~/types/admin.types';
import { privateApi } from '~/utils/axiosInstance';
import Notification from '~/utils/notification';

const selectClass = 'border-input h-9 w-full rounded-md border bg-white px-3 text-sm';

const initialForm = (room?: AdminRoomType) => ({
  teamId: room?.team?.id ?? '',
  roomNumber: room?.roomNumber ?? '',
  presentPhase: room?.presentPhase ?? 'OFFICIAL',
  modePresent: room?.modePresent ?? 'OFFLINE',
  startTime: room?.startTime.slice(0, 16) ?? '',
  endTime: room?.endTime.slice(0, 16) ?? '',
});

const RoomDialog = ({ room }: { room?: AdminRoomType }) => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => initialForm(room));
  const id = room?.id ?? 'new';

  const { data: teams } = useQuery({
    queryKey: ['admin', 'teams'],
    queryFn: async () => (await AdminApi.getAllTeams()).result,
    enabled: open,
  });

  const mutation = useMutation({
    mutationFn: () => (room ? privateApi.patch(`/admin/rooms/${room.id}`, form) : privateApi.post('/admin/rooms', form)),
    onSuccess: () => {
      Notification.success({ text: room ? 'Đã cập nhật phòng!' : 'Đã tạo phòng!' });
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      Notification.error({ text: error.response?.data?.message || 'Lưu phòng thất bại!' });
    },
  });

  const set = (values: Partial<typeof form>) => setForm((current) => ({ ...current, ...values }));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setForm(initialForm(room));
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant={room ? 'outline' : 'default'}>
          {room ? 'Sửa' : 'Tạo phòng'}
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
            <DialogTitle>{room ? 'Sửa phòng chấm' : 'Tạo phòng chấm'}</DialogTitle>
            <DialogDescription>Tạo xong thì thêm giám khảo vào phòng.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-team`}>Nhóm</Label>
            <select
              id={`${id}-team`}
              className={selectClass}
              required
              value={form.teamId}
              onChange={(e) => set({ teamId: e.target.value })}
            >
              <option value="">Chọn nhóm</option>
              {teams?.map((team) => (
                <option key={team.id} value={team.id}>
                  Nhóm {team.group}
                  {team.name ? ` - ${team.name}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-room`}>Tên phòng</Label>
            <Input
              id={`${id}-room`}
              required
              maxLength={255}
              placeholder="Phòng 201"
              value={form.roomNumber}
              onChange={(e) => set({ roomNumber: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-phase`}>Đợt thuyết trình</Label>
              <select
                id={`${id}-phase`}
                className={selectClass}
                value={form.presentPhase}
                onChange={(e) =>
                  set({ presentPhase: e.target.value, modePresent: e.target.value === 'TRIAL' ? 'ONLINE' : 'OFFLINE' })
                }
              >
                <option value="TRIAL">Thử</option>
                <option value="OFFICIAL">Chính thức</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-mode`}>Hình thức</Label>
              <select
                id={`${id}-mode`}
                className={selectClass}
                value={form.modePresent}
                onChange={(e) => set({ modePresent: e.target.value })}
              >
                <option value="OFFLINE">Offline (bảng điểm chính thức)</option>
                <option value="ONLINE">Online (bảng điểm thi thử)</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-start`}>Bắt đầu</Label>
              <Input
                id={`${id}-start`}
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => set({ startTime: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-end`}>Kết thúc</Label>
              <Input
                id={`${id}-end`}
                type="datetime-local"
                required
                min={form.startTime}
                value={form.endTime}
                onChange={(e) => set({ endTime: e.target.value })}
              />
            </div>
          </div>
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

export default RoomDialog;
