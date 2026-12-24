'use client';
import Image from 'next/image';
import { useState, useTransition } from 'react';
import { Stars } from '@/components/shop/stars';
import { showTime } from '@/lib/domain';
import { moderateReview } from '@/lib/server/admin-actions';

interface R {
  id: string;
  name: string;
  rating: number;
  body: string;
  photo: string | null;
  reply: string;
  status: 'cho_duyet' | 'hien' | 'an';
  at: number;
  product: string;
  code: string;
}
const LABEL = { cho_duyet: 'Chờ duyệt', hien: 'Đang hiện', an: 'Đang ẩn' };

export function ReviewDesk({ r }: { r: R }) {
  const [pending, start] = useTransition();
  const [reply, setReply] = useState(r.reply);
  const [error, setError] = useState('');
  const go = (status: string, text?: string) =>
    start(async () => {
      const x = await moderateReview(r.id, status, text);
      setError(x.ok ? '' : x.error);
    });
  return (
    <li className="flex gap-5 py-6 first:pt-0">
      {r.photo ? (
        <Image
          src={r.photo}
          alt={`Ảnh của ${r.name}`}
          width={240}
          height={240}
          sizes="112px"
          className="size-28 shrink-0 object-cover"
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Stars n={r.rating} size={17} />
          <strong>{r.name}</strong>
          <span className="num text-soft">
            {r.product}, đơn {r.code}, {showTime(r.at)}
          </span>
          <span
            className={`ml-auto rounded-full px-3 py-0.5 font-semibold ${r.status === 'cho_duyet' ? 'bg-chanh' : 'bg-wash'}`}
          >
            {LABEL[r.status]}
          </span>
        </div>
        <p className="mt-2 break-words whitespace-pre-line">{r.body}</p>
        <label className="mt-3 block">
          <span className="font-medium">Shop trả lời</span>
          <input
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            maxLength={600}
            autoComplete="off"
            placeholder="Hiện ngay dưới lời kể…"
            className="field field-sm mt-1"
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {r.status !== 'hien' ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => go('hien', reply)}
              className="btn btn-sm"
            >
              Cho hiện
            </button>
          ) : null}
          {reply !== r.reply ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => go(r.status, reply)}
              className={`btn btn-sm ${r.status === 'hien' ? '' : 'btn-line'}`}
            >
              Lưu trả lời
            </button>
          ) : null}
          {r.status !== 'an' ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => go('an')}
              className="btn btn-sm btn-line"
            >
              Ẩn
            </button>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-do mt-2 font-semibold">
            {error}
          </p>
        ) : null}
      </div>
    </li>
  );
}
