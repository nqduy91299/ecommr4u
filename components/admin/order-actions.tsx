'use client';
import { useRef, useState, useTransition } from 'react';
import {
  NEXT_STATUS,
  type OrderStatus,
  STATUS_ACTION,
  WALLETS,
  WALLET_LABEL,
  type Wallet,
  money,
} from '@/lib/domain';
import { changeStatus, payOrder } from '@/lib/server/admin-actions';

interface Props {
  id: string;
  status: OrderStatus;
  paid: boolean;
  total: number;
  wallet: Wallet;
  trackingCode: string;
}
export function OrderActions({ id, status, paid, total, wallet: first, trackingCode }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [wallet, setWallet] = useState<Wallet>(first);
  const [track, setTrack] = useState(trackingCode);
  const cancel = useRef<HTMLDialogElement>(null);
  const next = NEXT_STATUS[status];
  if (!next.length && (paid || status === 'huy')) return null;

  const go = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError('');
      const r = await fn();
      if (!r.ok) setError(r.error ?? '');
    });
  const forward = next.filter((s) => s !== 'huy');
  const askWallet = !paid && status !== 'huy';

  return (
    <div className="no-print bg-wash rounded-[14px] p-5">
      <div className="flex flex-wrap items-end gap-3">
        {next.includes('dang_giao') ? (
          <label className="font-medium">
            Mã vận đơn
            <input
              value={track}
              onChange={(e) => setTrack(e.target.value)}
              maxLength={60}
              autoComplete="off"
              spellCheck={false}
              placeholder="Có thì điền…"
              className="field field-sm num mt-1 w-44"
            />
          </label>
        ) : null}
        {askWallet ? (
          <label className="font-medium">
            Tiền vào quỹ
            <select
              value={wallet}
              onChange={(e) => setWallet(e.target.value as Wallet)}
              className="field field-sm mt-1 w-40"
            >
              {WALLETS.map((w) => (
                <option key={w} value={w}>
                  {WALLET_LABEL[w]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {forward.map((s, i) => (
          <button
            key={s}
            type="button"
            disabled={pending}
            onClick={() => go(() => changeStatus(id, s, { trackingCode: track, wallet }))}
            className={`btn btn-sm ${i ? 'btn-line' : ''}`}
          >
            {STATUS_ACTION[s]}
          </button>
        ))}
        {askWallet ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => go(() => payOrder(id, wallet))}
            className="btn btn-sm btn-line"
          >
            Đã nhận {money(total)}
          </button>
        ) : null}
        {next.includes('huy') ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => cancel.current?.showModal()}
            className="btn btn-sm btn-line text-do ml-auto"
          >
            Huỷ đơn
          </button>
        ) : null}
      </div>
      {!paid && next.includes('hoan_tat') ? (
        <p className="text-soft mt-3">Hoàn tất đơn thì {money(total)} tự ghi vào sổ thu.</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-do mt-3 font-semibold">
          {error}
        </p>
      ) : null}
      <dialog
        ref={cancel}
        aria-labelledby="huy-don"
        className="backdrop:bg-ink/45 m-auto w-[min(92vw,28rem)] rounded-[14px] p-6"
      >
        <h2 id="huy-don" className="text-xl font-bold">
          Huỷ đơn này?
        </h2>
        <p className="mt-2">
          Hàng có sẵn sẽ được cộng lại vào kho.
          {paid ? ` Sổ thu chi ghi thêm một dòng hoàn ${money(total)} cho khách.` : ''} Huỷ rồi thì
          không mở lại được.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => cancel.current?.close()}
            className="btn btn-sm btn-line"
          >
            Giữ đơn
          </button>
          <button
            type="button"
            onClick={() => {
              cancel.current?.close();
              go(() => changeStatus(id, 'huy'));
            }}
            className="btn btn-sm bg-do hover:bg-[#a81d28]!"
          >
            Huỷ đơn
          </button>
        </div>
      </dialog>
    </div>
  );
}
