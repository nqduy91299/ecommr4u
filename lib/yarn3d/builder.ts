import {
  type Place,
  type V3,
  add,
  clamp,
  cross,
  dot,
  len,
  mul,
  norm,
  place,
  quatFromBasis,
  rng,
  sub,
} from './math';

/** 36 byte mỗi mũi: vị trí 3f, xoay 4×i16, cỡ 2f, meta 4×u8, cỡ sâu 1f. */
export const STRIDE = 36;

export interface Batch {
  data: ArrayBuffer;
  count: number;
}
export interface ModelData {
  stitches: Batch;
  cords: Batch;
  solids: Batch;
  /** Mốc tiến độ 0..1 mà từng khối đặc (mắt, chậu...) xuất hiện. */
  solidAt: Float32Array;
  /** Đầu sợi tại mũi thứ i, để sợi len chạy theo khi đang móc. */
  tips: Float32Array;
  center: V3;
  radius: number;
  height: number;
  footprint: number;
  halfWidth: number;
  slots: number;
}

type SlotFn = number | ((round: number, th: number, t: number, j: number) => number);
interface RoundOpts {
  slot: SlotFn;
  /** Rộng và cao một mũi, đơn vị cm. */
  w?: number;
  h?: number;
  /** Không tự loại mũi nằm khuất trong chi tiết khác. */
  keep?: boolean;
  /** Món rỗng (nón, túi): không nhồi bông, không che chi tiết khác. */
  hollow?: boolean;
  /** Mặt phải của tấm phẳng, khi không có "phía ngoài" rõ ràng. */
  face?: V3;
}
interface Occ {
  c: V3;
  r: number;
  part: number;
  slot: number;
}
interface Inst {
  p: V3;
  x: V3;
  y: V3;
  z: V3;
  w: number;
  h: number;
  d: number;
  slot: number;
  part: number;
  ao: number;
}

const TAU = Math.PI * 2;

/** Dựng một món len bằng đúng cách người ta móc: từng vòng xoắn ốc, từng mũi. */
export class Builder {
  private st: Inst[] = [];
  private cd: Inst[] = [];
  private so: { i: Inst; at: number }[] = [];
  private occ: Occ[] = [];
  private part = 0;
  private maxSlot = 0;

  constructor(
    private w = 0.62,
    private h = 0.56,
  ) {}

  /** Bề mặt móc vòng bất kỳ: P(t, θ), chu vi theo r(t), dài L theo chiều lên hàng. */
  rounds(L: number, r: (t: number) => number, P: (t: number, th: number) => V3, o: RoundOpts) {
    const w = o.w ?? this.w;
    const h = o.h ?? this.h;
    const nR = Math.max(2, Math.round(L / h));
    const part = this.part++;
    let th0 = part * 1.7;
    // Khối cầu nội tiếp dọc trục: vừa để che bóng, vừa làm lõi nhồi bông.
    const skin: V3[] = [];
    if (!o.hollow)
      for (let a = 0; a <= 16; a++) for (let q = 0; q < 8; q++) skin.push(P(a / 16, (q / 8) * TAU));
    for (let k = 1; k < 10 && !o.hollow; k++) {
      const t = k / 10;
      let c: V3 = [0, 0, 0];
      for (let q = 0; q < 8; q++) c = add(c, P(t, (q / 8) * TAU));
      c = mul(c, 1 / 8);
      let rad = Infinity;
      for (const p of skin) rad = Math.min(rad, len(sub(p, c)));
      if (rad > 0.4)
        this.occ.push({
          c,
          r: rad,
          part,
          slot:
            typeof o.slot === 'number' ? o.slot : o.slot(Math.floor(t * nR), Math.PI * 1.5, t, 0),
        });
    }
    for (let i = 0; i < nR; i++) {
      const n = Math.max(5, Math.round((TAU * Math.max(0.05, r((i + 0.5) / nR))) / w));
      for (let j = 0; j < n; j++) {
        const t = clamp((i + (j + 0.5) / n) / nR, 0.002, 0.998);
        const th = th0 + ((j + 0.5) / n) * TAU;
        const e = 0.012;
        const p = P(t, th);
        const dT = sub(P(t, th + e), P(t, th - e));
        const t0 = Math.max(0, t - 0.01);
        const t1 = Math.min(1, t + 0.01);
        const dS = sub(P(t1, th), P(t0, th));
        let x = norm(dT);
        const y0 = norm(dS);
        let z = norm(cross(x, y0));
        // Hướng ra ngoài: so với tâm vòng.
        let c: V3 = [0, 0, 0];
        for (let q = 0; q < 4; q++) c = add(c, P(t, th + (q * TAU) / 4));
        c = mul(c, 0.25);
        const out = o.face ?? sub(p, c);
        if (dot(z, out) < 0 && len(out) > 1e-3) {
          x = mul(x, -1);
          z = mul(z, -1);
        }
        const y = cross(z, x);
        const slot = typeof o.slot === 'number' ? o.slot : o.slot(i, th % TAU, t, j);
        this.maxSlot = Math.max(this.maxSlot, slot);
        this.st.push({
          p,
          x,
          y,
          z,
          // Chặn hai đầu: chỗ gập gắt đạo hàm số cho ra mũi dài bất thường.
          w: clamp((len(dT) / (2 * e)) * (TAU / n), w * 0.55, w * 1.5),
          h: clamp((len(dS) / (t1 - t0)) * (1 / nR), h * 0.7, h * 1.45),
          d: (w + h) / 2,
          slot,
          part: o.keep || o.hollow ? -1 - part : part,
          ao: 1,
        });
      }
      th0 += 0.35 / n;
    }
    return this;
  }

  /** Khối tròn xoay theo biên dạng [bán kính, cao], làm trơn bằng Catmull-Rom. */
  lathe(
    pts: [number, number][],
    o: RoundOpts &
      Place & {
        /** Ép dẹt theo trục x và z sau khi xoay tròn. */
        sx?: number;
        sz?: number;
        deform?: (p: V3) => V3;
      },
  ) {
    const curve = catmull(pts);
    const xf = place(o);
    const { sx = 1, sz = 1, deform } = o;
    return this.rounds(
      curve.length,
      (t) => (curve.at(t)[0] * (sx + sz)) / 2,
      (t, th) => {
        const [r, y] = curve.at(t);
        const q: V3 = [r * Math.cos(th) * sx, y, -r * Math.sin(th) * sz];
        return xf(deform ? deform(q) : q);
      },
      o,
    );
  }

  /** Ống móc chạy dọc một đường cong: quai túi, xúc tu, thân hoa. */
  tube(
    pts: V3[],
    r: number | ((t: number) => number),
    o: RoundOpts & { flat?: number; open?: boolean },
  ) {
    const c = catmull3(pts);
    const r0 = typeof r === 'number' ? () => r : r;
    // Hai đầu ống thu mũi tròn lại, trừ khi là vòng khép kín.
    const rf = (t: number) => {
      if (o.open) return r0(t);
      const k = r0(t) / c.length;
      const e = Math.min(1, Math.min(t, 1 - t) / k);
      return Math.max(0.04, r0(t) * Math.sqrt(1 - (1 - e) ** 2));
    };
    const flat = o.flat ?? 1;
    return this.rounds(
      c.length,
      rf,
      (t, th) => {
        const p = c.at(t);
        const d = norm(sub(c.at(Math.min(1, t + 0.01)), c.at(Math.max(0, t - 0.01))));
        const ref: V3 = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const a = norm(cross(ref, d));
        const b = cross(d, a);
        const rr = rf(t);
        return add(p, add(mul(a, Math.cos(th) * rr), mul(b, Math.sin(th) * rr * flat)));
      },
      o,
    );
  }

  /** Sợi thêu hoặc sợi rời đi theo đường điểm. */
  cord(pts: V3[], r: number, slot: number, step = 0.32) {
    const c = catmull3(pts);
    const n = Math.max(2, Math.ceil(c.length / step));
    this.maxSlot = Math.max(this.maxSlot, slot);
    for (let i = 0; i < n; i++) {
      const a = c.at(i / n);
      const b = c.at((i + 1) / n);
      const x = norm(sub(b, a));
      const ref: V3 = Math.abs(x[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
      const z = norm(cross(x, ref));
      this.cd.push({
        p: mul(add(a, b), 0.5),
        x,
        y: cross(z, x),
        z,
        w: len(sub(b, a)) * 1.3,
        h: r * 2,
        d: r * 2,
        slot,
        part: -1,
        ao: 1,
      });
    }
    return this;
  }

  /** Khối đặc: mắt nhựa, chậu, khoen. `dir` là hướng nhìn ra của khối. */
  solid(p: V3, size: V3, slot: number, o: { dir?: V3; at?: number; gloss?: number } = {}) {
    const z = norm(o.dir ?? [0, 0, 1]);
    const ref: V3 = Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const x = norm(cross(ref, z));
    this.maxSlot = Math.max(this.maxSlot, slot);
    this.so.push({
      at: o.at ?? 0.97,
      i: {
        p,
        x,
        y: cross(z, x),
        z,
        w: size[0],
        h: size[1],
        d: size[2],
        slot,
        part: -1,
        ao: o.gloss ?? 1,
      },
    });
    return this;
  }

  /** Độ sâu mặt trước tại (x, y), để mắt và nét thêu bám đúng lên mặt len. */
  private face(x: number, y: number) {
    let z = -Infinity;
    for (const s of this.st)
      if (s.z[2] > 0.15 && Math.hypot(s.p[0] - x, s.p[1] - y) < 0.6) z = Math.max(z, s.p[2]);
    return Number.isFinite(z) ? z : 0;
  }
  /** Cặp mắt nhựa đối xứng qua mặt phẳng x = 0. */
  eyes(x: number, y: number, r: number, slot: number, turn = 0.35) {
    for (const s of [-1, 1])
      this.solid([s * x, y, this.face(s * x, y) + 0.16], [r, r, r * 0.8], slot, {
        dir: [s * turn, 0.05, 1],
      });
    return this;
  }
  /** Nét thêu trên mặt trước, chỉ cần cho toạ độ phẳng. */
  sew(pts: [number, number][], r: number, slot: number) {
    return this.cord(
      pts.map(([x, y]) => [x, y, this.face(x, y) + 0.32] as V3),
      r,
      slot,
      0.14,
    );
  }

  build(): ModelData {
    // Bỏ mũi nằm khuất hẳn trong chi tiết khác, rồi tính bóng tiếp xúc giữa các chi tiết.
    const kept: Inst[] = [];
    for (const s of this.st) {
      const own = s.part < 0 ? -1 - s.part : s.part;
      let hidden = false;
      let ao = 1;
      for (const o of this.occ) {
        if (o.part === own) continue;
        const v = sub(o.c, s.p);
        const d = len(v);
        if (s.part >= 0 && d < o.r - 0.55) {
          hidden = true;
          break;
        }
        const facing = clamp(dot(norm(v), s.z) * 0.8 + 0.35);
        const q = o.r / Math.max(d, o.r * 0.9);
        ao *= 1 - 0.62 * facing * q * q * q * q;
      }
      if (hidden) continue;
      s.ao = clamp(ao, 0.18, 1) * (0.72 + 0.28 * clamp(s.p[1] / 2.2));
      kept.push(s);
    }

    // Lõi nhồi bông: các khối cầu mờ tối màu bên trong, để khe giữa mũi không nhìn xuyên.
    for (const o of this.occ)
      if (o.r > 0.6)
        this.solid(o.c, [(o.r - 0.3) * 2, (o.r - 0.3) * 2, (o.r - 0.3) * 2], o.slot, { gloss: 0 });

    let lo: V3 = [1e9, 1e9, 1e9];
    let hi: V3 = [-1e9, -1e9, -1e9];
    let foot = 0;
    const grow = (p: V3, e: number) => {
      lo = [Math.min(lo[0], p[0] - e), Math.min(lo[1], p[1] - e), Math.min(lo[2], p[2] - e)];
      hi = [Math.max(hi[0], p[0] + e), Math.max(hi[1], p[1] + e), Math.max(hi[2], p[2] + e)];
      if (p[1] < 1.6) foot = Math.max(foot, Math.hypot(p[0], p[2]) + e);
    };
    kept.forEach((s) => grow(s.p, 0.3));
    this.cd.forEach((s) => grow(s.p, 0.1));
    this.so.forEach((s) => s.i.ao && grow(s.i.p, Math.max(s.i.w, s.i.h) * 0.9));

    const center: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    let radius = 0;
    kept.forEach((s) => (radius = Math.max(radius, len(sub(s.p, center)) + 0.4)));
    this.so.forEach(
      (s) => s.i.ao && (radius = Math.max(radius, len(sub(s.i.p, center)) + s.i.w * 0.5)),
    );

    const tips = new Float32Array(kept.length * 3);
    kept.forEach((s, i) => tips.set(add(s.p, mul(s.z, 0.35)), i * 3));
    const solids = this.so.toSorted((a, b) => a.at - b.at);

    return {
      stitches: pack(kept),
      cords: pack(this.cd),
      solids: pack(solids.map((s) => s.i)),
      solidAt: Float32Array.from(solids, (s) => s.at),
      tips,
      center,
      radius,
      height: hi[1] - Math.min(0, lo[1]),
      footprint: Math.max(foot, 1),
      halfWidth: Math.max(Math.abs(lo[0]), Math.abs(hi[0]), Math.abs(lo[2]), Math.abs(hi[2])),
      slots: this.maxSlot + 1,
    };
  }
}

function pack(list: Inst[]): Batch {
  const data = new ArrayBuffer(Math.max(1, list.length) * STRIDE);
  const f = new Float32Array(data);
  const i16 = new Int16Array(data);
  const u8 = new Uint8Array(data);
  const rand = rng(7);
  list.forEach((s, i) => {
    const fo = (i * STRIDE) / 4;
    f[fo] = s.p[0];
    f[fo + 1] = s.p[1];
    f[fo + 2] = s.p[2];
    const q = quatFromBasis(s.x, s.y, s.z);
    for (let k = 0; k < 4; k++) i16[fo * 2 + 6 + k] = Math.round(clamp(q[k], -1, 1) * 32767);
    f[fo + 5] = s.w;
    f[fo + 6] = s.h;
    const b = i * STRIDE + 28;
    u8[b] = s.slot;
    u8[b + 1] = Math.floor(rand() * 255);
    u8[b + 2] = Math.round(clamp(s.ao) * 255);
    u8[b + 3] = 0;
    f[fo + 8] = s.d;
  });
  return { data, count: list.length };
}

/** Catmull-Rom 2D tham số theo độ dài cung. */
function catmull(pts: [number, number][]) {
  const c = catmull3(pts.map(([r, y]) => [r, y, 0]));
  return {
    length: c.length,
    at: (t: number): [number, number] => {
      const p = c.at(t);
      return [Math.max(0.02, p[0]), p[1]];
    },
  };
}
export function catmull3(pts: V3[]) {
  const seg = pts.length - 1;
  const raw = (u: number): V3 => {
    const i = Math.min(seg - 1, Math.floor(u));
    const t = u - i;
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p0 = pts[i - 1] ?? sub(mul(p1, 2), p2);
    const p3 = pts[i + 2] ?? sub(mul(p2, 2), p1);
    const k = (a: number, b: number, c: number, d: number) =>
      0.5 *
      (2 * b +
        (c - a) * t +
        (2 * a - 5 * b + 4 * c - d) * t * t +
        (3 * b - a - 3 * c + d) * t * t * t);
    return [
      k(p0[0], p1[0], p2[0], p3[0]),
      k(p0[1], p1[1], p2[1], p3[1]),
      k(p0[2], p1[2], p2[2], p3[2]),
    ];
  };
  const N = seg * 24;
  const table: { p: V3; s: number }[] = [{ p: raw(0), s: 0 }];
  for (let i = 1; i <= N; i++) {
    const p = raw((i / N) * seg);
    table.push({ p, s: table[i - 1].s + len(sub(p, table[i - 1].p)) });
  }
  const length = table[N].s;
  return {
    length,
    at: (t: number): V3 => {
      const s = clamp(t) * length;
      let lo = 0;
      let hi = N;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (table[m].s <= s) lo = m;
        else hi = m;
      }
      const a = table[lo];
      const b = table[hi];
      const k = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
      return add(a.p, mul(sub(b.p, a.p), k));
    },
  };
}
