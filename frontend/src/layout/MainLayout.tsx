import { useEffect, useLayoutEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { Toaster } from 'sonner';
import startTour from '~/components/AnimatedTour';
import ErrorBoundary from '~/components/ErrorBoundary';
import Footer from '~/components/Footer';
import Header from '~/components/Header';
import ScrollToTop from '~/components/ScrollToTop';
import useAuth from '~/hooks/useAuth';
import type { RoleType } from '~/types/user.types';
import LocalStorage from '~/utils/localstorage';

const MainLayout = () => {
  const { isLoading, isLogin, user, getUserInfo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    const checkAuth = async () => {
      const isLoginLocal = LocalStorage.getItem('login');

      if (isLoginLocal && !isLoading) {
        try {
          await getUserInfo();
        } catch {
          LocalStorage.removeItem('login');
          navigate('/login');
        }
      } else if (!isLoginLocal && location.pathname !== '/login' && !location.pathname.startsWith('/active/token/')) {
        navigate('/login');
      }
    };

    checkAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, location.pathname]);

  useLayoutEffect(() => {
    if (location.pathname !== '/' || !isLogin) return;
    // cùng cách chọn vai trò với trang chủ
    const stored = LocalStorage.getItem('role') as RoleType;
    return startTour(user.roles.includes(stored) ? stored : user.roles[0]);
  }, [isLogin, user.roles, location.pathname]);

  ScrollToTop();

  return (
    <>
      <section className="flex min-h-screen flex-col justify-between bg-linear-to-b from-gray-100/50 to-white px-4 xl:px-6">
        <section>
          <Header />
          <section className="mx-auto my-8 max-w-7xl sm:my-12">
            <ErrorBoundary key={location.pathname}>
              <Outlet />
            </ErrorBoundary>
          </section>
        </section>
        <Footer />
        <Toaster
          expand={true}
          richColors
          position="top-center"
          visibleToasts={5}
          theme="system"
          toastOptions={{ duration: 4000, closeButton: true }}
        />
      </section>
    </>
  );
};

export default MainLayout;
