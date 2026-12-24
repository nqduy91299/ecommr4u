'use client';
import Link from 'next/link';
import { useState } from 'react';
import { inkOn } from '@/lib/color';
import { money } from '@/lib/domain';
import { SHADES, type Shade, shadeOf } from '@/lib/shades';
import { type Live, useStage } from './use-stage';

/** Thẻ màu 24 cuộn len: rê hay bấm vào dải nào thì con vật mặc màu đó. */
export function ShadeCard({
  model,
  name,
  colors,
  fee,
}: {
  model: string;
  name: string;
  colors: string[];
  fee: number;
}) {
  const [shade, setShade] = useState<Shade>(() => shadeOf(colors[0]) ?? SHADES[0]);

  const setup = ({ stage, engine }: Live) => {
    const m = engine.modelById(model)!;
    stage.load(model, m.build);
    stage.setGround('#ffffff');
    stage.setColors(engine.paletteOf(m, colors), true);
    stage.show(model);
    stage.look(-0.5, 0.16);
  };
  const { bind, live } = useStage({}, setup);
  const wear = (s: Shade) => {
    setShade(s);
    if (live)
      live.stage.setColors(
        live.engine.paletteOf(live.engine.modelById(model)!, [s.hex, ...colors.slice(1)]),
      );
  };
  const href = `/phoi-mau?mau=${model}&m=${[shade.code, ...colors.slice(1).map((c) => shadeOf(c)?.code ?? '01')].join('-')}`;

  return (
    <section aria-labelledby="the-mau" className="bg-paper text-ink overflow-hidden pt-20 md:pt-32">
      <div className="wrap grid items-center gap-x-10 md:grid-cols-[1fr_minmax(0,34rem)]">
        <div className="max-w-xl pb-6 md:pb-20">
          <h2 id="the-mau" className="display text-4xl md:text-6xl">
            24 màu len, bạn phối sao shop móc vậy
          </h2>
          <p className="text-soft mt-5 text-lg md:text-xl">
            Chọn một dải màu bên dưới, {name} đổi áo ngay. Vào xưởng phối màu, bạn đổi được từng chi
            tiết, xem lại từng mũi móc và so cỡ thật với điện thoại.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href={href} className="btn">
              Phối tiếp với màu này
            </Link>
            <span className="text-soft">Móc màu riêng thêm {money(fee)}</span>
          </div>
        </div>
        <canvas
          {...bind}
          tabIndex={0}
          role="img"
          aria-label={`${name} màu ${shade.name.toLowerCase()}. Kéo ngang để xoay.`}
          className="aspect-square w-full cursor-grab touch-pan-y active:cursor-grabbing"
        />
      </div>
      <fieldset
        className="flex snap-x scrollbar-none overflow-x-auto md:grid md:grid-cols-24"
        onPointerLeave={() => wear(shade)}
      >
        <legend className="sr-only">Màu len cho {name}</legend>
        {SHADES.map((s) => (
          <label
            key={s.code}
            onPointerEnter={(e) => e.pointerType === 'mouse' && wear(s)}
            style={{ background: s.hex, color: inkOn(s.hex) }}
            className="group relative flex h-40 w-16 shrink-0 cursor-pointer snap-start flex-col justify-end md:h-60 md:w-auto"
          >
            <input
              type="radio"
              name="the-mau"
              checked={shade.code === s.code}
              onChange={() => wear(s)}
              className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-none -outline-offset-6 focus-visible:outline-current"
            />
            <span className="ml-1/2 pointer-events-none mb-3 origin-bottom-left translate-x-9 rotate-[-90deg] text-lg font-bold whitespace-nowrap opacity-0 transition-opacity duration-150 peer-checked:opacity-100 max-md:opacity-100 md:translate-x-[calc(50%+1.05rem)]">
              {s.name}
            </span>
            <span
              aria-hidden
              className="num pointer-events-none pb-3 text-center text-[1.2rem] font-bold"
            >
              {s.code}
            </span>
          </label>
        ))}
      </fieldset>
    </section>
  );
}
