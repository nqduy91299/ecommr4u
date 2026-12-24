import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: 'Quản lý', template: '%s | Quản lý' },
  robots: { index: false, follow: false },
};
export default function AdminRoot({ children }: LayoutProps<'/quan-ly'>) {
  return children;
}
