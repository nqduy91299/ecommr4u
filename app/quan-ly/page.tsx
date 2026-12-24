import { AdminPage } from '@/components/admin/admin-page';
import Link from 'next/link';
import { CashChart } from '@/components/admin/cash-chart';
import { CategoryBars } from '@/components/admin/category-bars';
import { PageHead, td, th } from '@/components/admin/ui';
import { db } from '@/lib/db';
import { WALLETS, WALLET_LABEL, money, number } from '@/lib/domain';
import { PERIODS, type Period, dayEnd, dayStart, range } from '@/lib/period';
import { getTodo } from '@/lib/server/admin-queries';
import { requireAdmin } from '@/lib/server/auth';
import { getSettings } from '@/lib/server/catalog';
import { balances, entriesBetween, productMargins, summarize } from '@/lib/services/ledger';

export default function Page(props: PageProps<'/quan-ly'>) {
  return (
    <AdminPage at="">
      <Dashboard {...props} />
    </AdminPage>
  );
}

async function Dashboard({ searchParams }: PageProps<'/quan-ly'>) {
  await requireAdmin();
  const { ky } = await searchParams;
  const period: Period = typeof ky === 'string' && ky in PERIODS ? (ky as Period) : '30';
  const r = range(period);
  const shop = await getSettings();
  const [rows, before, wallets, margins, todo] = await Promise.all([
    entriesBetween(db, r.from, r.to),
    entriesBetween(db, r.prevFrom, r.prevTo),
    balances(db, shop),
    productMargins(db, dayStart(r.from), dayEnd(r.to)),
    getTodo(),
  ]);
  const s = summarize(rows, r.from, r.to);
  const p = summarize(before, r.prevFrom, r.prevTo);
  const cash = WALLETS.reduce((n, w) => n + wallets[w], 0);

  const jobs = [
    { n: todo.status.moi, label: 'đơn mới chờ xác nhận', href: '/quan-ly/don?tt=moi' },
    {
      n: (todo.status.xac_nhan ?? 0) + (todo.status.dang_moc ?? 0),
      label: 'đơn đang chuẩn bị',
      href: '/quan-ly/don?tt=xac_nhan',
    },
    {
      n: todo.unpaid.n,
      label: `đơn chưa thu tiền, tổng ${money(todo.unpaid.sum)}`,
      href: '/quan-ly/don?tt=chua_tra',
    },
    { n: todo.pendingReviews, label: 'lời kể chờ duyệt', href: '/quan-ly/danh-gia' },
  ].filter((j) => j.n);

  return (
    <div className="max-w-6xl">
      <PageHead title="Tổng quan">
        <nav aria-label="Khoảng thời gian" className="bg-wash flex rounded-full p-1">
          {Object.entries(PERIODS).map(([id, label]) => (
            <Link
              key={id}
              href={id === '30' ? '/quan-ly' : `/quan-ly?ky=${id}`}
              aria-current={id === period ? 'true' : undefined}
              className="aria-[current]:bg-ink rounded-full px-3 py-2 font-medium whitespace-nowrap aria-[current]:text-white sm:px-4"
            >
              {label}
            </Link>
          ))}
        </nav>
      </PageHead>

      <dl className="border-line grid gap-x-10 gap-y-6 border-y py-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Thu" value={s.income} prev={period === 'nam' ? null : p.income} good="up" />
        <Stat
          label="Chi"
          value={s.expense}
          prev={period === 'nam' ? null : p.expense}
          good="down"
        />
        <Stat
          label={s.profit < 0 ? 'Lỗ' : 'Lãi (thu trừ chi)'}
          value={s.profit}
          prev={period === 'nam' ? null : p.profit}
          good="up"
        />
        <div>
          <dt className="text-soft">Tiền đang có</dt>
          <dd className="num mt-1 text-[1.75rem] leading-tight font-bold">{money(cash)}</dd>
          <dd className="num text-soft mt-1 text-[0.95rem]">
            {WALLETS.map((w) => `${WALLET_LABEL[w]} ${money(wallets[w])}`).join(', ')}
          </dd>
        </div>
      </dl>
      {s.capitalIn || s.capitalOut ? (
        <p className="text-soft mt-3 text-[0.95rem]">
          Chưa tính {s.capitalIn ? `${money(s.capitalIn)} góp vốn` : ''}
          {s.capitalIn && s.capitalOut ? ' và ' : ''}
          {s.capitalOut ? `${money(s.capitalOut)} rút vốn` : ''} vào lãi lỗ.
        </p>
      ) : null}

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-labelledby="dong-tien" className="min-w-0">
          <h2 id="dong-tien" className="mb-3 text-xl font-bold">
            Dòng tiền
          </h2>
          {rows.length ? (
            <CashChart days={s.byDay} />
          ) : (
            <p className="bg-wash text-soft rounded-[14px] p-8">
              Chưa có khoản thu chi nào trong khoảng này. Đơn đã nhận tiền sẽ tự vào đây.
            </p>
          )}
        </section>
        <section aria-labelledby="viec">
          <h2 id="viec" className="mb-3 text-xl font-bold">
            Việc đang chờ
          </h2>
          {jobs.length ? (
            <ul>
              {jobs.map((j) => (
                <li key={j.label} className="border-line border-b last:border-0">
                  <Link href={j.href} className="flex items-baseline gap-3 py-3 hover:underline">
                    <strong className="num min-w-8 text-right text-xl">{number(j.n ?? 0)}</strong>{' '}
                    {j.label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-soft">Không có việc nào đang chờ.</p>
          )}
          {todo.lowVariants.length || todo.lowMaterials.length ? (
            <>
              <h2 className="mt-7 mb-2 text-xl font-bold">Sắp hết</h2>
              <ul className="space-y-1.5">
                {todo.lowVariants.map((v) => (
                  <li key={v.id + v.variant}>
                    <Link
                      href={`/quan-ly/san-pham/${v.id}`}
                      className="flex justify-between gap-3 hover:underline"
                    >
                      <span className="min-w-0 truncate">
                        {v.name}, {v.variant}
                      </span>
                      <span className="num font-semibold">{v.stock}</span>
                    </Link>
                  </li>
                ))}
                {todo.lowMaterials.map((m) => (
                  <li key={m.id}>
                    <Link
                      href="/quan-ly/kho"
                      className="flex justify-between gap-3 hover:underline"
                    >
                      <span className="min-w-0 truncate">{m.name}</span>
                      <span className="num font-semibold">
                        {m.stock} {m.unit}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      </div>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[1fr_1.4fr]">
        <section aria-labelledby="chi-khoan">
          <h2 id="chi-khoan" className="mb-4 text-xl font-bold">
            Tiền chi vào đâu
          </h2>
          <CategoryBars
            rows={s.byCategory.filter((c) => c.kind === 'chi')}
            color="#E2620E"
            empty="Chưa chi khoản nào trong khoảng này."
          />
        </section>
        <section aria-labelledby="lai-mon" className="min-w-0">
          <h2 id="lai-mon" className="mb-2 text-xl font-bold">
            Món nào lãi nhất
          </h2>
          {margins.length ? (
            <div className="overflow-x-auto">
              <table className="num w-full min-w-md">
                <thead>
                  <tr className="border-line border-b">
                    <th className={th}>Món</th>
                    <th className={`${th} text-right`}>Bán</th>
                    <th className={`${th} text-right`}>Doanh thu</th>
                    <th className={`${th} text-right`}>Lãi gộp</th>
                  </tr>
                </thead>
                <tbody>
                  {margins
                    .toSorted((a, b) => b.revenue - b.cost - (a.revenue - a.cost))
                    .slice(0, 8)
                    .map((m) => (
                      <tr key={m.name} className="border-line border-b last:border-0">
                        <td className={td}>{m.name}</td>
                        <td className={`${td} text-right`}>{m.qty}</td>
                        <td className={`${td} text-right`}>{money(m.revenue)}</td>
                        <td className={`${td} text-right font-semibold`}>
                          {money(m.revenue - m.cost)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-soft">Chưa có đơn nào thu tiền trong khoảng này.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  prev,
  good,
}: {
  label: string;
  value: number;
  prev: number | null;
  good: 'up' | 'down';
}) {
  const diff = prev ? (value - prev) / Math.abs(prev) : null;
  const better = diff !== null && (good === 'up' ? diff >= 0 : diff <= 0);
  return (
    <div>
      <dt className="text-soft">{label}</dt>
      <dd className="num mt-1 text-[1.75rem] leading-tight font-bold">{money(value)}</dd>
      <dd className="text-soft mt-1 text-[0.95rem]">
        {diff === null ? (
          prev === null ? (
            'từ đầu năm'
          ) : (
            'kỳ trước chưa có số liệu'
          )
        ) : (
          <>
            <strong className={better ? 'text-la' : 'text-do'}>
              {diff >= 0 ? 'tăng' : 'giảm'} {Math.abs(diff * 100).toFixed(0)}%
            </strong>{' '}
            so với kỳ trước
          </>
        )}
      </dd>
    </div>
  );
}
