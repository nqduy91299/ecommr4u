'use client';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { Field } from '@/components/shop/field';
import { WALLETS, WALLET_LABEL, money, number } from '@/lib/domain';
import { archiveMaterial, moveMaterial, saveMaterial } from '@/lib/server/admin-actions';
import { SHADES } from '@/lib/shades';
import { useFocusError } from '@/lib/use-focus-error';
import { Empty, td, th } from './ui';

interface M {
  id: string;
  name: string;
  unit: string;
  color: string | null;
  stock: number;
  lowStock: number;
  lastCost: number;
}
type Panel = { kind: 'nhap' | 'dung' | 'sua'; m: M } | { kind: 'them'; m: null };

export function MaterialBook({ list }: { list: M[] }) {
  const [panel, setPanel] = useState<Panel>({ kind: 'them', m: null });
  const [done, setDone] = useState('');
  const close = (text: string) => {
    setDone(text);
    setPanel({ kind: 'them', m: null });
  };
  const worth = list.reduce((s, m) => s + m.stock * m.lastCost, 0);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <section aria-label="Tồn kho" className="min-w-0">
        {list.length ? (
          <>
            <p className="text-soft mb-3">
              Giá trị len đang có khoảng <strong className="num text-ink">{money(worth)}</strong>,
              tính theo giá nhập gần nhất.
            </p>
            <div className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
              <table className="num w-full min-w-xl">
                <thead>
                  <tr className="border-line border-b">
                    <th className={th}>Loại</th>
                    <th className={`${th} text-right`}>Còn</th>
                    <th className={`${th} text-right`}>Giá nhập</th>
                    <th className={th}>
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((m) => (
                    <tr
                      key={m.id}
                      className={`border-line border-b ${panel.m?.id === m.id ? 'bg-wash' : ''}`}
                    >
                      <td className={`${td} align-middle!`}>
                        <span className="flex items-center gap-3">
                          <span
                            aria-hidden
                            className="size-6 shrink-0 rounded-full ring-1 ring-black/15"
                            style={{ background: m.color ?? '#fff' }}
                          />
                          {m.name}
                        </span>
                      </td>
                      <td
                        className={`${td} text-right align-middle! font-bold ${m.stock <= m.lowStock ? 'text-do' : ''}`}
                      >
                        {number(m.stock)} {m.unit}
                        {m.stock <= m.lowStock ? (
                          <span className="block text-[0.9rem] font-normal">sắp hết</span>
                        ) : null}
                      </td>
                      <td className={`${td} text-right align-middle!`}>
                        {m.lastCost ? money(m.lastCost) : ''}
                      </td>
                      <td className={`${td} text-right align-middle! whitespace-nowrap`}>
                        {(
                          [
                            ['nhap', 'Nhập'],
                            ['dung', 'Dùng'],
                            ['sua', 'Sửa'],
                          ] as const
                        ).map(([kind, label]) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => setPanel({ kind, m })}
                            aria-label={`${label} ${m.name}`}
                            className="hover:bg-line min-h-10 rounded-full px-3 font-semibold"
                          >
                            {label}
                          </button>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <Empty title="Kho đang trống">
            Thêm loại len đầu tiên ở bên cạnh, rồi bấm Nhập để ghi số cuộn. Tiền nhập tự vào sổ chi.
          </Empty>
        )}
        <p role="status" className="text-la mt-4 font-semibold">
          {done}
        </p>
      </section>
      <div className="bg-wash h-fit rounded-[14px] p-5 max-lg:order-first lg:sticky lg:top-8">
        {panel.kind === 'nhap' || panel.kind === 'dung' ? (
          <MoveForm key={panel.kind + panel.m.id} kind={panel.kind} m={panel.m} onDone={close} />
        ) : (
          <MaterialForm key={panel.m?.id ?? `them-${list.length}`} m={panel.m} onDone={close} />
        )}
      </div>
    </div>
  );
}

/** Gọi onDone đúng một lần sau mỗi lượt lưu thành công. */
function useDone(state: { ok: boolean } | null, onDone: () => void) {
  const seen = useRef(state);
  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    if (state?.ok) onDone();
  });
}

function MoveForm({
  kind,
  m,
  onDone,
}: {
  kind: 'nhap' | 'dung';
  m: M;
  onDone: (s: string) => void;
}) {
  const [state, action, pending] = useActionState(moveMaterial, null);
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState(m.lastCost ? number(m.lastCost) : '');
  const err = state && !state.ok ? state : null;
  const form = useFocusError(err?.field, state);
  const on = (n: string) => (err?.field === n ? err.error : undefined);
  const sum = (Number(qty) || 0) * (Number(cost.replace(/\D/g, '')) || 0);
  useDone(state, () =>
    onDone(
      kind === 'nhap'
        ? `Đã nhập ${qty} ${m.unit} ${m.name}.`
        : `Đã trừ ${qty} ${m.unit} ${m.name}.`,
    ),
  );
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      className="space-y-4"
    >
      <h2 className="text-xl font-bold">
        {kind === 'nhap' ? 'Nhập' : 'Lấy ra dùng'} {m.name}
      </h2>
      <input type="hidden" name="materialId" value={m.id} />
      <input type="hidden" name="kind" value={kind} />
      <Field
        label={`Số ${m.unit}`}
        hint={kind === 'dung' ? `Đang còn ${m.stock}` : undefined}
        error={on('qty')}
      >
        {(p) => (
          <input
            {...p}
            name="qty"
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="field num"
          />
        )}
      </Field>
      {kind === 'nhap' ? (
        <>
          <Field label={`Giá một ${m.unit}`} error={on('unitCost')}>
            {(p) => (
              <input
                {...p}
                name="unitCost"
                inputMode="numeric"
                autoComplete="off"
                value={cost}
                onChange={(e) => {
                  const n = e.target.value.replace(/\D/g, '').slice(0, 9);
                  setCost(n ? number(Number(n)) : '');
                }}
                className="field num"
              />
            )}
          </Field>
          <Field label="Trả bằng" error={on('wallet')}>
            {(p) => (
              <select {...p} name="wallet" className="field">
                {WALLETS.map((w) => (
                  <option key={w} value={w}>
                    {WALLET_LABEL[w]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </>
      ) : (
        <input type="hidden" name="unitCost" value="0" />
      )}
      <Field label="Ghi chú" error={on('note')}>
        {(p) => <input {...p} name="note" maxLength={120} autoComplete="off" className="field" />}
      </Field>
      {err && !err.field ? (
        <p role="alert" className="text-do font-semibold">
          {err.error}
        </p>
      ) : null}
      {sum > 0 ? <p>Sổ chi sẽ ghi {money(sum)}.</p> : null}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn flex-1">
          {pending ? 'Đang lưu…' : kind === 'nhap' ? 'Nhập kho' : 'Trừ kho'}
        </button>
        <button type="button" onClick={() => onDone('')} className="btn btn-line">
          Thôi
        </button>
      </div>
    </form>
  );
}

function MaterialForm({ m, onDone }: { m: M | null; onDone: (s: string) => void }) {
  const [state, action, pending] = useActionState(saveMaterial, null);
  const err = state && !state.ok ? state : null;
  const form = useFocusError(err?.field, state);
  const on = (n: string) => (err?.field === n ? err.error : undefined);
  useDone(state, () => onDone(m ? 'Đã lưu thay đổi.' : 'Đã thêm vào kho.'));
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      className="space-y-4"
    >
      <h2 className="text-xl font-bold">{m ? `Sửa ${m.name}` : 'Thêm loại mới'}</h2>
      {m ? <input type="hidden" name="id" value={m.id} /> : null}
      <Field label="Tên" error={on('name')}>
        {(p) => (
          <input
            {...p}
            name="name"
            defaultValue={m?.name}
            autoComplete="off"
            placeholder="Cotton sữa đỏ ớt…"
            className="field"
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Đơn vị" error={on('unit')}>
          {(p) => (
            <input
              {...p}
              name="unit"
              defaultValue={m?.unit ?? 'cuộn'}
              autoComplete="off"
              className="field"
            />
          )}
        </Field>
        <Field label="Báo khi còn" error={on('lowStock')}>
          {(p) => (
            <input
              {...p}
              name="lowStock"
              type="number"
              min={0}
              defaultValue={m?.lowStock ?? 3}
              className="field num"
            />
          )}
        </Field>
      </div>
      <Field label="Màu" error={on('color')}>
        {(p) => (
          <select {...p} name="color" defaultValue={m?.color ?? ''} className="field">
            <option value="">Không có màu</option>
            {SHADES.map((s) => (
              <option key={s.code} value={s.hex}>
                {s.code} {s.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {err && !err.field ? (
        <p role="alert" className="text-do font-semibold">
          {err.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="btn flex-1">
          {pending ? 'Đang lưu…' : m ? 'Lưu' : 'Thêm vào kho'}
        </button>
        {m ? (
          <button type="button" onClick={() => onDone('')} className="btn btn-line">
            Thôi
          </button>
        ) : null}
      </div>
      {m ? (
        <button
          type="button"
          onClick={() =>
            startTransition(async () => {
              const r = await archiveMaterial(m.id);
              if (r.ok) onDone(`Đã cất ${m.name} khỏi danh sách. Lịch sử nhập vẫn còn trong sổ.`);
            })
          }
          className="text-do py-2 underline"
        >
          Không dùng loại này nữa
        </button>
      ) : null}
    </form>
  );
}
