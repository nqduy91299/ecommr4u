'use client';
import { Star } from 'lucide-react';
import { startTransition, useActionState, useState } from 'react';
import { submitReview } from '@/lib/server/shop-actions';
import { shrinkImage } from '@/lib/shrink-image';
import { useFocusError } from '@/lib/use-focus-error';
import { Field } from './field';

const WORDS = ['', 'Chưa ưng', 'Tạm được', 'Ổn', 'Thích', 'Thích lắm'];

export function ReviewForm({ products }: { products: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(submitReview, null);
  const [rating, setRating] = useState(0);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [photoError, setPhotoError] = useState('');
  const err = state && !state.ok ? state : null;
  const form = useFocusError(err?.field, state);
  const on = (n: string) => (err?.field === n ? err.error : undefined);

  if (state?.ok)
    return (
      <div role="status" className="bg-wash mt-6 p-6 text-lg">
        <p className="font-bold">Shop nhận được rồi, cảm ơn bạn.</p>
        <p className="mt-1">Lời kể hiện lên trang sau khi shop đọc qua.</p>
      </div>
    );

  return (
    <form
      ref={form}
      noValidate
      className="mt-6 flex flex-col gap-5"
      // Tự gửi thay vì để React xoá trắng form khi máy chủ báo lỗi.
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        f.delete('photo');
        if (photo) f.set('photo', photo.file);
        startTransition(() => action(f));
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Mã đơn" error={on('code')}>
          {(p) => (
            <input
              {...p}
              name="code"
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
              placeholder="MC7K3F9Q…"
              className="field num uppercase placeholder:normal-case"
            />
          )}
        </Field>
        <Field label="Số điện thoại" error={on('phone')}>
          {(p) => (
            <input
              {...p}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className="field num"
            />
          )}
        </Field>
      </div>
      <Field label="Món đã mua" error={on('productId')}>
        {(p) => (
          <select {...p} name="productId" defaultValue="" className="field">
            <option value="">Chọn món…</option>
            {products.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <fieldset>
        <legend className="font-semibold">
          Bạn thấy sao <span className="text-soft font-normal">{WORDS[rating]}</span>
        </legend>
        <div className="mt-1 -ml-2 flex">
          {[1, 2, 3, 4, 5].map((i) => (
            <label
              key={i}
              className="has-focus-visible:outline-coban relative grid size-12 cursor-pointer place-items-center rounded-full has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name="rating"
                value={i}
                checked={rating === i}
                onChange={() => setRating(i)}
                aria-label={`${i} sao, ${WORDS[i].toLowerCase()}`}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <Star aria-hidden size={30} strokeWidth={2} fill={i <= rating ? '#F7B71D' : 'none'} />
            </label>
          ))}
        </div>
        {on('rating') ? <p className="text-do font-semibold">{on('rating')}</p> : null}
      </fieldset>
      <Field label="Kể shop nghe" error={on('body')}>
        {(p) => (
          <textarea
            {...p}
            name="body"
            maxLength={1200}
            placeholder="Cầm lên thấy sao, tặng ai, để ở đâu trong nhà…"
            className="field"
          />
        )}
      </Field>
      <Field label="Tên hiện trên trang" error={on('name')}>
        {(p) => (
          <input {...p} name="name" autoComplete="given-name" maxLength={40} className="field" />
        )}
      </Field>
      <Field
        label="Ảnh chụp"
        hint="Không bắt buộc. Ảnh được thu nhỏ và bỏ thông tin vị trí trước khi gửi."
        error={photoError || on('photo')}
      >
        {(p) => (
          <div className="flex items-center gap-4">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo.url}
                alt="Ảnh sẽ gửi"
                width={72}
                height={72}
                className="size-18 object-cover"
              />
            ) : null}
            <input
              {...p}
              name="photo"
              type="file"
              accept="image/*"
              className="field file:bg-ink file:mr-3 file:rounded-full file:border-0 file:px-4 file:py-1.5 file:font-semibold file:text-white"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                setPhotoError('');
                if (photo) URL.revokeObjectURL(photo.url);
                if (!f) return setPhoto(null);
                try {
                  const file = await shrinkImage(f);
                  setPhoto({ file, url: URL.createObjectURL(file) });
                } catch {
                  setPhoto(null);
                  setPhotoError('Không mở được ảnh này. Bạn thử ảnh JPG hoặc PNG khác.');
                }
              }}
            />
          </div>
        )}
      </Field>
      {err && !err.field ? (
        <p role="alert" className="text-do font-semibold">
          {err.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="btn">
        {pending ? 'Đang gửi…' : 'Gửi lời kể'}
      </button>
    </form>
  );
}
