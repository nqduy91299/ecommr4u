'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="bg-phan grid min-h-dvh place-items-center px-5">
      <div className="max-w-lg">
        <h1 className="display text-5xl">Sợi bị rối</h1>
        <p className="mt-4 text-xl">
          Trang chưa tải xong vì lỗi phía shop. Giỏ hàng của bạn vẫn còn nguyên.
        </p>
        <button type="button" onClick={reset} className="btn mt-7">
          Tải lại trang
        </button>
      </div>
    </main>
  );
}
