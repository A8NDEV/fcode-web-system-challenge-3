import { useQuery } from '@tanstack/react-query';
import { privateApi } from '~/utils/axiosInstance';

export type Feature = 'SUBMISSION' | 'CHOICE_LEADER' | 'SCHEDULE_PRESENT';
export type Settings = Record<Feature, boolean>;

const useSettings = () =>
  useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await privateApi.get<{ result: Settings }>('/settings')).data.result,
  });

export default useSettings;
