import { AdminPage } from '@/components/admin/admin-page';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CashChart } from '@/components/admin/cash-chart';
import { CategoryBars } from '@/components/admin/category-bars';
import { LedgerBook } from '@/components/admin/ledger-book';
import { PageHead } from '@/components/admin/ui';
import { db } from '@/lib/db';
import { WALLETS, WALLET_LABEL, money, vnDay } from '@/lib/domain';
import { isMonth, monthRange, shiftMonth } from '@/lib/period';
import { requireAdmin } from '@/lib/server/auth';
import { getSettings } from '@/lib/server/catalog';
import { balances, entriesBetween, summarize } from '@/lib/services/ledger';

export const metadata: Metadata = { title: 'Thu chi' };

export default function Page(props: PageProps<'/quan-ly/thu-chi'>) {
  return (
    <AdminPage at="thu-chi">
      <LedgerPage {...props} />
    </AdminPage>
  );
}

async function LedgerPage({ searchParams }: PageProps<'/quan-ly/thu-chi'>) {
  await requireAdmin();
  const { thang } = await searchParams;
  const today = vnDay();
  const month = isMonth(thang) ? thang : today.slice(0, 7);
  const { from, to } = monthRange(month);
  const [rows, shop] = await Promise.all([entriesBetween(db, from, to), getSettings()]);
  const wallets = await balances(db, shop);
  const s = summarize(rows, from, to);
  const [y, m] = month.split('-');

  return (
    <div className="max-w-6xl">
      <PageHead title="Sổ thu chi">
        <div className="bg-wash flex items-center rounded-full p-1">
          <Link
            href={`/quan-ly/thu-chi?thang=${shiftMonth(month, -1)}`}
            aria-label="Tháng trước"
            className="hover:bg-line grid size-11 place-items-center rounded-full"
          >
            <ChevronLeft aria-hidden size={20} />
          </Link>
          <span className="num px-2 font-bold">
            Tháng {Number(m)}/{y}
          </span>
          {month < today.slice(0, 7) ? (
            <Link
              href={`/quan-ly/thu-chi?thang=${shiftMonth(month, 1)}`}
              aria-label="Tháng sau"
              className="hover:bg-line grid size-11 place-items-center rounded-full"
            >
              <ChevronRight aria-hidden size={20} />
            </Link>
          ) : (
            <span className="size-11" />
          )}
        </div>
        <a href={`/quan-ly/thu-chi/csv?thang=${month}`} className="btn btn-sm btn-line" download>
          <Download aria-hidden size={17} strokeWidth={2.4} /> Tải CSV
        </a>
      </PageHead>

      <dl className="border-line grid gap-x-10 gap-y-5 border-y py-5 sm:grid-cols-3 lg:grid-cols-5">
        {(
          [
            ['Thu', s.income],
            ['Chi', s.expense],
            [s.profit < 0 ? 'Lỗ' : 'Lãi', s.profit],
            ...WALLETS.map((w) => [`${WALLET_LABEL[w]} đang có`, wallets[w]] as const),
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt className="text-soft">{k}</dt>
            <dd className={`num mt-0.5 text-2xl font-bold ${v < 0 ? 'text-do' : ''}`}>
              {money(v)}
            </dd>
          </div>
        ))}
      </dl>
      {s.capitalIn || s.capitalOut ? (
        <p className="text-soft mt-2 text-[0.95rem]">
          Góp vốn {money(s.capitalIn)}, rút vốn {money(s.capitalOut)}. Hai khoản này có vào quỹ
          nhưng không tính lãi lỗ.
        </p>
      ) : null}

      <LedgerBook
        key={month}
        today={month === today.slice(0, 7) ? today : to}
        rows={rows.map((r) => ({
          id: r.id,
          kind: r.kind,
          category: r.category,
          amount: r.amount,
          wallet: r.wallet,
          day: r.day,
          note: r.note,
          source: r.source,
          orderId: r.orderId,
        }))}
      />

      {rows.length ? (
        <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[1.6fr_1fr]">
          <section aria-labelledby="theo-ngay" className="min-w-0">
            <h2 id="theo-ngay" className="mb-3 text-xl font-bold">
              Theo ngày
            </h2>
            <CashChart days={s.byDay} />
          </section>
          <section aria-labelledby="theo-khoan" className="space-y-8">
            <div>
              <h2 id="theo-khoan" className="mb-4 text-xl font-bold">
                Chi vào đâu
              </h2>
              <CategoryBars
                rows={s.byCategory.filter((c) => c.kind === 'chi')}
                color="#E2620E"
                empty="Tháng này chưa chi khoản nào."
              />
            </div>
            <div>
              <h2 className="mb-4 text-xl font-bold">Thu từ đâu</h2>
              <CategoryBars
                rows={s.byCategory.filter((c) => c.kind === 'thu')}
                color="#2458D3"
                empty="Tháng này chưa thu khoản nào."
              />
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
