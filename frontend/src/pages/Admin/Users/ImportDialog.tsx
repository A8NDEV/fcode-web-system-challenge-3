import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { useState } from 'react';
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
import { Textarea } from '~/components/ui/textarea';
import { privateApi } from '~/utils/axiosInstance';
import Notification from '~/utils/notification';

const TYPES = {
  mentors: {
    label: '1. Mentor',
    header: 'ho_ten|email|sdt|facebook|discord',
    sample: 'Trần Thị B|mentorb@gmail.com|0907654321|https://facebook.com/b|bbb',
  },
  teams: {
    label: '2. Nhóm và đề',
    header: 'nhom|email_mentor|ten_de|link_de',
    sample: '1|mentorb@gmail.com,mentorc@gmail.com|Quản lý thư viện|https://drive.google.com/file/d/ID_FILE/view',
  },
  candidates: {
    label: '3. Ứng viên',
    header: 'ho_ten|email|mssv|sdt|nganh|hoc_ky|nhom',
    sample: 'Nguyễn Văn A|a@gmail.com|SE210001|0901234567|Software Engineering|CN1|1',
  },
};
type ImportType = keyof typeof TYPES;
type ImportResult = { created: number; updated: number; saved: boolean; errors: { line: number; message: string }[] };

const ImportDialog = () => {
  const queryClient = useQueryClient();
  const [type, setType] = useState<ImportType>('mentors');
  const [content, setContent] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const mutation = useMutation({
    mutationFn: async (dryRun: boolean) =>
      (await privateApi.post<{ result: ImportResult }>('/admin/import', { type, content, dryRun })).data.result,
    onSuccess: (data) => {
      setResult(data);
      if (!data.saved) return;
      Notification.success({ text: `Đã thêm ${data.created}, cập nhật ${data.updated}` });
      queryClient.invalidateQueries();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      Notification.error({ text: error.response?.data?.message || 'Nhập file thất bại!' });
    },
  });

  const change = (next: string) => {
    setContent(next);
    setResult(null);
  };

  const downloadTemplate = () => {
    const { header, sample } = TYPES[type];
    const url = URL.createObjectURL(new Blob([`${header}\n${sample}\n`], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `mau_${type}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Nhập từ file</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nhập dữ liệu từ file .txt</DialogTitle>
          <DialogDescription>
            Nhập theo thứ tự 1, 2, 3. Mỗi người một dòng, các cột cách nhau bằng dấu |. Email đã có sẽ được cập nhật.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TYPES) as ImportType[]).map((key) => (
            <Button
              key={key}
              variant={key === type ? 'default' : 'outline'}
              aria-pressed={key === type}
              onClick={() => {
                setType(key);
                change('');
              }}
            >
              {TYPES[key].label}
            </Button>
          ))}
        </div>
        <pre className="overflow-x-auto rounded-md bg-gray-50 p-3 text-xs text-gray-700">
          {TYPES[type].header}
          {'\n'}
          {TYPES[type].sample}
        </pre>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            key={type}
            type="file"
            accept=".txt,text/plain"
            aria-label="Chọn file .txt"
            className="max-w-xs"
            onChange={async (e) => change((await e.target.files?.[0]?.text()) ?? '')}
          />
          <Button variant="outline" onClick={downloadTemplate}>
            Tải file mẫu
          </Button>
        </div>
        <Textarea
          rows={8}
          aria-label="Nội dung"
          placeholder="Hoặc dán nội dung vào đây"
          value={content}
          onChange={(e) => change(e.target.value)}
          className="font-mono text-xs whitespace-pre"
        />
        {result && (
          <div role="status" className="text-sm">
            <p className="font-semibold">
              {result.saved ? 'Đã lưu' : 'Xem trước'}: thêm mới {result.created}, cập nhật {result.updated}, lỗi{' '}
              {result.errors.length}
            </p>
            <ul className="mt-1 max-h-40 overflow-y-auto text-red-600">
              {result.errors.map((error) => (
                <li key={`${error.line}-${error.message}`}>
                  Dòng {error.line}: {error.message}
                </li>
              ))}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={!content.trim() || mutation.isPending} onClick={() => mutation.mutate(true)}>
            Xem trước
          </Button>
          <Button
            disabled={!result || result.saved || result.errors.length > 0 || mutation.isPending}
            onClick={() => mutation.mutate(false)}
          >
            Lưu vào hệ thống
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportDialog;
