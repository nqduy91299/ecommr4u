import { useId } from 'react';

/** Ô nhập có nhãn, gợi ý và lỗi nối đúng cho trình đọc màn hình. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (p: {
    id: string;
    'aria-invalid'?: true;
    'aria-describedby'?: string;
  }) => React.ReactNode;
}) {
  const id = useId();
  const about = error ? `${id}-loi` : hint ? `${id}-goi-y` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children({ id, ...(error && { 'aria-invalid': true }), 'aria-describedby': about })}
      {error ? (
        <p id={about} className="text-do mt-1.5 font-semibold">
          {error}
        </p>
      ) : hint ? (
        <p id={about} className="text-soft mt-1.5 text-[0.95rem]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
