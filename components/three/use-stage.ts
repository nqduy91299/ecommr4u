'use client';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { YarnStage } from '@/lib/yarn3d';
import type { StageOptions } from '@/lib/yarn3d/stage';

type Engine = typeof import('@/lib/yarn3d');
export interface Live {
  stage: YarnStage;
  engine: Engine;
}

/**
 * Tải engine 3D khi trình duyệt rảnh, chỉ vẽ lúc khung nằm trong màn hình,
 * và lo phần kéo chuột, chạm, phím mũi tên để xoay.
 */
export function useStage(opts: StageOptions, setup: (l: Live) => void) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  const boot = useRef({ opts, setup });
  const drag = useRef<{ id: number; x: number; y: number; moved: number } | null>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let dead = false;
    let off = () => {};
    const start = async () => {
      try {
        const engine = await import('@/lib/yarn3d');
        if (dead) return;
        const stage = new engine.YarnStage(el, boot.current.opts);
        const l = { stage, engine };
        boot.current.setup(l);
        const ro = new ResizeObserver(() => stage.resize());
        ro.observe(el);
        const io = new IntersectionObserver(([e]) => stage.setVisible(e.isIntersecting));
        io.observe(el);
        off = () => {
          ro.disconnect();
          io.disconnect();
          stage.dispose();
        };
        setLive(l);
      } catch (e) {
        console.warn('Không mở được khung 3D, dùng ảnh thay thế.', e);
        if (!dead) setFailed(true);
      }
    };
    const idle = globalThis.requestIdleCallback?.(start, { timeout: 600 }) ?? setTimeout(start, 60);
    return () => {
      dead = true;
      (globalThis.cancelIdleCallback ?? clearTimeout)(idle as number);
      off();
      setLive(null);
    };
  }, []);

  const stage = live?.stage;
  const bind = {
    ref: canvas,
    onPointerDown(e: PointerEvent) {
      if (!stage || e.button) return;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
      stage.grab();
    },
    onPointerMove(e: PointerEvent) {
      const d = drag.current;
      if (!stage || !d || d.id !== e.pointerId) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      d.moved += Math.abs(dx) + Math.abs(dy);
      d.x = e.clientX;
      d.y = e.clientY;
      stage.drag(dx, e.pointerType === 'touch' ? 0 : dy);
    },
    onPointerUp() {
      drag.current = null;
      stage?.release();
    },
    onPointerCancel() {
      drag.current = null;
      stage?.release();
    },
    onKeyDown(e: KeyboardEvent) {
      const step = {
        ArrowLeft: [-24, 0],
        ArrowRight: [24, 0],
        ArrowUp: [0, -18],
        ArrowDown: [0, 18],
      }[e.key];
      if (!stage || !step) return;
      e.preventDefault();
      stage.grab();
      stage.drag(step[0], step[1]);
      stage.release();
    },
  };
  /** Đúng khi lần nhấn vừa rồi là chạm, không phải kéo xoay. */
  const wasTap = () => (drag.current?.moved ?? 0) < 6;
  return { bind, live, failed, wasTap };
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
