import { io } from 'socket.io-client';
import LocalStorage from './localstorage';
import Notification from './notification';

export const socket = io(import.meta.env.VITE_API_BACKEND, {
  autoConnect: false,
  auth: (cb) => cb({ token: LocalStorage.getItem('access_token') }),
});

socket.on('connect_error', () => {
  Notification.error({ text: 'Mất kết nối chấm điểm, điểm chưa được lưu. Hãy đăng nhập lại!' });
});
