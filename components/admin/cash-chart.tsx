'use client';
import { useId, useState } from 'react';
import { money, showDay } from '@/lib/domain';

interface Point {
  from: string;
  to: string;
  income: number;
  expense: number;
}
const W = 900;
const H = 280;
const PAD = { l: 64, r: 4, t: 14, b: 30 };

const nice = (v: number) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 2.5, 5, 10].find((k) => k * p >= v) ?? 10) * p;
};
const short = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e6) return `${(a / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
  return a ? `${Math.round(a / 1e3)}k` : '0';
};
const label = (p: Point) =>
  p.from === p.to
    ? showDay(p.from)
    : `${showDay(p.from).slice(0, 5)} tới ${showDay(p.to).slice(0, 5)}`;

/** Thu mọc lên, chi mọc xuống từ cùng một vạch 0, nên nhìn là thấy tuần nào hụt. */
export function CashChart({ days }: { days: { day: string; income: number; expense: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const id = useId();
  const size = days.length > 200 ? 30 : days.length > 45 ? 7 : 1;
  const points: Point[] = [];
  // Gộp từ ngày mới nhất lùi về, để cột cuối luôn là một kỳ trọn vẹn.
  for (let end = days.length; end > 0; end -= size) {
    const part = days.slice(Math.max(0, end - size), end);
    points.unshift({
      from: part[0].day,
      to: part.at(-1)!.day,
      income: part.reduce((s, d) => s + d.income, 0),
      expense: part.reduce((s, d) => s + d.expense, 0),
    });
  }
  const step = nice(Math.max(...points.map((p) => Math.max(p.income, p.expense)), 1) / 2);
  const up = Math.max(1, Math.ceil(Math.max(...points.map((p) => p.income)) / step)) * step;
  const down = Math.max(1, Math.ceil(Math.max(...points.map((p) => p.expense)) / step)) * step;
  const y = (v: number) => PAD.t + ((up - v) / (up + down)) * (H - PAD.t - PAD.b);
  const slot = (W - PAD.l - PAD.r) / points.length;
  const bar = Math.min(34, Math.max(3, slot - (slot > 14 ? 6 : 2)));
  const ticks: number[] = [];
  for (let v = -down; v <= up + 1; v += step) ticks.push(v);
  const every = Math.ceil(points.length / 8);
  const cur = at === null ? null : points[at];
  const column = (x: number, v: number, dir: 1 | -1) => {
    const h = Math.abs(y(0) - y(v * dir));
    if (h < 0.5) return '';
    const r = Math.min(4, h, bar / 2);
    const y0 = y(0) - dir;
    const y1 = y(v * dir);
    return `M${x},${y0}V${y1 + r * dir}Q${x},${y1} ${x + r},${y1}H${x + bar - r}Q${x + bar},${y1} ${x + bar},${y1 + r * dir}V${y0}Z`;
  };

  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        <span className="flex items-center gap-2">
          <span aria-hidden className="bg-coban size-3 rounded-[3px]" /> Thu
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-[3px] bg-[#E2620E]" /> Chi
        </span>
        <span className="num ml-auto min-h-6 text-[0.95rem]" aria-live="polite">
          {cur ? (
            <>
              <strong>{label(cur)}</strong>: thu {money(cur.income)}, chi {money(cur.expense)}
            </>
          ) : (
            <span className="text-soft">
              {size === 1
                ? 'Mỗi cột một ngày'
                : size === 7
                  ? 'Mỗi cột bảy ngày'
                  : 'Mỗi cột ba mươi ngày'}
            </span>
          )}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-visible"
        role="group"
        aria-labelledby={id}
        onPointerLeave={() => setAt(null)}
      >
        <title id={id}>Thu và chi theo thời gian. Bảng số liệu nằm ngay dưới biểu đồ.</title>
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(v)}
              y2={y(v)}
              stroke={v === 0 ? '#8d86ad' : '#e8e4f3'}
            />
            <text
              x={PAD.l - 10}
              y={y(v) + 5}
              textAnchor="end"
              fontSize="14"
              fill="#5a5283"
              className="num"
            >
              {short(v)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const x = PAD.l + i * slot + (slot - bar) / 2;
          return (
            <g key={p.from} opacity={at === null || at === i ? 1 : 0.45}>
              <path d={column(x, p.income, 1)} fill="#2458D3" />
              <path d={column(x, p.expense, -1)} fill="#E2620E" />
              {(points.length - 1 - i) % every === 0 ? (
                <text
                  x={x + bar / 2}
                  y={H - 8}
                  textAnchor={i === points.length - 1 ? 'end' : 'middle'}
                  dx={i === points.length - 1 ? bar / 2 : 0}
                  fontSize="14"
                  fill="#5a5283"
                  className="num"
                >
                  {showDay(p.to).slice(0, 5)}
                </text>
              ) : null}
              <rect
                x={PAD.l + i * slot}
                y={0}
                width={slot}
                height={H - PAD.b}
                fill="transparent"
                onPointerEnter={() => setAt(i)}
                onPointerDown={() => setAt(i)}
              />
            </g>
          );
        })}
      </svg>
      <details className="mt-2">
        <summary className="w-fit py-1 underline">Xem bảng số</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="num w-full max-w-xl">
            <thead className="bg-paper text-soft sticky top-0 text-left">
              <tr>
                <th className="py-1 pr-4 font-semibold">Kỳ</th>
                <th className="py-1 pr-4 text-right font-semibold">Thu</th>
                <th className="py-1 text-right font-semibold">Chi</th>
              </tr>
            </thead>
            <tbody>
              {points.toReversed().map((p) => (
                <tr key={p.from} className="border-line border-t">
                  <td className="py-1 pr-4">{label(p)}</td>
                  <td className="py-1 pr-4 text-right">{money(p.income)}</td>
                  <td className="py-1 text-right">{money(p.expense)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
