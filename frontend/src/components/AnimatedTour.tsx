import { driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import type { RoleType } from '~/types/user.types';
import LocalStorage from '~/utils/localstorage';

const step = (element: string, title: string, description: string): DriveStep => ({
  element,
  popover: { title, description, side: 'bottom', align: 'start' },
});

const tag = (name: string) => `[data-tour="${name}"]`;

const teams = step('#teams', 'Danh sách nhóm', 'Xem tất cả các nhóm và đề tài.');
const roleSwitch = step(tag('role-switch'), 'Đổi quyền', 'Bạn có nhiều vai trò thì chuyển qua lại tại đây.');
const menu = (description: string) => step('#menu-button', 'Menu', description);

// ready: phần tử cho biết trang đã tải xong dữ liệu
const TOURS: Partial<Record<RoleType, { key: string; ready: string[]; steps: DriveStep[] }>> = {
  CANDIDATE: {
    key: 'isInstruction',
    ready: ['#mentor', '#timeline'],
    steps: [
      step('#topic', 'Đề tài của nhóm', 'Bấm vào để xem đề tài nhóm bạn thực hiện trong Challenge Vòng 3.'),
      step('#members', 'Thành viên trong nhóm', 'Chủ động liên hệ các thành viên trong nhóm của bạn.'),
      step('#mentor', 'Mentor', 'Thông tin liên hệ mentor của nhóm.'),
      step('#timeline', 'Lịch trình Challenge Vòng 3', 'Theo dõi các mốc thời gian quan trọng.'),
      step('#presents', 'Lịch thuyết trình', 'Trưởng nhóm đăng ký khung giờ thuyết trình tại đây.'),
      step('#submissions', 'Sản phẩm', 'Trưởng nhóm nộp sản phẩm của nhóm tại đây.'),
      menu('Mở menu để nộp sản phẩm và đăng ký lịch thuyết trình (khi được mở).'),
    ],
  },
  MENTOR: {
    key: 'isInstruction_MENTOR',
    ready: [tag('mentor-teams'), '#timeline'],
    steps: [
      step(tag('mentor-notes'), 'Lưu ý cho mentor', 'Đọc kỹ các lưu ý trước khi theo dõi và chấm điểm.'),
      step('#topic', 'Đề tài của nhóm', 'Xem đề tài nhóm bạn phụ trách.'),
      step(tag('choose-leader'), 'Chọn trưởng nhóm', 'Nhóm bầu xong thì bạn chọn trưởng nhóm tại đây.'),
      step(tag('team-note'), 'Ghi chú nhóm', 'Ghi lại nhận xét về nhóm, ứng viên không nhìn thấy.'),
      step(
        tag('mentor-table'),
        'Thành viên và điểm',
        'Ứng viên đã đăng nhập lần đầu sẽ có nút "Đánh giá" để bạn chấm điểm.',
      ),
      step('#timeline', 'Lịch trình', 'Theo dõi các mốc thời gian của Challenge Vòng 3.'),
      teams,
      roleSwitch,
      menu('Mở menu để xem danh sách nhóm và đổi quyền.'),
    ],
  },
  JUDGE: {
    key: 'isInstruction_JUDGE',
    ready: [tag('judge-rooms')],
    steps: [
      step(tag('judge-rooms'), 'Danh sách chấm', 'Các phòng và nhóm bạn được phân công chấm.'),
      step(tag('judge-room'), 'Phòng', 'Phòng chấm và đợt thuyết trình: thử hoặc chính thức.'),
      step(tag('judge-time'), 'Thời gian', 'Giờ bắt đầu của từng phòng.'),
      step(tag('judge-meet'), 'Google Meet', 'Phòng thử online có đường link họp ở cột này.'),
      step(tag('judge-action'), 'Chấm điểm', 'Ở phòng chính thức, bấm "Chi tiết" để chấm điểm.'),
      teams,
      roleSwitch,
      menu('Mở menu để xem danh sách nhóm và đổi quyền.'),
    ],
  },
};

// bỏ qua nút đang tắt hoặc đang ẩn (ví dụ menu trên điện thoại)
const isVisible = ({ element }: DriveStep) => !!document.querySelector(element as string)?.getClientRects().length;

const run = (steps: DriveStep[]) => {
  const driverObj = driver({
    showProgress: true,
    progressText: '{{current}}/{{total}}',
    nextBtnText: 'Tiếp',
    prevBtnText: 'Lại',
    doneBtnText: 'Xong',
    steps: steps.filter(isVisible),
    onDestroyStarted: () => {
      if (!driverObj.hasNextStep() || confirm('Bạn có chắc chắn muốn thoát hướng dẫn không?')) {
        driverObj.destroy();
      }
    },
  });
  driverObj.drive();
};

export const hasTour = (role: RoleType) => !!TOURS[role];

export const resetTour = (role: RoleType) => {
  const tour = TOURS[role];
  if (tour) LocalStorage.removeItem(tour.key);
};

// Trả về hàm hủy, để rời trang trước khi bắt đầu thì không chạy và không tính là đã xem
const startTour = (role: RoleType) => {
  const tour = TOURS[role];
  if (!tour) return;
  let tries = 0;
  const timer = window.setInterval(() => {
    if (LocalStorage.getItem(tour.key) === 'true' || ++tries > 20) return window.clearInterval(timer);
    if (!tour.ready.every((selector) => document.querySelector(selector))) return;
    window.clearInterval(timer);
    run(tour.steps);
    LocalStorage.setItem(tour.key, 'true');
  }, 500);
  return () => window.clearInterval(timer);
};
export default startTour;
