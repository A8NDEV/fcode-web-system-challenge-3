import { driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import LocalStorage from '~/utils/localstorage';

const step = (element: string, title: string, description: string): DriveStep => ({
  element,
  popover: { title, description, side: 'bottom', align: 'start' },
});

const STEPS = [
  step('#topic', 'Đề tài của nhóm', 'Bấm vào để xem đề tài nhóm bạn thực hiện trong Challenge Vòng 3.'),
  step('#members', 'Thành viên trong nhóm', 'Chủ động liên hệ các thành viên trong nhóm của bạn.'),
  step('#mentor', 'Mentor', 'Thông tin liên hệ mentor của nhóm.'),
  step('#timeline', 'Lịch trình Challenge Vòng 3', 'Theo dõi các mốc thời gian quan trọng.'),
  step('#presents', 'Lịch thuyết trình', 'Trưởng nhóm đăng ký khung giờ thuyết trình tại đây.'),
  step('#submissions', 'Sản phẩm', 'Trưởng nhóm nộp sản phẩm của nhóm tại đây.'),
  step('#menu-button', 'Menu', 'Mở menu để nộp sản phẩm và đăng ký lịch thuyết trình (khi được mở).'),
];

// bỏ qua nút đang tắt hoặc đang ẩn (ví dụ menu trên điện thoại)
const isVisible = ({ element }: DriveStep) => !!document.querySelector(element as string)?.getClientRects().length;

const run = () => {
  const driverObj = driver({
    showProgress: true,
    progressText: '{{current}}/{{total}}',
    nextBtnText: 'Tiếp',
    prevBtnText: 'Lại',
    doneBtnText: 'Xong',
    steps: STEPS.filter(isVisible),
    onDestroyStarted: () => {
      if (!driverObj.hasNextStep() || confirm('Bạn có chắc chắn muốn thoát hướng dẫn không?')) {
        driverObj.destroy();
      }
    },
  });
  driverObj.drive();
};

// Trả về hàm hủy, để rời trang trước khi bắt đầu thì không chạy và không tính là đã xem
const startTour = () => {
  let tries = 0;
  const timer = window.setInterval(() => {
    if (LocalStorage.getItem('isInstruction') === 'true' || ++tries > 20) return window.clearInterval(timer);
    // chỉ bắt đầu khi trang chủ của ứng viên đã hiện đủ
    if (!document.querySelector('#mentor') || !document.querySelector('#timeline')) return;
    window.clearInterval(timer);
    run();
    LocalStorage.setItem('isInstruction', 'true');
  }, 500);
  return () => window.clearInterval(timer);
};
export default startTour;
