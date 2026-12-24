import { Component, type ReactNode } from 'react';
import { Button } from '~/components/ui/button';

// Một trang bị lỗi thì chỉ phần đó báo lỗi, không làm trắng cả web
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-5 py-10 text-center">
        <p className="font-semibold text-red-700">Trang này đang gặp lỗi</p>
        <p className="mt-1 mb-4 text-sm text-gray-600">Thử tải lại. Nếu vẫn lỗi, hãy báo Ban tổ chức.</p>
        <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
      </div>
    );
  }
}

export default ErrorBoundary;
