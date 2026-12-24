import { NextFunction, Request, Response } from 'express';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { ErrorWithStatus } from '~/rules/error';
import { ResponseClient } from '~/rules/response';
// đây là hàm xử lý lỗi (tất cả lỗi sẽ được truyền vô đây để xử lý)
export const defaultErrorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof ErrorWithStatus) {
    const { status, ...errs } = err;
    return res.status(status).json(new ResponseClient({ status: false, ...errs }));
  }
  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({ status: false, message: 'Liên kết không hợp lệ hoặc đã hết hạn!' });
  }
  // lỗi hệ thống: chỉ ghi log, không gửi chi tiết cho người dùng
  if (!err?.status || err.status >= 500) console.error(err);
  const status = err?.status >= 400 && err.status < 500 ? err.status : HTTP_STATUS.INTERNAL_SERVER_ERROR;
  return res.status(status).json({ status: false, message: 'Đã có lỗi xảy ra' });
};
