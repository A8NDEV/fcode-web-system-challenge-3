import { MoveRight } from 'lucide-react';
import { Badge } from '~/components/ui/badge';
import Helper from '~/utils/helper';

const Timeline = () => {
  const timelineData = [
    {
      startDate: '2026-12-23T00:00:00Z',
      endDate: '2026-12-23T23:59:59Z',
      description: 'Thông báo mentor và danh sách nhóm.',
    },
    {
      startDate: '2026-12-26T00:00:00Z',
      endDate: '2026-12-26T23:59:59Z',
      description: 'Thông báo đề tài và thể lệ.',
    },
    {
      startDate: '2026-12-26T00:00:00Z',
      endDate: '2027-01-20T23:59:59Z',
      description: 'Thời gian thí sinh thực hiện sản phẩm.',
    },
    {
      startDate: '2026-12-30T00:00:00Z',
      endDate: '2026-12-30T23:59:59Z',
      description: 'Mở form đăng ký thuyết trình thử và chính thức.',
    },
    {
      startDate: '2027-01-13T00:00:00Z',
      endDate: '2027-01-13T23:59:59Z',
      description: 'Hạn nộp sản phẩm lần 1.',
    },
    {
      startDate: '2027-01-16T00:00:00Z',
      endDate: '2027-01-17T23:59:59Z',
      description: 'Thời gian thuyết trình thử.',
    },
    {
      startDate: '2027-01-20T00:00:00Z',
      endDate: '2027-01-20T23:59:59Z',
      description: 'Hạn nộp sản phẩm lần 2 (bản hoàn chỉnh).',
    },
    {
      startDate: '2027-01-24T00:00:00Z',
      endDate: '2027-01-25T23:59:59Z',
      description: 'Thời gian thuyết trình chính thức.',
    },
    {
      startDate: '2027-01-26T00:00:00Z',
      endDate: '2027-01-26T23:59:59Z',
      description: 'Gửi mail kết quả hoàn thành Vòng 3.',
    },
  ];

  return (
    <section className="col-span-1" id="timeline">
      <div className="overflow-hidden rounded-lg border border-gray-200/70 bg-white">
        <div className="border-b border-gray-200/70 bg-linear-to-r from-gray-50/80 to-white px-5 py-4 sm:px-8 sm:py-5">
          <h2 className="text-base font-semibold tracking-tight text-gray-900 sm:text-lg">Timeline</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-gray-500 sm:text-sm">
            Lịch trình thực hiện Challenge Vòng 3. Timeline cũng có thể thay đổi, chúng tôi sẽ thông báo trên Discord.
          </p>
        </div>
        <div className="m-1 px-5 py-6 sm:px-8 sm:py-8">
          <div className="relative mt-2 space-y-8">
            <div className="bg-primary/20 absolute top-5 bottom-5 left-[15px] w-0.5" />

            {timelineData.map((item, index) => (
              <div key={index} className="relative flex gap-5">
                <Dot number={index + 1} active={Helper.isInRangeDate(new Date(), item.startDate, item.endDate)} />

                {/* Content */}
                <Content {...item} active={Helper.isInRangeDate(new Date(), item.startDate, item.endDate)} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
const Dot = ({ number, active = false }: { number: number; active?: boolean }) => (
  <div className="relative flex-shrink-0">
    {active && (
      <Badge
        variant="default"
        className="absolute -top-8 -left-4 animate-pulse bg-linear-to-r from-yellow-500 to-orange-500 px-1.5 text-[10px] font-semibold text-white shadow-xs max-sm:p-1 sm:-left-6 sm:text-xs"
      >
        Đang diễn ra
      </Badge>
    )}
    <div className="relative flex flex-col justify-center">
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold shadow-xs transition-all ${
          active
            ? 'bg-linear-to-br from-yellow-400 to-orange-500 text-white shadow-xs ring-4 ring-yellow-400/30'
            : 'bg-gray-200 text-gray-600'
        }`}
      >
        {number}
      </div>
    </div>
  </div>
);
const Content = ({
  startDate,
  endDate,
  description,
  active = false,
}: {
  startDate: string;
  endDate: string;
  description: string;
  active?: boolean;
}) => (
  <div className="flex-1 pb-1">
    <div
      className={`rounded-lg border p-4 transition-all ${
        active
          ? 'border-yellow-200 bg-linear-to-br from-yellow-50/80 to-orange-50/50 shadow-xs'
          : 'animate__backInRight animate__animated border-gray-200/60 bg-gray-50/50'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <BadgeTime date={startDate} active={active} />
        <MoveRight className={active ? 'text-yellow-500' : 'text-gray-400'} size={16} />
        <BadgeTime date={endDate} active={active} />
      </div>
      <p className={`mt-2.5 text-sm leading-relaxed ${active ? `font-medium text-gray-900` : `text-gray-600`}`}>
        {description}
      </p>
    </div>
  </div>
);
export const BadgeTime = ({ date, active }: { date: string; active: boolean }) => (
  <span
    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
      active
        ? `bg-linear-to-r from-yellow-100 to-orange-100 text-yellow-700 ring-1 ring-yellow-200`
        : `bg-gray-100 text-gray-600`
    }`}
  >
    {Helper.formatDate(date)}
  </span>
);
export default Timeline;
