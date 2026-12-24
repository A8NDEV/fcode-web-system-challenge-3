import { NextFunction, Request, Response } from 'express';
import { ParamsDictionary } from 'express-serve-static-core';
import { RoleType } from '~/constants/enums';
import { HTTP_STATUS } from '~/constants/httpStatus';
import { CreateSchedulePresent, SubmissionType } from '~/rules/requests/team.request';
import { ResponseClient } from '~/rules/response';
import { forbid } from '~/services/access.service';
import teamService from '~/services/team.service';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await teamService.getAll();
    return res.status(HTTP_STATUS.OK).json(
      new ResponseClient({
        result,
      }),
    );
  } catch (error) {
    return next(error);
  }
};
export const createSchedulePresentation = async (
  req: Request<ParamsDictionary, {}, CreateSchedulePresent>,
  res: Response,
  next: NextFunction,
) => {
  const userId = req.userId!;

  const { teamId, trialDate, officialDate } = req.body;
  console.log('teamId, trialDate, officialDate', teamId, trialDate, officialDate);
  try {
    const result = await teamService.createSchedulePresentation({
      userId,
      teamId,
      trialDate,
      officialDate,
    });
    return res
      .status(HTTP_STATUS.CREATED)
      .json(new ResponseClient({ message: 'Tạo lịch trình thuyết trình thành công!', result }));
  } catch (error) {
    return next(error);
  }
};
export const getSchedulePresentation = async (
  req: Request<ParamsDictionary, {}, {}>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await teamService.getSchedulePresentationAll();
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};
export const getSubmissionInTeam = async (
  req: Request<ParamsDictionary, {}, { teamId: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.userId!;
    const { teamId } = req.params;
    console.log('teamId', userId, teamId);
    const result = await teamService.getSubmissionInTeam(userId, teamId);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};
export const createSubmission = async (
  req: Request<ParamsDictionary, {}, SubmissionType>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.userId!;
    const { slideLink, taskAssignmentLink, productLinks, note } = req.body;
    const { teamId } = req.params;
    // console.log(
    //     "teamId, slideLink, taskAssignmentLink, productLinks, note",
    //     teamId,
    //     slideLink,
    //     taskAssignmentLink,
    //     productLinks,
    //     note,
    // );
    const result = await teamService.createSubmission({
      userId,
      teamId,
      slideLink,
      taskAssignmentLink,
      productLinks,
      note,
    });
    return res
      .status(HTTP_STATUS.CREATED)
      .json(new ResponseClient({ message: 'Đã gửi yêu cầu nộp sản phẩm thành công!', result }));
  } catch (error) {
    return next(error);
  }
};
export const getSchedulePresentationInTeam = async (
  req: Request<ParamsDictionary, {}, { teamId: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.userId!;
    const { teamId } = req.params;
    console.log('teamId', userId, teamId);

    const result = await teamService.getSchedulePresentation(userId, teamId);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};

export const getDetail = async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  try {
    const result = await teamService.getDetail(req.params.id, req.userId!, req.roles as RoleType[]);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};

export const getTeamByUserId = async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  const {
    roles,
    params: { id },
  } = req;
  try {
    if (id !== req.userId && !roles?.includes(RoleType.ADMIN)) forbid();
    const result = await teamService.getTeamByUserId(id, roles?.includes(RoleType.MENTOR));
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ result }));
  } catch (error) {
    return next(error);
  }
};

// export const create = async (req: Request, res: Response, next: NextFunction) => {
//     try {
//         const { mentorship_id, topic_id } = req.body as {
//             mentorship_id: string;
//             topic_id: string;
//         };
//         const created = await teamService.create({ mentorship_id, topic_id });
//         return res
//             .status(HTTP_STATUS.CREATED)
//             .json(new ResponseClient({ message: "Tạo team thành công!", result: { id: created.id } }));
//     } catch (error) {
//         return next(error);
//     }
// };

export const update = async (
  req: Request<{ id: string }, any, { note: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const { note } = req.body;
    const result = await teamService.update(id, { note }, req.userId!, req.roles as RoleType[]);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ message: 'Cập nhật thông tin thành công!', result }));
  } catch (error) {
    return next(error);
  }
};

export const deleteTeam = async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  try {
    await teamService.delete(req.params.id);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ message: 'Xóa team thành công!' }));
  } catch (error) {
    return next(error);
  }
};

export const assignMember = async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  try {
    const { candidate_id } = req.body as { candidate_id: string };
    await teamService.assignMember(req.params.id, candidate_id);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ message: 'Thêm thành viên vào team thành công!' }));
  } catch (error) {
    return next(error);
  }
};

export const setLeader = async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  try {
    const { candidate_id } = req.body as { candidate_id: string };
    await teamService.setLeader(req.userId!, req.params.id, candidate_id);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ message: 'Cập nhật leader thành công!' }));
  } catch (error) {
    return next(error);
  }
};
export const getTeamsByMentor = async (req: Request, res: Response, next: NextFunction) => {
  console.log('req.userId', req.userId);
  const { userId } = req;
  try {
    await teamService.getTeamByUserId(userId!);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ message: 'Lấy danh sách thành viên thành công!' }));
  } catch (error) {
    return next(error);
  }
};
export const changeName = async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  const { name } = req.body;
  const { userId } = req;
  try {
    const result = await teamService.changeName(userId!, req.params.id, name);
    return res.status(HTTP_STATUS.OK).json(new ResponseClient({ message: 'Cập nhật tên nhóm thành công!', result }));
  } catch (error) {
    return next(error);
  }
};
