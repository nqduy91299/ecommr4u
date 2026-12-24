import { db } from '@/lib/db';
import { WALLET_LABEL, ledgerCategory, showDay, vnDay } from '@/lib/domain';
import { isMonth, monthRange } from '@/lib/period';
import { isAdmin } from '@/lib/server/auth';
import { entriesBetween, toCsv } from '@/lib/services/ledger';

export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response('Bạn cần đăng nhập', { status: 401 });
  const q = new URL(req.url).searchParams.get('thang');
  const month = isMonth(q) ? q : vnDay().slice(0, 7);
  const { from, to } = monthRange(month);
  const rows = await entriesBetween(db, from, to);
  const csv = toCsv(
    ['Ngày', 'Loại', 'Khoản', 'Quỹ', 'Thu', 'Chi', 'Ghi chú'],
    rows
      .toReversed()
      .map((r) => [
        showDay(r.day),
        r.kind === 'thu' ? 'Thu' : 'Chi',
        ledgerCategory(r.category).label,
        WALLET_LABEL[r.wallet],
        r.kind === 'thu' ? r.amount : '',
        r.kind === 'chi' ? r.amount : '',
        r.note,
      ]),
  );
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="thu-chi-${month}.csv"`,
      'cache-control': 'private, no-store',
    },
  });
}
