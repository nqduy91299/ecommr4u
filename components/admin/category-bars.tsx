import { ledgerCategory, money } from '@/lib/domain';

/** Một loại số đo, một màu; độ dài thanh là số tiền. */
export function CategoryBars({
  rows,
  color,
  empty,
}: {
  rows: { category: string; amount: number }[];
  color: string;
  empty: string;
}) {
  if (!rows.length) return <p className="text-soft">{empty}</p>;
  const max = rows[0].amount;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.category}>
          <div className="flex justify-between gap-4">
            <span>{ledgerCategory(r.category).label}</span>
            <span className="num font-semibold">{money(r.amount)}</span>
          </div>
          <div
            className="mt-1 h-2.5 rounded-r-[4px]"
            style={{ width: `${Math.max(1, (r.amount / max) * 100)}%`, background: color }}
          />
        </li>
      ))}
    </ul>
  );
}
