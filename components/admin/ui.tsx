import type { OrderStatus } from '@/lib/domain';
import { ORDER_STATUS_LABEL } from '@/lib/domain';

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-[1.75rem] leading-tight font-bold">{title}</h1>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}
const TONE: Record<OrderStatus, string> = {
  moi: 'bg-chanh',
  xac_nhan: 'bg-[#cfe6fa]',
  dang_moc: 'bg-[#e2d6f5]',
  dang_giao: 'bg-[#cdeedd]',
  hoan_tat: 'bg-wash',
  huy: 'bg-wash text-soft line-through',
};
export function StatusTag({ s }: { s: OrderStatus }) {
  return (
    <span
      className={`inline-block rounded-full px-3 py-0.5 text-[0.9rem] font-semibold whitespace-nowrap ${TONE[s]}`}
    >
      {ORDER_STATUS_LABEL[s]}
    </span>
  );
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="bg-wash rounded-[14px] p-8">
      <p className="text-lg font-bold">{title}</p>
      {children ? <div className="text-soft mt-1 max-w-prose">{children}</div> : null}
    </div>
  );
}
export const th = 'px-3 py-2.5 text-left font-semibold text-soft first:pl-0 last:pr-0';
export const td = 'px-3 py-3 align-top first:pl-0 last:pr-0';
