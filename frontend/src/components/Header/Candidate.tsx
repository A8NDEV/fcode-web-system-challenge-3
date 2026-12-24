import { Presentation, Send } from 'lucide-react';
import { useLocation } from 'react-router';
import useSettings from '~/hooks/useSettings';
import Helper from '~/utils/helper';
import { NavLink } from './NavLink';

const CandidateHeader = () => {
  const location = useLocation();
  const { data: settings } = useSettings();
  return (
    <>
      {settings?.SCHEDULE_PRESENT && (
        <li id="presents">
          <NavLink
            url="/presents"
            name="Lịch thuyết trình"
            Icon={Presentation}
            active={Helper.isActive(location.pathname, '/presents')}
          />
        </li>
      )}
      <li id="submissions">
        <NavLink
          url="/submissions"
          name="Sản phẩm"
          Icon={Send}
          active={Helper.isActive(location.pathname, '/submissions')}
        />
      </li>
    </>
  );
};

export default CandidateHeader;
