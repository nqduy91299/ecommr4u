import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginForm } from '@/components/admin/login-form';

export const metadata: Metadata = { title: 'Đăng nhập' };

export default function Login() {
  return (
    <main className="bg-wash grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold">Vào quản lý shop</h1>
        <LoginForm />
        <Link href="/" className="mt-6 inline-block py-2 underline">
          Về trang cửa hàng
        </Link>
      </div>
    </main>
  );
}
