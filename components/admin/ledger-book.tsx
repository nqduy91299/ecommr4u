'use client';
import { Lock, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { Field } from '@/components/shop/field';
import {
  LEDGER_CATEGORIES,
  type LedgerKind,
  WALLETS,
  WALLET_LABEL,
  type Wallet,
  ledgerCategory,
  money,
  number,
  showDay,
} from '@/lib/domain';
import { deleteEntry, saveEntry } from '@/lib/server/admin-actions';
import { useFocusError } from '@/lib/use-focus-error';
import { Empty } from './ui';

interface Row {
  id: string;
  kind: LedgerKind;
  category: string;
  amount: number;
  wallet: Wallet;
  day: string;
  note: string;
  source: 'tay' | 'don_hang' | 'hoan_tien' | 'nhap_kho';
  orderId: string | null;
}
const SOURCE = {
  tay: '',
  don_hang: 'Tự ghi từ đơn hàng',
  hoan_tien: 'Tự ghi khi huỷ đơn',
  nhap_kho: 'Tự ghi khi nhập len',
};

export function LedgerBook({ rows, today }: { rows: Row[]; today: string }) {
  const [editing, setEditing] = useState<Row | null>(null);
  const [only, setOnly] = useState<LedgerKind | ''>('');
  const [undo, setUndo] = useState<{ data: Record<string, string>; note: string } | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const list = only ? rows.filter((r) => r.kind === only) : rows;

  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => setUndo(null), 9000);
    return () => clearTimeout(id);
  }, [undo]);

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <EntryForm
        key={editing?.id ?? 'moi'}
        row={editing}
        today={today}
        onDone={() => setEditing(null)}
      />
      <section aria-labelledby="cac-dong" className="min-w-0 max-lg:order-2">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 id="cac-dong" className="text-xl font-bold">
            Các dòng trong tháng
          </h2>
          <div className="bg-wash flex rounded-full p-1">
            {(
              [
                ['', 'Tất cả'],
                ['thu', 'Thu'],
                ['chi', 'Chi'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={only === id}
                onClick={() => setOnly(id)}
                className="aria-pressed:bg-ink min-h-9 rounded-full px-4 font-medium aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div role="status">
          {undo ? (
            <p className="bg-ink mb-2 flex items-center justify-between gap-3 rounded-[10px] px-4 py-2 text-white">
              Đã xoá {undo.note}
              <button
                type="button"
                className="min-h-10 px-2 font-bold underline"
                onClick={() =>
                  start(async () => {
                    const f = new FormData();
                    for (const [k, v] of Object.entries(undo.data)) f.set(k, v);
                    const r = await saveEntry(null, f);
                    if (r.ok) setUndo(null);
                    else setError(r.error);
                  })
                }
              >
                Hoàn tác
              </button>
            </p>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-do mb-2 font-semibold">
            {error}
          </p>
        ) : null}
        {list.length ? (
          <ul className={`transition-opacity ${pending ? 'opacity-60' : ''}`}>
            {list.map((r) => (
              <li
                key={r.id}
                className={`border-line flex gap-3 border-b py-3 [contain-intrinsic-size:auto_4.2rem] [content-visibility:auto] ${editing?.id === r.id ? 'bg-wash' : ''}`}
              >
                <span className="num text-soft w-14 shrink-0">{showDay(r.day).slice(0, 5)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{ledgerCategory(r.category).label}</span>
                  <span className="text-soft">, {WALLET_LABEL[r.wallet].toLowerCase()}</span>
                  <span className="text-soft block break-words">
                    {r.orderId ? (
                      <Link href={`/quan-ly/don/${r.orderId}`} className="underline">
                        {r.note}
                      </Link>
                    ) : (
                      r.note
                    )}
                  </span>
                </span>
                <span className={`num shrink-0 font-bold ${r.kind === 'thu' ? 'text-la' : ''}`}>
                  {r.kind === 'thu' ? '+' : '−'}
                  {money(r.amount)}
                </span>
                <span className="flex w-20 shrink-0 justify-end">
                  {r.source === 'tay' ? (
                    <>
                      <button
                        type="button"
                        aria-label={`Sửa ${ledgerCategory(r.category).label} ${money(r.amount)}`}
                        onClick={() => setEditing(r)}
                        className="hover:bg-line grid size-10 place-items-center rounded-full"
                      >
                        <Pencil aria-hidden size={17} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Xoá ${ledgerCategory(r.category).label} ${money(r.amount)}`}
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            setError('');
                            const x = await deleteEntry(r.id);
                            if (x.ok)
                              setUndo({
                                data: x.data,
                                note: `${ledgerCategory(r.category).label.toLowerCase()} ${money(r.amount)}`,
                              });
                            else setError(x.error);
                          })
                        }
                        className="hover:bg-line grid size-10 place-items-center rounded-full"
                      >
                        <Trash2 aria-hidden size={17} />
                      </button>
                    </>
                  ) : (
                    <span
                      title={SOURCE[r.source]}
                      className="text-soft grid size-10 place-items-center"
                    >
                      <Lock aria-hidden size={16} />
                      <span className="sr-only">{SOURCE[r.source]}, không sửa được</span>
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Chưa có dòng nào">
            Ghi khoản đầu tiên ở bên cạnh. Tiền bán hàng và tiền nhập len tự vào sổ, bạn không phải
            ghi lại.
          </Empty>
        )}
      </section>
    </div>
  );
}

function EntryForm({ row, today, onDone }: { row: Row | null; today: string; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveEntry, null);
  const [kind, setKind] = useState<LedgerKind>(row?.kind ?? 'chi');
  const [amount, setAmount] = useState(row ? number(row.amount) : '');
  const err = state && !state.ok ? state : null;
  const form = useFocusError(err?.field, state);
  const on = (n: string) => (err?.field === n ? err.error : undefined);
  const seen = useRef(state);

  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    if (!state?.ok) return;
    if (row) onDone();
    else {
      form.current?.reset();
      startTransition(() => setAmount(''));
      form.current?.querySelector<HTMLInputElement>('[name=amount]')?.focus();
    }
  }, [state, row, onDone, form]);

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      className="bg-wash h-fit space-y-4 rounded-[14px] p-5 lg:sticky lg:top-8"
    >
      <h2 className="text-xl font-bold">{row ? 'Sửa dòng này' : 'Ghi sổ'}</h2>
      {row ? <input type="hidden" name="id" value={row.id} /> : null}
      <div
        className="bg-line grid grid-cols-2 rounded-full p-1"
        role="radiogroup"
        aria-label="Thu hay chi"
      >
        {(['chi', 'thu'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className="aria-checked:bg-ink min-h-10 rounded-full font-semibold aria-checked:text-white"
          >
            {k === 'chi' ? 'Chi' : 'Thu'}
          </button>
        ))}
      </div>
      <Field label="Số tiền" error={on('amount')}>
        {(p) => (
          <input
            {...p}
            name="amount"
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(e) => {
              const n = e.target.value.replace(/\D/g, '').slice(0, 10);
              setAmount(n ? number(Number(n)) : '');
            }}
            placeholder="150.000…"
            className="field num text-xl font-bold"
          />
        )}
      </Field>
      <Field label="Khoản" error={on('category')}>
        {(p) => (
          <select
            {...p}
            key={kind}
            name="category"
            defaultValue={
              row?.kind === kind ? row.category : kind === 'chi' ? 'nguyen_lieu' : 'ban_hang'
            }
            className="field"
          >
            {Object.entries(LEDGER_CATEGORIES)
              .filter(([, c]) => c.kind === kind && !('auto' in c))
              .map(([id, c]) => (
                <option key={id} value={id}>
                  {c.label}
                </option>
              ))}
          </select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quỹ" error={on('wallet')}>
          {(p) => (
            <select {...p} name="wallet" defaultValue={row?.wallet ?? 'tien_mat'} className="field">
              {WALLETS.map((w) => (
                <option key={w} value={w}>
                  {WALLET_LABEL[w]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Ngày" error={on('day')}>
          {(p) => (
            <input
              {...p}
              name="day"
              type="date"
              defaultValue={row?.day ?? today}
              className="field num px-2.5"
            />
          )}
        </Field>
      </div>
      <Field label="Ghi chú" error={on('note')}>
        {(p) => (
          <input
            {...p}
            name="note"
            defaultValue={row?.note}
            maxLength={200}
            autoComplete="off"
            placeholder="Hộp giấy cỡ nhỏ…"
            className="field"
          />
        )}
      </Field>
      {err && !err.field ? (
        <p role="alert" className="text-do font-semibold">
          {err.error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn flex-1">
          {pending
            ? 'Đang lưu…'
            : row
              ? 'Lưu thay đổi'
              : kind === 'chi'
                ? 'Ghi khoản chi'
                : 'Ghi khoản thu'}
        </button>
        {row ? (
          <button type="button" onClick={onDone} className="btn btn-line">
            Thôi
          </button>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {state?.ok ? 'Đã ghi sổ' : ''}
      </p>
    </form>
  );
}
