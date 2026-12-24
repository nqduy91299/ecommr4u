'use client';
import { Check, Download, Link2, RotateCcw, Shuffle, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ProductImage } from '@/components/shop/product-image';
import { addToCart } from '@/lib/cart';
import { inkOn } from '@/lib/color';
import { money } from '@/lib/domain';
import { SHADES, shadeByCode, shadeOf } from '@/lib/shades';
import { setQuery, useQuery } from '@/lib/use-query';
import { MODELS } from '@/lib/yarn3d/models';
import { type Live, calm, useStage } from './use-stage';

export interface StudioItem {
  id: string;
  slug: string;
  name: string;
  model: string;
  ground: string;
  price: number;
  leadDays: number;
  image: string | null;
  colors: string[];
}

/** Các bảng phối đã thử thấy hợp mắt; "Phối giúp tôi" lấy từ đây chứ không bốc màu ngẫu nhiên. */
const MIXES = [
  ['21', '02', '07', '04'], ['01', '15', '10', '14'], ['18', '02', '10', '07'], ['11', '12', '10', '03'],
  ['14', '01', '05', '15'], ['06', '02', '08', '16'], ['17', '16', '03', '01'], ['09', '10', '08', '03'],
  ['04', '01', '07', '19'], ['22', '20', '04', '01'], ['16', '17', '06', '02'], ['13', '15', '03', '09'],
  ['10', '09', '12', '02'], ['23', '01', '04', '07'], ['02', '21', '19', '09'], ['19', '18', '03', '06'],
]; // prettier-ignore

export function Studio({ items }: { items: StudioItem[] }) {
  const query = useQuery();
  const item = items.find((i) => i.model === query.get('mau')) ?? items[0];
  const def = MODELS.find((m) => m.id === item.model)!;
  const codes = query.get('m')?.split('-') ?? [];
  const colors = def.parts.map((p, i) => shadeByCode(codes[i])?.hex ?? item.colors[i] ?? p.color);
  const [part, setPart] = useState(0);
  const slot = Math.min(part, def.parts.length - 1);
  const [tag, setTag] = useState('');
  const [done, setDone] = useState(100);
  const [compare, setCompare] = useState(false);
  const [note, setNote] = useState('');
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mixAt = useRef(0);

  const setup = ({ stage, engine }: Live) => {
    stage.setBall(engine.yarnBall(2.6, engine.BALL_SLOT));
    // Điện thoại: khung thấp, nhích món lên để chân không chạm thanh trượt.
    if (innerWidth < 1024) stage.compose(0.88, [-0.06, 0.08]);
    else stage.compose(0.94);
  };
  const { bind, live, failed, wasTap } = useStage({ ball: true }, setup);
  const key = colors.join();

  // Đổi mẫu: dựng mẫu mới rồi cho khách xem nó được móc lên.
  useEffect(() => {
    if (!live) return;
    const { stage, engine } = live;
    const m = engine.modelById(item.model)!;
    stage.load(item.model, m.build);
    stage.setGround(item.ground);
    stage.show(item.model);
    stage.look(m.view?.yaw ?? engine.VIEW.yaw, m.view?.pitch ?? engine.VIEW.pitch);
    stage.watch((s) => setDone(Math.round(s.progress * 100)));
    if (calm()) stage.seek(1);
    else void stage.play(1, 1500, 0.02);
  }, [live, item.model, item.ground]);
  useEffect(() => {
    if (live)
      live.stage.setColors(
        live.engine.paletteOf(live.engine.modelById(item.model)!, key.split(',')),
      );
  }, [live, item.model, key]);
  useEffect(() => {
    live?.stage.setCompare(compare);
  }, [live, compare]);

  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = shell.current?.closest<HTMLElement>('[data-shell]');
    el?.style.setProperty('--ground', item.ground);
    const on = inkOn(item.ground);
    el?.style.setProperty('--on', on);
    el?.style.setProperty('--on-inv', on === '#ffffff' ? '#231a55' : '#ffffff');
  }, [item.ground]);

  const say = (s: string) => {
    clearTimeout(noteTimer.current);
    setNote(s);
    noteTimer.current = setTimeout(() => setNote(''), 2600);
  };
  const save = (hex: string[]) =>
    setQuery({ mau: item.model, m: hex.map((h) => shadeOf(h)?.code ?? '01').join('-') });
  const choose = (i: number) => {
    setPart(i);
    live?.stage.highlight(i);
    setTimeout(() => live?.stage.highlight(-1), 420);
  };
  const shuffle = () => {
    // Bước 5 nguyên tố cùng nhau với 16 nên đi hết mọi bảng phối rồi mới lặp lại.
    mixAt.current = (mixAt.current + 5) % MIXES.length;
    const mix = MIXES[mixAt.current];
    save(def.parts.map((_, i) => shadeByCode(mix[i % mix.length])!.hex));
  };
  const share = async () => {
    save(colors);
    try {
      await navigator.clipboard.writeText(location.href);
      say('Đã chép đường dẫn bản phối');
    } catch {
      say('Trình duyệt chặn chép. Bạn chép đường dẫn trên thanh địa chỉ nhé');
    }
  };
  const picture = async () => {
    if (!live) return;
    live.stage.renderNow();
    const c = document.createElement('canvas');
    c.width = c.height = 1400;
    const g = c.getContext('2d')!;
    g.fillStyle = item.ground;
    g.fillRect(0, 0, 1400, 1400);
    const src = live.stage.canvas;
    const k = Math.min(src.width, src.height);
    g.drawImage(src, (src.width - k) / 2, (src.height - k) / 2, k, k, 0, 0, 1400, 1400);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${item.slug}-tu-phoi.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const add = () =>
    addToCart({
      productId: item.id,
      variantId: null,
      custom: { colors, ...(tag.trim() ? { tag: tag.trim() } : {}) },
      qty: 1,
      view: {
        slug: item.slug,
        name: item.name,
        variantName: 'Màu tự phối',
        image: item.image,
        ground: item.ground,
        price: item.price,
      },
    });
  const stageInk = inkOn(item.ground);

  return (
    <div
      ref={shell}
      className="grid flex-1 grid-cols-[minmax(0,1fr)] lg:h-[calc(100dvh-5rem)] lg:flex-none lg:grid-cols-[minmax(0,1fr)_27rem] lg:grid-rows-[minmax(0,1fr)]"
    >
      <div
        className="sticky top-16 z-10 h-[46svh] lg:relative lg:top-0 lg:h-full"
        style={{ background: 'var(--ground)', color: stageInk }}
      >
        {failed ? (
          <div className="absolute inset-0 grid place-items-center">
            <ProductImage src={item.image} alt={item.name} sizes="50vw" className="h-full" />
          </div>
        ) : null}
        <canvas
          {...bind}
          onClick={(e) => {
            if (!live || !wasTap()) return;
            const s = live.stage.pick(e.clientX, e.clientY);
            if (s >= 0 && s < def.parts.length) choose(s);
          }}
          tabIndex={0}
          role="img"
          aria-label={`${item.name} với ${def.parts.map((p, i) => `${p.name.toLowerCase()} ${shadeOf(colors[i])?.name.toLowerCase()}`).join(', ')}. Kéo để xoay.`}
          className="absolute inset-0 size-full cursor-grab touch-pan-y outline-offset-[-8px] active:cursor-grabbing"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 hidden p-8 lg:block">
          <h1 className="display text-5xl">Phối màu 3D</h1>
          <p className="mt-2 max-w-xs text-lg">
            Bấm vào chi tiết nào trên món để đổi màu chi tiết đó.
          </p>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 px-5 pb-2 lg:p-8">
          <label className="min-w-0 flex-1 lg:max-w-md">
            <span className="font-semibold max-lg:sr-only">Tháo ra, móc lại</span>
            <input
              type="range"
              min={0}
              max={100}
              value={done}
              onChange={(e) => {
                const n = Number(e.target.value);
                setDone(n);
                live?.stage.seek(n / 100);
              }}
              aria-valuetext={`Đã móc ${done} phần trăm`}
              style={{ '--fill': `${done}%` } as React.CSSProperties}
              className="range"
            />
          </label>
          <div className="flex gap-2 lg:ml-auto">
            <Tool label="So với điện thoại" pressed={compare} onClick={() => setCompare(!compare)}>
              <Smartphone aria-hidden size={20} strokeWidth={2.2} />
            </Tool>
            <Tool label="Tải ảnh bản phối" onClick={picture}>
              <Download aria-hidden size={20} strokeWidth={2.2} />
            </Tool>
            <Tool label="Chép đường dẫn bản phối" onClick={share}>
              <Link2 aria-hidden size={20} strokeWidth={2.2} />
            </Tool>
          </div>
        </div>
        <p
          role="status"
          className={`btn btn-sm pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 transition-opacity duration-200 lg:top-8 ${note ? 'opacity-100' : 'opacity-0'}`}
        >
          {note ? <Check aria-hidden size={18} strokeWidth={2.6} /> : null}
          {note}
        </p>
      </div>

      <div className="bg-paper text-ink flex flex-col lg:overflow-y-auto">
        <h1 className="display px-5 pt-6 text-3xl lg:hidden">Phối màu 3D</h1>
        <fieldset className="pt-5 lg:pt-7">
          <legend className="float-left px-5 text-lg font-bold lg:px-7">Chọn mẫu</legend>
          <div className="clear-both flex snap-x scroll-px-5 scrollbar-none overflow-x-auto pt-3 lg:scroll-px-7">
            {items.map((i) => (
              <label
                key={i.id}
                className="relative size-24 shrink-0 cursor-pointer snap-start first:ml-5 last:mr-5 lg:first:ml-7"
                style={{ background: i.ground }}
                title={i.name}
              >
                <input
                  type="radio"
                  name="mau"
                  checked={i.model === item.model}
                  onChange={() => {
                    setPart(0);
                    setQuery({ mau: i.model, m: null });
                  }}
                  aria-label={i.name}
                  className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-none -outline-offset-4"
                />
                <ProductImage
                  src={i.image}
                  alt=""
                  sizes="96px"
                  className="pointer-events-none size-full"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 peer-checked:shadow-[inset_0_0_0_4px_var(--color-ink)]"
                />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="px-5 pt-7 lg:px-7">
          <legend className="float-left text-lg font-bold">{item.name}</legend>
          <div className="float-right -mr-2 flex">
            <button
              type="button"
              onClick={shuffle}
              className="hover:bg-wash flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold"
            >
              <Shuffle aria-hidden size={17} strokeWidth={2.4} /> Phối giúp tôi
            </button>
            <button
              type="button"
              onClick={() => setQuery({ m: null })}
              aria-label="Về màu gốc"
              title="Về màu gốc"
              className="hover:bg-wash grid size-11 place-items-center rounded-full"
            >
              <RotateCcw aria-hidden size={18} strokeWidth={2.4} />
            </button>
          </div>
          <div className="clear-both flex flex-col pt-1">
            {def.parts.map((p, i) => (
              <label
                key={p.name}
                className="has-checked:bg-wash has-focus-visible:outline-coban relative flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] px-3 has-checked:font-bold has-focus-visible:outline-3"
              >
                <input
                  type="radio"
                  name="chi-tiet"
                  checked={i === slot}
                  onChange={() => choose(i)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                <span
                  aria-hidden
                  className="size-7 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)]"
                  style={{ background: colors[i] }}
                />
                {p.name}
                <span className="text-soft ml-auto font-normal">{shadeOf(colors[i])?.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="px-5 pt-5 lg:px-7">
          <legend className="sr-only">Màu cho {def.parts[slot].name}</legend>
          <div className="grid grid-cols-8">
            {SHADES.map((s) => {
              const on = colors[slot] === s.hex;
              return (
                <label
                  key={s.code}
                  title={`${s.code} ${s.name}`}
                  className="relative grid aspect-square cursor-pointer place-items-center"
                  style={{ background: s.hex, color: inkOn(s.hex) }}
                >
                  <input
                    type="radio"
                    name="mau-len"
                    checked={on}
                    onChange={() => save(colors.map((c, i) => (i === slot ? s.hex : c)))}
                    aria-label={s.name}
                    className="absolute inset-0 size-full cursor-pointer appearance-none rounded-none outline-offset-[-5px] focus-visible:outline-current"
                  />
                  {on ? (
                    <Check aria-hidden size={22} strokeWidth={3} className="pointer-events-none" />
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="px-5 pt-6 lg:px-7">
          <label className="block font-bold" htmlFor="the-ten">
            Thêu tên <span className="text-soft font-normal">(không bắt buộc, tối đa 12 chữ)</span>
          </label>
          <input
            id="the-ten"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            maxLength={12}
            autoComplete="off"
            placeholder="Bống…"
            className="field mt-2"
          />
        </div>

        <div className="border-line bg-paper sticky bottom-0 mt-6 flex items-center gap-4 border-t px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:mt-auto lg:px-7">
          <p className="leading-tight">
            <strong className="num block text-2xl">{money(item.price)}</strong>
            <span className="text-soft text-[0.95rem]">móc trong {item.leadDays} ngày</span>
          </p>
          <button type="button" onClick={add} className="btn flex-1">
            Thêm vào giỏ
          </button>
        </div>
      </div>
    </div>
  );
}

function Tool({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className="bg-paper text-ink hover:bg-wash aria-pressed:bg-ink grid size-12 place-items-center rounded-full transition-transform duration-150 active:scale-95 aria-pressed:text-white"
    >
      {children}
    </button>
  );
}
