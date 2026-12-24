'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { money } from '@/lib/domain';
import type { CardProduct } from '@/lib/server/catalog';
import { type Live, calm, useStage } from './use-stage';

export type Scene = Pick<CardProduct, 'slug' | 'name' | 'price' | 'ground' | 'variants'> & {
  model: string;
};

/** Khung hình chung cho mọi cảnh, để cuộn len không nhảy chỗ khi đổi món. */
const FRAME = { r: 9.2, c: [0, 7.2, 0] as [number, number, number] };

/** Mốc cuộn trang: giữ món → tháo → móc món kế. Trả về cảnh và tiến độ móc. */
function timeline(q: number, n: number): { scene: number; done: number } {
  if (n < 2) return { scene: 0, done: 1 };
  const x = Math.min(0.9999, Math.max(0, q)) * (n - 1);
  const k = Math.floor(x);
  const t = x - k;
  if (t < 0.16) return { scene: k, done: 1 };
  if (t < 0.46) return { scene: k, done: 1 - (t - 0.16) / 0.3 };
  if (t < 0.84) return { scene: k + 1, done: (t - 0.46) / 0.38 };
  return { scene: k + 1, done: 1 };
}

export function Hero({ scenes, children }: { scenes: Scene[]; children: React.ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const [scene, setScene] = useState(0);
  const [mix, setMix] = useState<number[]>(() => scenes.map(() => 0));
  const [ready, setReady] = useState(false);
  const cur = scenes[scene];

  const setup = ({ stage, engine }: Live) => {
    stage.load(scenes[0].model, engine.modelById(scenes[0].model)!.build);
    stage.setBall(engine.yarnBall(2.5, engine.BALL_SLOT));
    stage.setFrame(FRAME.r, FRAME.c);
  };
  const { bind, live, failed } = useStage({ ball: true }, setup);

  // Màu theo cảnh và theo phối màu đang chọn.
  const chosen = mix[scene];
  useEffect(() => {
    if (!live) return;
    const m = live.engine.modelById(cur.model)!;
    live.stage.setGround(cur.ground);
    live.stage.setColors(live.engine.paletteOf(m, cur.variants[chosen]?.colors));
  }, [live, cur, chosen]);

  useEffect(() => {
    root.current?.closest<HTMLElement>('[data-shell]')?.style.setProperty('--ground', cur.ground);
  }, [cur.ground]);

  useEffect(() => {
    if (!live) return;
    const { stage, engine } = live;
    const el = root.current!;
    let at = -1;
    let intro = true;

    const fit = () => {
      const wide = innerWidth >= 768;
      stage.compose(wide ? 0.94 : 0.98, wide ? [0.28, 0.06] : [-0.1, -0.3]);
    };
    const apply = () => {
      const box = el.getBoundingClientRect();
      const q = -box.top / Math.max(1, box.height - innerHeight);
      const { scene: k, done } = timeline(q, scenes.length);
      if (k !== at) {
        at = k;
        const s = scenes[k];
        stage.load(s.model, engine.modelById(s.model)!.build);
        stage.setColors(
          engine.paletteOf(engine.modelById(s.model)!, s.variants[0]?.colors),
          at < 0,
        );
        stage.show(s.model);
        setScene(k);
      }
      if (intro && q > 0.02) intro = false;
      if (!intro) stage.seek(done);
      // Xoay theo nhịp tháo móc, xong món thì quay mặt lại với khách.
      if (!intro) stage.look(-0.42 + (1 - done) * 1.1);
      stage.invalidate();
    };
    fit();
    apply();
    stage.renderNow();
    // Màn mở đầu: khách thấy ngay món này được móc ra từ cuộn len.
    if (calm()) intro = false;
    else stage.play(1, 2600, 0.34).then(() => (intro = false));
    // Các món sau dựng lúc máy rảnh, từng món một, để màn đầu không phải chờ.
    const rest = scenes.slice(1);
    const idle = globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
    let gone = false;
    const warm = () => {
      const s = gone ? undefined : rest.shift();
      if (!s) return;
      stage.load(s.model, engine.modelById(s.model)!.build);
      idle(warm);
    };
    idle(warm);
    let drawn = false;
    stage.watch(() => {
      if (!drawn) setReady((drawn = true));
    });
    addEventListener('scroll', apply, { passive: true });
    addEventListener('resize', fit);
    return () => {
      gone = true;
      removeEventListener('scroll', apply);
      removeEventListener('resize', fit);
      setReady(false);
    };
  }, [live, scenes]);

  return (
    <section
      ref={root}
      aria-label="Giới thiệu"
      className="relative"
      style={{ height: `${100 + (scenes.length - 1) * 120}svh` }}
    >
      <div className="sticky top-0 h-svh min-h-[36rem]">
        {failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cur.variants[chosen]?.image ?? ''}
            alt=""
            className="absolute right-0 bottom-0 h-3/5 object-contain md:h-full md:w-3/5"
          />
        ) : null}
        <canvas
          {...bind}
          tabIndex={0}
          role="img"
          aria-label={`${cur.name} bằng len, dựng 3D. Kéo ngang hoặc bấm phím mũi tên để xoay.`}
          className={`absolute inset-0 size-full cursor-grab touch-pan-y outline-offset-[-8px] transition-opacity duration-500 active:cursor-grabbing ${ready ? 'opacity-100' : 'opacity-0'}`}
        />
        <div className="wrap pointer-events-none relative flex h-full flex-col justify-between pt-20 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:justify-end md:pt-20 md:pb-[clamp(1rem,4svh,3rem)]">
          <div className="*:pointer-events-auto md:mb-[clamp(1.25rem,6svh,4rem)] md:max-w-[min(46vw,36rem)]">
            {children}
          </div>
          <div className="pointer-events-auto flex items-end justify-between gap-4">
            <div aria-live="polite">
              <Link href={`/cua-hang/${cur.slug}`} className="group block w-fit">
                <span className="block text-xl font-bold decoration-2 group-hover:underline md:text-2xl">
                  {cur.name}
                </span>
                <span className="num text-lg">{money(cur.price)}</span>
              </Link>
            </div>
            <fieldset className="flex gap-1.5">
              <legend className="sr-only">Đổi màu {cur.name}</legend>
              {cur.variants.slice(0, 4).map((v, i) => (
                <label
                  key={v.id}
                  title={v.name}
                  className="relative grid size-12 place-items-center"
                >
                  <input
                    type="radio"
                    name="mau-hero"
                    checked={i === chosen}
                    onChange={() => setMix((m) => m.map((x, k) => (k === scene ? i : x)))}
                    className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full outline-offset-0"
                    aria-label={v.name}
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none size-9 rounded-full shadow-[0_0_0_2px_#fff] peer-checked:shadow-[0_0_0_3px_#fff,0_0_0_6px_var(--color-ink)]"
                    style={{
                      background: `linear-gradient(135deg, ${v.colors[0]} 50%, ${v.colors.at(cur.model === 'gau' ? 2 : 1)} 50%)`,
                    }}
                  />
                </label>
              ))}
            </fieldset>
          </div>
        </div>
      </div>
    </section>
  );
}
