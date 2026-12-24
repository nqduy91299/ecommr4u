'use client';
import { Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import { useRef } from 'react';

interface Props {
  q: string;
  loai: string | null;
  xep: string;
  categories: { id: string; label: string }[];
  sorts: { id: string; label: string }[];
}
export function CatalogFilters({ q, loai, xep, categories, sorts }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const href = (id: string | null) => {
    const p = new URLSearchParams();
    if (id) p.set('loai', id);
    if (q) p.set('q', q);
    if (xep !== 'goi_y') p.set('xep', xep);
    const s = p.toString();
    return s ? `/cua-hang?${s}` : '/cua-hang';
  };
  return (
    <div className="mt-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <nav
        aria-label="Loại hàng"
        className="-mx-5 flex scrollbar-none gap-2 overflow-x-auto px-5 py-1 lg:mx-0 lg:px-0"
      >
        {[{ id: null, label: 'Tất cả' }, ...categories].map((c) => (
          <Link
            key={c.id ?? 'all'}
            href={href(c.id)}
            scroll={false}
            aria-current={c.id === loai ? 'true' : undefined}
            className="aria-[current]:bg-ink shrink-0 rounded-full px-5 py-2.5 font-semibold shadow-[inset_0_0_0_2px_currentColor] aria-[current]:text-white aria-[current]:shadow-none"
          >
            {c.label}
          </Link>
        ))}
      </nav>
      <Form ref={form} action="/cua-hang" scroll={false} role="search" className="flex gap-2">
        {loai ? <input type="hidden" name="loai" value={loai} /> : null}
        <label className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
          <span className="sr-only">Tìm món</span>
          <input
            key={q}
            type="search"
            name="q"
            defaultValue={q}
            maxLength={60}
            placeholder="Tìm gấu, tulip, túi…"
            autoComplete="off"
            className="field border-ink rounded-full pr-12 pl-5"
          />
          <button
            type="submit"
            aria-label="Tìm"
            className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-full"
          >
            <Search aria-hidden size={20} strokeWidth={2.4} />
          </button>
        </label>
        <label>
          <span className="sr-only">Sắp xếp</span>
          <select
            key={xep}
            name="xep"
            defaultValue={xep}
            onChange={() => form.current?.requestSubmit()}
            className="field border-ink w-auto rounded-full pl-5"
          >
            {sorts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </Form>
    </div>
  );
}
