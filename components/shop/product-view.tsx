'use client';
import { RotateCcw, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { ViewTransition, useEffect, useRef, useState } from 'react';
import { type Live, calm, useStage } from '@/components/three/use-stage';
import { addToCart } from '@/lib/cart';
import { money } from '@/lib/domain';
import { shadeOf } from '@/lib/shades';
import type { FullProduct } from '@/lib/server/catalog';
import { setQuery, useQuery } from '@/lib/use-query';
import { ProductImage } from './product-image';
import { Swatches } from './swatches';

export function ProductView({ p, children }: { p: FullProduct; children: React.ReactNode }) {
  const query = useQuery();
  const at = Math.min(p.variants.length - 1, Math.max(0, (Number(query.get('mau')) || 1) - 1));
  const v = p.variants[at];
  const [qty, setQty] = useState(1);
  const n = Math.min(qty, Math.max(1, v.stock));
  const custom = p.allowCustom && p.model;
  const studio = `/phoi-mau?mau=${p.model}&m=${v.colors.map((c) => shadeOf(c)?.code ?? '01').join('-')}`;

  return (
    <div className="grid lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[minmax(0,1.25fr)_minmax(26rem,1fr)]">
      <div className="relative lg:sticky lg:top-20 lg:h-[calc(100svh-5rem)]">
        {p.model ? (
          <Turntable
            key={p.model}
            p={p}
            model={p.model}
            colors={v.colors}
            poster={v.image}
            label={v.name}
          />
        ) : (
          <ViewTransition name={`sp-${p.slug}`} share="san-pham">
            <ProductImage
              src={v.image}
              alt={`${p.name}, ${v.name}`}
              sizes="(min-width: 64rem) 56vw, 100vw"
              priority
              className="aspect-square w-full lg:absolute lg:inset-0 lg:h-full"
            />
          </ViewTransition>
        )}
      </div>
      <div className="bg-paper text-ink flex flex-col justify-center px-5 py-10 md:px-12 lg:py-14">
        {children}
        <p className="num mt-6 text-3xl font-bold">
          {money(p.price)}
          {p.compareAt && p.compareAt > p.price ? (
            <s className="text-soft ml-3 text-xl font-normal">{money(p.compareAt)}</s>
          ) : null}
        </p>
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            addToCart({
              productId: p.id,
              variantId: v.id,
              custom: null,
              qty: n,
              view: {
                slug: p.slug,
                name: p.name,
                variantName: v.name,
                image: v.image,
                ground: p.ground,
                price: p.price,
              },
            });
          }}
        >
          <fieldset>
            <legend className="font-bold">
              Màu: <span className="font-normal">{v.name}</span>
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {p.variants.map((x, i) => (
                <label
                  key={x.id}
                  className="has-focus-visible:outline-coban relative flex min-h-12 cursor-pointer items-center gap-2.5 rounded-3xl px-4 py-2 leading-snug shadow-[inset_0_0_0_1.5px_#8d86ad] has-checked:shadow-[inset_0_0_0_3px_var(--color-ink)] has-focus-visible:outline-3 has-focus-visible:outline-offset-3"
                >
                  <input
                    type="radio"
                    name="mau"
                    value={x.id}
                    checked={i === at}
                    onChange={() => setQuery({ mau: i ? String(i + 1) : null })}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                  <Swatches colors={x.colors} size={18} />
                  <span className={x.stock ? '' : 'line-through opacity-70'}>{x.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-4 text-[0.95rem]" role="status">
            {v.stock === 0
              ? custom
                ? `Màu này vừa hết. Shop móc lại được trong ${p.leadDays} ngày nếu bạn đặt phối riêng.`
                : 'Màu này vừa hết.'
              : v.stock <= 3
                ? `Còn ${v.stock} cái có sẵn ở tiệm.`
                : 'Có sẵn ở tiệm.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {v.stock > 0 ? (
              <>
                <label>
                  <span className="sr-only">Số lượng</span>
                  <select
                    value={n}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="field num w-auto rounded-full pl-5"
                  >
                    {Array.from({ length: Math.min(10, v.stock) }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="btn flex-1">
                  Thêm vào giỏ
                </button>
              </>
            ) : null}
            {custom ? (
              <Link
                href={studio}
                className={`btn ${v.stock > 0 ? 'btn-line max-sm:w-full' : 'flex-1'}`}
              >
                Phối màu riêng
              </Link>
            ) : null}
          </div>
          {custom ? (
            <p className="text-soft mt-3 text-[0.95rem]">
              Phối riêng thêm {money(p.customFee)}, móc trong {p.leadDays} ngày.
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}

function Turntable({
  p,
  model,
  colors,
  poster,
  label,
}: {
  p: FullProduct;
  model: string;
  colors: string[];
  poster: string | null;
  label: string;
}) {
  const [compare, setCompare] = useState(false);
  const [ready, setReady] = useState(false);
  const first = useRef(colors);
  const setup = ({ stage, engine }: Live) => {
    const m = engine.modelById(model);
    if (!m) throw new Error(`Không có mô hình ${model}`);
    stage.load(model, m.build);
    stage.setGround(p.ground);
    stage.setColors(engine.paletteOf(m, first.current), true);
    stage.show(model);
    stage.look(m.view?.yaw ?? engine.VIEW.yaw, m.view?.pitch ?? engine.VIEW.pitch);
    stage.compose(1.02);
    let shown = false;
    stage.watch(() => {
      if (!shown) setReady((shown = true));
    });
  };
  const { bind, live, failed } = useStage({ maxDpr: 2 }, setup);
  useEffect(() => {
    live?.stage.setColors(live.engine.paletteOf(live.engine.modelById(model)!, colors));
  }, [live, model, colors]);
  useEffect(() => {
    live?.stage.setCompare(compare);
  }, [live, compare]);
  const show = ready && !failed;

  return (
    <div className="relative aspect-square w-full lg:absolute lg:inset-0 lg:aspect-auto">
      <ViewTransition name={`sp-${p.slug}`} share="san-pham">
        <ProductImage
          src={poster}
          alt={`${p.name}, ${label}`}
          sizes="(min-width: 64rem) 56vw, 100vw"
          priority
          className={`absolute inset-0 size-full ${show ? 'invisible' : ''}`}
        />
      </ViewTransition>
      <canvas
        {...bind}
        tabIndex={0}
        role="img"
        aria-label={`Mô hình 3D ${p.name}, ${label}. Kéo hoặc bấm phím mũi tên để xoay.`}
        className={`absolute inset-0 size-full cursor-grab touch-pan-y outline-offset-[-8px] active:cursor-grabbing ${show ? '' : 'opacity-0'}`}
      />
      {live ? (
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-2 p-4 md:p-6">
          <button
            type="button"
            aria-pressed={compare}
            onClick={() => setCompare(!compare)}
            className="btn btn-sm bg-paper text-ink hover:bg-wash! aria-pressed:bg-ink aria-pressed:hover:bg-ink! min-h-11 aria-pressed:text-white"
          >
            <Smartphone aria-hidden size={18} strokeWidth={2.2} />
            So với điện thoại
          </button>
          <button
            type="button"
            onClick={() => (calm() ? undefined : live.stage.play(1, 3200, 0))}
            className="btn btn-sm bg-paper text-ink hover:bg-wash! min-h-11 motion-reduce:hidden"
          >
            <RotateCcw aria-hidden size={18} strokeWidth={2.2} />
            Xem móc lại từ đầu
          </button>
        </div>
      ) : null}
    </div>
  );
}
