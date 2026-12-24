import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { Button } from '~/components/ui/button';
import useSettings, { type Feature } from '~/hooks/useSettings';
import { privateApi } from '~/utils/axiosInstance';
import Notification from '~/utils/notification';

const FEATURES: { key: Feature; name: string; description: string }[] = [
  { key: 'SUBMISSION', name: 'Nộp sản phẩm', description: 'Trưởng nhóm nộp slide, bảng phân công và sản phẩm.' },
  { key: 'CHOICE_LEADER', name: 'Chọn trưởng nhóm', description: 'Mentor chọn trưởng nhóm cho nhóm mình phụ trách.' },
  { key: 'SCHEDULE_PRESENT', name: 'Đăng ký lịch thuyết trình', description: 'Trưởng nhóm đăng ký khung giờ.' },
];

const AdminSettingsPage = () => {
  const queryClient = useQueryClient();
  const { data: settings } = useSettings();
  const mutation = useMutation({
    mutationFn: (body: { key: Feature; enabled: boolean }) => privateApi.patch('/settings', body),
    onSuccess: () => {
      Notification.success({ text: 'Đã lưu cài đặt!' });
      return queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      Notification.error({ text: error.response?.data?.message || 'Lưu cài đặt thất bại!' });
    },
  });

  return (
    <div className="container mx-auto py-6">
      <h1 className="text-3xl font-bold text-gray-900">Cài đặt chức năng</h1>
      <p className="mt-2 mb-6 text-sm text-gray-600">Mở hoặc đóng chức năng theo từng giai đoạn</p>
      <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
        {FEATURES.map(({ key, name, description }) => {
          const enabled = !!settings?.[key];
          return (
            <li key={key} className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-semibold text-gray-900">{name}</p>
                <p className="text-sm text-gray-600">{description}</p>
              </div>
              <Button
                role="switch"
                aria-checked={enabled}
                aria-label={name}
                variant={enabled ? 'default' : 'outline'}
                className="w-24 shrink-0"
                disabled={!settings || mutation.isPending}
                onClick={() => mutation.mutate({ key, enabled: !enabled })}
              >
                {enabled ? 'Đang mở' : 'Đang đóng'}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default AdminSettingsPage;
