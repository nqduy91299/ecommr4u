import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { ZodError, z } from 'zod';
import { UserError } from '../services/errors';

export type Result<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string; field?: string };

/** Bọc một hành động: lỗi người dùng trả nguyên câu, lỗi lạ chỉ ghi log. */
export async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof UserError) return { ok: false, error: e.message, field: e.field };
    if (e instanceof ZodError) {
      const i = e.issues[0];
      return { ok: false, error: i.message, field: String(i.path[0] ?? '') };
    }
    console.error(e);
    return {
      ok: false,
      error: 'Có lỗi phía máy chủ, thao tác chưa được lưu. Bạn thử lại sau ít phút.',
    };
  }
}

/** Số tiền gõ tay: nhận "285.000", "285000đ". */
export const moneyField = (label: string, min = 0) =>
  z
    .string()
    .transform((s) => s.replace(/[^\d]/g, ''))
    .transform((s) => (s === '' ? 0 : Number(s)))
    .refine((n) => Number.isSafeInteger(n) && n >= min && n < 1e10, {
      error: `${label} chưa đúng.`,
    });
export const intField = (label: string, min = 0, max = 100000) =>
  z.coerce
    .number({ error: `${label} phải là số.` })
    .int(`${label} phải là số nguyên.`)
    .min(min, `${label} nhỏ nhất là ${min}.`)
    .max(max, `${label} lớn nhất là ${max}.`);
export const textField = (label: string, max: number, min = 0) =>
  z
    .string()
    .trim()
    .min(min, `Bạn điền ${label} giúp shop.`)
    .max(max, `${label} dài quá ${max} ký tự.`);
export const formObject = (f: FormData) =>
  Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === 'string'));
