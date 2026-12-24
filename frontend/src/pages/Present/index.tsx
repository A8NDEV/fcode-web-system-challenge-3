import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import TeamApi from '~/api-requests/team.requests';
import Loading from '~/components/Loading';
import useAuth from '~/hooks/useAuth';
import useSettings from '~/hooks/useSettings';
import FormRegisterPresent from './FormRegisterPresent';
import Notification from './Notification';
import SchedulePresent from './SchedulePresent';

const PresentPage = () => {
  const { user } = useAuth();
  const { data: settings } = useSettings();
  const [isReload, setIsReload] = useState(false);
  const teamId = user?.candidate?.teamId;

  const { data: scheduleData, isLoading } = useQuery({
    queryKey: ['schedulePresentation', teamId],
    queryFn: async () => {
      if (!teamId) return null;
      const res = await TeamApi.getSchedulePresentationInTeam(teamId);
      return res;
    },
    enabled: !!teamId,
  });

  if (isLoading || !settings) return <Loading />;
  if (!settings.SCHEDULE_PRESENT) {
    return <p className="text-center text-lg font-medium">Đăng ký lịch thuyết trình đang đóng.</p>;
  }

  const hasRegistered = scheduleData?.result;
  return (
    <>
      {/* <section className="mb-6 sm:mb-8">
                <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Đăng ký thời gian thuyết trình</h1>
                <span className="mt-2 block text-sm text-gray-600">
                    Chọn thời gian phù hợp để tham gia buổi thuyết trình thử và thuyết trình chính thức của Challenge 3.
                </span>
            </section> */}

      {hasRegistered ? (
        <SchedulePresent data={scheduleData.result} />
      ) : (
        <>
          <Notification />
          <FormRegisterPresent isReload={isReload} setIsReload={setIsReload} />
        </>
      )}
    </>
  );
};

export default PresentPage;
