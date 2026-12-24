import { NextFunction, Request, Response } from 'express';
import redisClient from '~/configs/redis';
import { authenticate } from '~/services/access.service';
import { RoleType, TokenType } from '~/constants/enums';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { ErrorWithStatus } from '~/rules/error';
import Helpers from '~/utils/helpers';
import AlgoJwt from '~/utils/jwt';

export const auth = async (req: Request, res: Response, next: NextFunction) => {
  const token = Helpers.getTokenFromHeader(req);

  if (!token) {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      message: 'Vui lòng đăng nhập để tiếp tục!',
    });
  }

  try {
    const { userId, roles } = await authenticate(token);
    req.userId = userId;
    req.roles = roles;
    next();
  } catch (error) {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn!',
    });
  }
};
export const verifyToken =
  (type: TokenType) => async (req: Request<{ token: string }>, res: Response, next: NextFunction) => {
    const token = req.cookies[`${type === TokenType.AccessToken ? 'access' : 'refresh'}_token`];
    if (!token) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json(
        new ErrorWithStatus({
          status: HTTP_STATUS.UNAUTHORIZED,
          message: 'Vui lòng đăng nhập để tiếp tục!',
        }),
      );
    }
    try {
      const payload = await AlgoJwt.verifyToken({ token });
      if (payload.type !== type) {
        throw new ErrorWithStatus({
          status: HTTP_STATUS.UNAUTHORIZED,
          message: 'Token không chính xác!',
        });
      }
      req.userId = payload.userId;
      if (payload.role) {
        req.roles = [payload.role];
      } else {
        req.roles = payload.roles;
      }

      next();
    } catch (error) {
      next(error);
    }
  };

export const verifyTokenActiveAccount = async (req: Request<{ token: string }>, res: Response, next: NextFunction) => {
  const { token } = req.params;
  try {
    const payload = await AlgoJwt.verifyToken({ token });
    if (payload.type !== TokenType.ActivateAccount) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNAUTHORIZED,
        message: 'Token không chính xác!',
      });
    }
    req.userId = payload.userId;
    next();
  } catch (error) {
    next(error);
  }
};
export const isRole = (roles: RoleType[]) => async (req: Request, res: Response, next: NextFunction) => {
  const userRoles = req.roles || [];
  const hasPermission = roles.some((role) => userRoles.includes(role));

  if (hasPermission) {
    next();
  } else {
    return res.status(HTTP_STATUS.FORBIDDEN).json({
      message: 'Bạn không có quyền để thao tác!',
    });
  }
};

export const isExsitedTokenInRedis = async (req: Request, res: Response, next: NextFunction) => {
  const { userId } = req;

  // chỉ link mới nhất dùng được
  const latest = await redisClient.get(`activateAccountToken:${userId}`);
  if (!latest || latest !== req.params.token) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.BAD_REQUEST,
      message: 'Token kích hoạt tài khoản không hợp lệ hoặc đã hết hạn!',
    });
  } else {
    req.userId = userId;
    next();
  }
};

// Chống dò mật khẩu: tối đa 10 lần sai / 15 phút cho mỗi email từ một địa chỉ IP
export const limitLogin = async (req: Request, res: Response, next: NextFunction) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const key = `loginAttempt:${email}:${req.headers['x-real-ip'] || req.ip}`;
  const attempts = await redisClient.incr(key);
  if (attempts === 1) await redisClient.expire(key, 15 * 60);
  if (attempts > 10) {
    return res.status(429).json({ message: 'Bạn thử quá nhiều lần, vui lòng đợi 15 phút!' });
  }
  res.on('finish', () => {
    if (res.statusCode < 400) redisClient.del(key).catch(console.error);
  });
  next();
};
