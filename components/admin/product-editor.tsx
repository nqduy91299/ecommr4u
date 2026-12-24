'use client';
import { Camera, ImageUp, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Field } from '@/components/shop/field';
import { type Live, useStage } from '@/components/three/use-stage';
import { inkOn } from '@/lib/color';
import { CATEGORIES, CATEGORY_LABEL, type Category, money, number } from '@/lib/domain';
import { saveProduct, uploadImage } from '@/lib/server/admin-actions';
import { SHADES, shadeOf } from '@/lib/shades';
import { shrinkImage } from '@/lib/shrink-image';
import { MODELS, modelById } from '@/lib/yarn3d/models';

interface EditVariant {
  id: string | null;
  name: string;
  colors: string[];
  image: string | null;
  stock: number;
}
interface EditProduct {
  id: string | null;
  name: string;
  slug: string;
  category: Category;
  summary: string;
  description: string;
  material: string;
  care: string;
  heightMm: number;
  widthMm: number;
  price: number;
  compareAt: number;
  cost: number;
  model: string | null;
  allowCustom: boolean;
  customFee: number;
  leadDays: number;
  lowStock: number;
  ground: string;
  status: 'hien' | 'an';
  rank: number;
  variants: EditVariant[];
}
const BLANK: EditProduct = {
  id: null, name: '', slug: '', category: 'thu-bong', summary: '', description: '', material: '', care: '',
  heightMm: 0, widthMm: 0, price: 0, compareAt: 0, cost: 0, model: null, allowCustom: false, customFee: 0,
  leadDays: 5, lowStock: 2, ground: '#8FCBF2', status: 'hien', rank: 100,
  variants: [{ id: null, name: 'Mặc định', colors: [], image: null, stock: 0 }],
}; // prettier-ignore

/** Lưu xong trang nạp lại bản mới có mã từng màu; cờ này giữ câu báo "đã lưu" qua lần nạp đó. */
let justSaved = false;

export function ProductEditor({ p }: { p: EditProduct | null }) {
  const [d, setD] = useState<EditProduct>(p ?? BLANK);
  const [at, setAt] = useState(0);
  const [slot, setSlot] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; field?: string } | null>(() =>
    justSaved ? { ok: true, text: 'Đã lưu, cửa hàng cập nhật rồi.' } : null,
  );
  useEffect(() => {
    const id = setTimeout(() => (justSaved = false), 1500);
    return () => clearTimeout(id);
  }, []);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState('');
  const router = useRouter();
  const root = useRef<HTMLFormElement>(null);
  const m = modelById(d.model);
  const v = d.variants[Math.min(at, d.variants.length - 1)];
  const colors = m ? m.parts.map((x, i) => v.colors[i] ?? x.color) : [];

  const set = <K extends keyof EditProduct>(k: K, x: EditProduct[K]) => {
    setDirty(true);
    setD((o) => ({ ...o, [k]: x }));
  };
  const setV = (i: number, x: Partial<EditVariant>) => {
    setDirty(true);
    setD((o) => ({ ...o, variants: o.variants.map((y, k) => (k === i ? { ...y, ...x } : y)) }));
  };
  const err = (f: string) => (msg && !msg.ok && msg.field === f ? msg.text : undefined);

  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', stop);
    return () => removeEventListener('beforeunload', stop);
  }, [dirty]);

  const send = async (file: File, i: number) => {
    const f = new FormData();
    f.set('file', file);
    const r = await uploadImage(f);
    if (r.ok) setV(i, { image: r.data });
    else setMsg({ ok: false, text: r.error });
  };
  const pickPhoto = async (file: File | undefined, i: number) => {
    if (!file) return;
    setBusy(`anh${i}`);
    try {
      await send(await shrinkImage(file, 1200, 'san-pham'), i);
    } catch {
      setMsg({ ok: false, text: 'Không mở được ảnh này. Bạn thử ảnh JPG hoặc PNG khác.' });
    }
    setBusy('');
  };
  const save = () =>
    start(async () => {
      setMsg(null);
      const r = await saveProduct({
        ...d,
        price: String(d.price),
        compareAt: String(d.compareAt),
        cost: String(d.cost),
        customFee: String(d.customFee),
        variants: d.variants.map((x) => ({
          ...x,
          colors: m ? m.parts.map((y, i) => x.colors[i] ?? y.color) : [],
        })),
      });
      if (!r.ok) {
        setMsg({ ok: false, text: r.error, field: r.field });
        root.current?.querySelector<HTMLElement>(`[name="${CSS.escape(r.field ?? '')}"]`)?.focus();
        return;
      }
      setDirty(false);
      justSaved = true;
      setMsg({ ok: true, text: 'Đã lưu, cửa hàng cập nhật rồi.' });
      if (!d.id) router.replace(`/quan-ly/san-pham/${r.data}`);
    });
  const cash = (k: 'price' | 'compareAt' | 'cost' | 'customFee', label: string, hint?: string) => (
    <Field label={label} hint={hint} error={err(k)}>
      {(a) => (
        <input
          {...a}
          name={k}
          inputMode="numeric"
          autoComplete="off"
          value={d[k] ? number(d[k]) : ''}
          onChange={(e) => set(k, Number(e.target.value.replace(/\D/g, '').slice(0, 10)))}
          placeholder="0"
          className="field num"
        />
      )}
    </Field>
  );
  const whole = (
    k: 'heightMm' | 'widthMm' | 'leadDays' | 'lowStock' | 'rank',
    label: string,
    hint?: string,
  ) => (
    <Field label={label} hint={hint} error={err(k)}>
      {(a) => (
        <input
          {...a}
          name={k}
          type="number"
          min={0}
          value={d[k]}
          onChange={(e) => set(k, Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
          className="field num"
        />
      )}
    </Field>
  );

  return (
    <form
      ref={root}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="border-line bg-paper sticky top-0 z-10 -mx-5 mb-6 flex flex-wrap items-center gap-3 border-b px-5 py-3 md:-mx-8 md:px-8">
        <h1 className="mr-auto min-w-0 truncate text-[1.6rem] font-bold">{d.name || 'Món mới'}</h1>
        <p role="status" className={`font-semibold ${msg?.ok ? 'text-la' : 'text-do'}`}>
          {msg?.text}
        </p>
        {p ? (
          <Link href={`/cua-hang/${p.slug}`} target="_blank" className="btn btn-sm btn-line">
            Xem trên cửa hàng
          </Link>
        ) : null}
        <button type="submit" disabled={pending} className="btn btn-sm">
          {pending ? 'Đang lưu…' : 'Lưu'}
        </button>
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-9">
          <section aria-label="Thông tin" className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên món" error={err('name')}>
              {(a) => (
                <input
                  {...a}
                  name="name"
                  value={d.name}
                  onChange={(e) => set('name', e.target.value)}
                  maxLength={80}
                  autoComplete="off"
                  className="field"
                />
              )}
            </Field>
            <Field label="Loại">
              {(a) => (
                <select
                  {...a}
                  value={d.category}
                  onChange={(e) => set('category', e.target.value as Category)}
                  className="field"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABEL[c]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="sm:col-span-2">
              <Field
                label="Một câu giới thiệu"
                hint={`${d.summary.length}/160`}
                error={err('summary')}
              >
                {(a) => (
                  <input
                    {...a}
                    name="summary"
                    value={d.summary}
                    onChange={(e) => set('summary', e.target.value)}
                    maxLength={160}
                    autoComplete="off"
                    className="field"
                  />
                )}
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Món này móc thế nào" error={err('description')}>
                {(a) => (
                  <textarea
                    {...a}
                    name="description"
                    value={d.description}
                    onChange={(e) => set('description', e.target.value)}
                    maxLength={3000}
                    className="field"
                  />
                )}
              </Field>
            </div>
            <Field label="Chất liệu" error={err('material')}>
              {(a) => (
                <input
                  {...a}
                  name="material"
                  value={d.material}
                  onChange={(e) => set('material', e.target.value)}
                  maxLength={200}
                  autoComplete="off"
                  className="field"
                />
              )}
            </Field>
            <Field label="Cách giặt" error={err('care')}>
              {(a) => (
                <input
                  {...a}
                  name="care"
                  value={d.care}
                  onChange={(e) => set('care', e.target.value)}
                  maxLength={300}
                  autoComplete="off"
                  className="field"
                />
              )}
            </Field>
            {whole('heightMm', 'Cao (mm)')}
            {whole('widthMm', 'Rộng (mm)')}
          </section>

          <section aria-labelledby="gia" className="grid gap-4 sm:grid-cols-3">
            <h2 id="gia" className="text-xl font-bold sm:col-span-3">
              Giá
            </h2>
            {cash('price', 'Giá bán')}
            {cash(
              'cost',
              'Giá vốn',
              d.price > d.cost && d.cost
                ? `Lãi gộp ${money(d.price - d.cost)}`
                : 'Len, phụ liệu và công',
            )}
            {cash('compareAt', 'Giá gạch', 'Bỏ trống nếu không giảm')}
          </section>

          <section aria-labelledby="mau">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="mau" className="text-xl font-bold">
                Màu và tồn kho
              </h2>
              <button
                type="button"
                onClick={() => {
                  set('variants', [
                    ...d.variants,
                    {
                      id: null,
                      name: `Màu ${d.variants.length + 1}`,
                      colors: [...colors],
                      image: null,
                      stock: 0,
                    },
                  ]);
                  setAt(d.variants.length);
                }}
                disabled={d.variants.length >= 12}
                className="btn btn-sm btn-line"
              >
                <Plus aria-hidden size={17} strokeWidth={2.4} /> Thêm màu
              </button>
            </div>
            {err('variants') ? (
              <p className="text-do mb-2 font-semibold">{err('variants')}</p>
            ) : null}
            <ul className="space-y-2">
              {d.variants.map((x, i) => (
                <li
                  key={x.id ?? `moi-${i}`}
                  className={`flex flex-wrap items-center gap-3 rounded-[14px] p-3 ${i === at ? 'bg-wash' : ''}`}
                  onFocus={() => setAt(i)}
                >
                  <button
                    type="button"
                    onClick={() => setAt(i)}
                    aria-label={`Chọn màu ${x.name}`}
                    aria-pressed={i === at}
                    className="size-16 shrink-0 overflow-hidden"
                    style={{ background: d.ground }}
                  >
                    {x.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={x.image}
                        alt=""
                        width={64}
                        height={64}
                        className="size-full object-contain"
                      />
                    ) : null}
                  </button>
                  <input
                    value={x.name}
                    onChange={(e) => setV(i, { name: e.target.value })}
                    aria-label="Tên màu"
                    maxLength={60}
                    className="field field-sm min-w-36 flex-1"
                  />
                  <label className="flex items-center gap-2">
                    Tồn
                    <input
                      type="number"
                      min={0}
                      value={x.stock}
                      onChange={(e) =>
                        setV(i, { stock: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })
                      }
                      className="field field-sm num w-20"
                    />
                  </label>
                  <label
                    className="hover:bg-line has-focus-visible:outline-coban relative grid size-11 cursor-pointer place-items-center rounded-full has-focus-visible:outline-3"
                    title="Tải ảnh thật lên"
                  >
                    <ImageUp aria-hidden size={20} />
                    <input
                      type="file"
                      accept="image/*"
                      aria-label={`Tải ảnh thật cho ${x.name}`}
                      disabled={!!busy}
                      onChange={(e) => pickPhoto(e.target.files?.[0], i)}
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={`Bỏ màu ${x.name}`}
                    disabled={d.variants.length === 1}
                    onClick={() => {
                      set(
                        'variants',
                        d.variants.filter((_, k) => k !== i),
                      );
                      setAt(0);
                    }}
                    className="hover:bg-line grid size-11 place-items-center rounded-full disabled:opacity-35"
                  >
                    <Trash2 aria-hidden size={19} />
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-soft mt-2">
              {busy
                ? 'Đang tải ảnh…'
                : 'Ảnh thật chụp nền trơn sẽ đẹp nhất. Chưa có ảnh thì chụp từ mô hình 3D ở bên cạnh.'}
            </p>
          </section>

          <section aria-labelledby="ban" className="grid gap-4 sm:grid-cols-3">
            <h2 id="ban" className="text-xl font-bold sm:col-span-3">
              Bán hàng
            </h2>
            <Field label="Hiển thị">
              {(a) => (
                <select
                  {...a}
                  value={d.status}
                  onChange={(e) => set('status', e.target.value as 'hien' | 'an')}
                  className="field"
                >
                  <option value="hien">Đang bán</option>
                  <option value="an">Tạm ẩn</option>
                </select>
              )}
            </Field>
            {whole('lowStock', 'Báo sắp hết khi còn')}
            {whole('rank', 'Thứ tự', 'Số nhỏ đứng trước')}
            <div className="sm:col-span-3">
              <Field label="Đường dẫn" hint="Bỏ trống thì lấy theo tên món" error={err('slug')}>
                {(a) => (
                  <input
                    {...a}
                    name="slug"
                    value={d.slug}
                    onChange={(e) => set('slug', e.target.value)}
                    maxLength={80}
                    spellCheck={false}
                    autoComplete="off"
                    className="field"
                  />
                )}
              </Field>
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-4 lg:sticky lg:top-24">
          <Field
            label="Mô hình 3D"
            hint={m ? undefined : 'Chọn mẫu gần giống để khách xoay xem và tự phối màu'}
            error={err('model')}
          >
            {(a) => (
              <select
                {...a}
                name="model"
                value={d.model ?? ''}
                onChange={(e) => {
                  setSlot(0);
                  set('model', e.target.value || null);
                }}
                className="field"
              >
                <option value="">Không dùng 3D</option>
                {MODELS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {m ? (
            <>
              <Preview
                key={m.id}
                model={m.id}
                colors={colors}
                ground={d.ground}
                busy={busy === '3d'}
                onShot={async (f) => {
                  setBusy('3d');
                  await send(f, Math.min(at, d.variants.length - 1));
                  setBusy('');
                }}
              />
              <div
                className="flex flex-wrap gap-1.5"
                role="radiogroup"
                aria-label={`Chi tiết của ${v.name}`}
              >
                {m.parts.map((x, i) => (
                  <button
                    key={x.name}
                    type="button"
                    role="radio"
                    aria-checked={i === slot}
                    onClick={() => setSlot(i)}
                    className="hover:bg-wash aria-checked:bg-ink flex min-h-10 items-center gap-2 rounded-full px-3 aria-checked:text-white"
                  >
                    <span
                      aria-hidden
                      className="size-4 rounded-full ring-1 ring-black/20"
                      style={{ background: colors[i] }}
                    />
                    {x.name}
                  </button>
                ))}
              </div>
              <Shades
                value={colors[slot]}
                label={m.parts[slot]?.name ?? ''}
                onPick={(hex) =>
                  setV(Math.min(at, d.variants.length - 1), {
                    colors: colors.map((c, i) => (i === slot ? hex : c)),
                  })
                }
              />
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
                <input
                  type="checkbox"
                  checked={d.allowCustom}
                  onChange={(e) => set('allowCustom', e.target.checked)}
                  className="accent-ink size-5"
                />
                Nhận phối màu riêng
              </label>
              {d.allowCustom ? (
                <div className="grid grid-cols-2 gap-3">
                  {cash('customFee', 'Phụ phí')}
                  {whole('leadDays', 'Móc trong (ngày)')}
                </div>
              ) : null}
            </>
          ) : null}
          <div>
            <p className="mb-1.5 font-semibold">Màu nền ô sản phẩm</p>
            <Shades value={d.ground} label="nền" onPick={(hex) => set('ground', hex)} />
          </div>
        </aside>
      </div>
    </form>
  );
}

function Shades({
  value,
  label,
  onPick,
}: {
  value: string;
  label: string;
  onPick: (hex: string) => void;
}) {
  return (
    <div className="grid grid-cols-12" role="radiogroup" aria-label={`Màu ${label.toLowerCase()}`}>
      {SHADES.map((s) => (
        <button
          key={s.code}
          type="button"
          role="radio"
          aria-checked={s.hex === value}
          aria-label={s.name}
          title={`${s.code} ${s.name}`}
          onClick={() => onPick(s.hex)}
          style={{ background: s.hex, color: inkOn(s.hex) }}
          className="aspect-square aria-checked:shadow-[inset_0_0_0_3px_currentColor]"
        />
      ))}
      <span className="text-soft col-span-12 pt-1">{shadeOf(value)?.name ?? 'Hồng nền'}</span>
    </div>
  );
}

function Preview({
  model,
  colors,
  ground,
  busy,
  onShot,
}: {
  model: string;
  colors: string[];
  ground: string;
  busy: boolean;
  onShot: (f: File) => void;
}) {
  const key = colors.join();
  const first = useRef({ key, ground });
  const setup = ({ stage, engine }: Live) => {
    const m = engine.modelById(model)!;
    stage.load(model, m.build);
    stage.setGround(first.current.ground);
    stage.setColors(engine.paletteOf(m, first.current.key.split(',')), true);
    stage.show(model);
    stage.look(m.view?.yaw ?? engine.VIEW.yaw, m.view?.pitch ?? engine.VIEW.pitch);
    stage.compose(1.02);
  };
  const { bind, live, failed } = useStage({}, setup);
  useEffect(() => {
    live?.stage.setGround(ground);
    live?.stage.setColors(live.engine.paletteOf(live.engine.modelById(model)!, key.split(',')));
  }, [live, model, key, ground]);

  return (
    <div className="relative aspect-square" style={{ background: ground }}>
      <canvas
        {...bind}
        tabIndex={0}
        role="img"
        aria-label="Xem trước mô hình 3D, kéo để xoay"
        className="absolute inset-0 size-full cursor-grab touch-pan-y active:cursor-grabbing"
      />
      {failed ? (
        <p className="absolute inset-0 grid place-items-center p-6 text-center">
          Máy này không mở được 3D. Bạn vẫn lưu được sản phẩm bình thường.
        </p>
      ) : null}
      <button
        type="button"
        disabled={!live || busy}
        onClick={async () => {
          if (!live) return;
          live.stage.renderNow();
          const c = document.createElement('canvas');
          c.width = c.height = 800;
          c.getContext('2d')!.drawImage(live.stage.canvas, 0, 0, 800, 800);
          const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86));
          if (b) onShot(new File([b], 'mo-hinh.webp', { type: b.type }));
        }}
        className="btn btn-sm absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap"
      >
        <Camera aria-hidden size={17} strokeWidth={2.2} />{' '}
        {busy ? 'Đang lưu ảnh…' : 'Chụp làm ảnh màu này'}
      </button>
    </div>
  );
}
