import { Builder, type ModelData } from './builder';
import { type V3, add, cross, lerp, mul, norm, rng, smooth } from './math';

/** Biên dạng quả trứng: bán kính R, cao H, `belly` < 0.5 thì bụng phệ xuống dưới. */
function egg(R: number, H: number, belly = 0.5, y0 = 0, sq = 1): [number, number][] {
  const out: [number, number][] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI;
    const s = Math.sin(a);
    const y = s < 0 ? belly * H * (1 + s) : belly * H + (1 - belly) * H * s;
    out.push([R * Math.max(0.0, Math.cos(a)) ** sq, y0 + y]);
  }
  return out;
}

export interface ModelDef {
  id: string;
  name: string;
  /** Tên từng chi tiết theo thứ tự ô màu; ô không có tên thì khách không đổi được. */
  parts: { name: string; color: string }[];
  /** Màu phụ kiện cố định (mắt nhựa...), nối sau `parts`. */
  fixed?: string[];
  /** Góc nhìn đẹp nhất, dùng chung cho ảnh chụp và khung 3D. */
  view?: { yaw?: number; pitch?: number };
  build: () => ModelData;
}

const EYE = '#17131F';

const bear: ModelDef = {
  id: 'gau',
  name: 'Gấu',
  parts: [
    { name: 'Thân và đầu', color: '#C98A4B' },
    { name: 'Mõm và lòng tai', color: '#FFE9B8' },
    { name: 'Khăn quàng', color: '#E23B3B' },
  ],
  fixed: [EYE],
  build() {
    const b = new Builder();
    b.lathe(egg(3.5, 7.2, 0.4, 0.35), { slot: 0, sz: 0.92 });
    for (const s of [-1, 1])
      b.lathe(egg(1.55, 3.9, 0.45), { slot: 0, at: [s * 2.0, 1.45, 0.9], rx: 1.32, ry: s * 0.34 });
    b.lathe(egg(4.35, 7.7, 0.47), { slot: 0, at: [0, 6.3, 0.1], sx: 1.06, sz: 0.94 });
    b.lathe(egg(1.5, 1.45, 0.3), { slot: 1, at: [0, 8.7, 3.55], rx: 1.45, sx: 1.22 });
    for (const s of [-1, 1]) {
      b.lathe(egg(1.5, 2.7, 0.52), { slot: 0, at: [s * 3.05, 12.2, 0], rz: -s * 0.62, sz: 0.62 });
      b.lathe(egg(0.95, 1.0, 0.4), { slot: 1, at: [s * 3.6, 13.35, 0.62], rx: 1.45, ry: s * 0.12 });
      b.lathe(egg(1.15, 4.3, 0.4), { slot: 0, at: [s * 2.75, 6.6, 0.5], rx: 2.75, rz: s * 0.62 });
    }
    // Khăn: một vòng quấn cổ và hai đuôi buông.
    b.tube(ring(3.05, 6.75, 0.1, 0.12), 0.82, { slot: 2, flat: 0.8, keep: true, open: true });
    b.tube(
      [
        [1.4, 6.8, 2.9],
        [1.9, 5.6, 3.55],
        [2.1, 4.0, 3.75],
        [2.0, 2.9, 3.7],
      ],
      0.78,
      { slot: 2, flat: 0.42, keep: true },
    );
    b.eyes(1.95, 10.3, 0.82, 3);
    b.solid([0, 9.5, 5.08], [1.05, 0.72, 0.6], 3, { dir: [0, 0.3, 1] });
    b.sew(
      [
        [0, 9.2],
        [0, 8.6],
      ],
      0.09,
      3,
    );
    b.sew(
      [
        [-0.72, 8.35],
        [-0.36, 8.14],
        [0, 8.6],
        [0.36, 8.14],
        [0.72, 8.35],
      ],
      0.09,
      3,
    );
    return b.build();
  },
};

const bunny: ModelDef = {
  id: 'tho',
  name: 'Thỏ',
  parts: [
    { name: 'Thân và đầu', color: '#FFF6E6' },
    { name: 'Yếm', color: '#8FCBF2' },
    { name: 'Lòng tai và má', color: '#FFB1C6' },
  ],
  fixed: [EYE],
  build() {
    const b = new Builder();
    b.lathe(egg(3.2, 6.8, 0.38, 0.3), {
      slot: (_, th, t) => {
        const front = Math.cos(th + Math.PI / 2);
        return t < 0.52 || (t < 0.76 && front > 0.45) ? 1 : 0;
      },
    });
    for (const s of [-1, 1])
      b.lathe(egg(1.35, 3.4, 0.5), { slot: 0, at: [s * 1.8, 1.25, 1.2], rx: 1.4, ry: s * 0.25 });
    b.lathe(egg(3.75, 6.6, 0.45), { slot: 0, at: [0, 5.85, 0.1], sx: 1.05, sz: 0.95 });
    for (const s of [-1, 1]) {
      b.lathe(egg(1.35, 7.6, 0.56), {
        slot: (_, th, t) => (Math.sin(th) < -0.35 && t > 0.14 && t < 0.86 ? 2 : 0),
        at: [s * 1.7, 11.3, -0.2],
        rz: -s * 0.16,
        rx: -0.08,
        sz: 0.5,
        deform: (p) => [p[0] + s * 0.035 * p[1] * p[1] * 0.35, p[1], p[2]],
      });
      b.lathe(egg(0.95, 3.8, 0.4), { slot: 0, at: [s * 2.45, 6.1, 0.6], rx: 2.7, rz: s * 0.5 });
      b.lathe(egg(0.72, 0.6, 0.4), { slot: 2, at: [s * 2.35, 8.15, 2.95], rx: 1.35, ry: s * 0.62 });
      // Quai yếm
      b.cord(
        [
          [s * 1.25, 4.5, 2.85],
          [s * 1.55, 5.5, 2.4],
          [s * 1.6, 6.3, 1.9],
        ],
        0.2,
        1,
      );
    }
    b.lathe(egg(1.15, 2.1, 0.5), { slot: 0, at: [0, 1.9, -3.0], rx: -1.2 });
    b.eyes(1.5, 9.15, 0.78, 3);
    b.sew(
      [
        [-0.3, 8.65],
        [0, 8.42],
        [0.3, 8.65],
      ],
      0.13,
      2,
    );
    b.sew(
      [
        [-0.55, 7.95],
        [-0.26, 7.8],
        [0, 8.15],
        [0.26, 7.8],
        [0.55, 7.95],
      ],
      0.085,
      3,
    );
    return b.build();
  },
};

const octopus: ModelDef = {
  id: 'bach-tuoc',
  name: 'Bạch tuộc',
  view: { pitch: 0.28 },
  parts: [
    { name: 'Đầu', color: '#B79AE0' },
    { name: 'Xúc tu', color: '#6B3FA0' },
    { name: 'Má', color: '#FFB1C6' },
  ],
  fixed: [EYE],
  build() {
    const b = new Builder();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = i % 2 ? 1 : 0.9;
      const at = (r: number, y: number, tw = 0): V3 => [c * r * k - s * tw, y, s * r * k + c * tw];
      b.tube(
        [
          at(1.6, 2.3),
          at(3.3, 1.05),
          at(4.9, 0.8),
          at(6.1, 1.35, 0.35),
          at(6.2, 2.35, 0.75),
          at(5.35, 2.5, 0.85),
        ],
        (t) => lerp(1.12, 0.42, t),
        { slot: 1 },
      );
    }
    b.lathe(egg(4.4, 8.0, 0.52, 1.5, 0.92), { slot: 0 });
    b.eyes(1.75, 4.95, 1.0, 3);
    for (const s of [-1, 1])
      b.lathe(egg(0.8, 0.55, 0.4), { slot: 2, at: [s * 2.75, 4.0, 3.15], rx: 1.45, ry: s * 0.7 });
    b.sew(
      [
        [-0.65, 4.3],
        [-0.32, 4.02],
        [0, 3.92],
        [0.32, 4.02],
        [0.65, 4.3],
      ],
      0.1,
      3,
    );
    return b.build();
  },
};

const chick: ModelDef = {
  id: 'ga-con',
  name: 'Gà con',
  parts: [
    { name: 'Thân', color: '#FFE04A' },
    { name: 'Mỏ và chân', color: '#F47B20' },
    { name: 'Mào', color: '#E23B3B' },
  ],
  fixed: [EYE],
  build() {
    const b = new Builder();
    for (const s of [-1, 1])
      b.lathe(egg(1.15, 2.4, 0.55), {
        slot: 1,
        at: [s * 1.55, 0.42, 0.9],
        rx: 1.45,
        ry: s * 0.3,
        sz: 0.42,
      });
    b.lathe(egg(4.2, 8.8, 0.38, 0.4), { slot: 0, sz: 0.96 });
    for (const s of [-1, 1])
      b.lathe(egg(1.55, 3.7, 0.55), {
        slot: 0,
        at: [s * 3.55, 5.5, 0],
        rz: s * 2.62,
        sz: 0.42,
        sx: 1,
      });
    b.lathe(
      [
        [1.0, 0],
        [0.88, 0.4],
        [0.5, 0.95],
        [0.05, 1.3],
      ],
      { slot: 1, at: [0, 5.55, 3.7], rx: 1.5, sx: 1.3, w: 0.42, h: 0.38 },
    );
    for (const [x, h, z] of [
      [-0.75, 1.5, 0],
      [0, 2.1, 0],
      [0.75, 1.5, 0],
    ])
      b.lathe(egg(0.55, h, 0.55), { slot: 2, at: [x, 8.6, z], rz: -x * 0.35 });
    b.eyes(1.6, 6.5, 0.82, 3);
    return b.build();
  },
};

const cactus: ModelDef = {
  id: 'xuong-rong',
  name: 'Xương rồng',
  parts: [
    { name: 'Thân cây', color: '#3E9B5B' },
    { name: 'Chậu', color: '#FF7F6B' },
    { name: 'Hoa', color: '#F0508C' },
    { name: 'Đất', color: '#6B4226' },
  ],
  fixed: ['#FFF6E6'],
  build() {
    const b = new Builder();
    b.lathe(
      [
        [0.1, 0.25],
        [1.6, 0.25],
        [2.7, 0.3],
        [2.95, 0.9],
        [3.35, 3.4],
        [3.45, 4.0],
      ],
      { slot: 1 },
    );
    b.tube(ring(3.42, 4.25, 0, 0), 0.62, { slot: 1, keep: true, open: true });
    b.lathe(
      [
        [3.25, 4.2],
        [2.2, 4.45],
        [1.0, 4.6],
        [0.1, 4.65],
      ],
      { slot: 3 },
    );
    const ribs = 9;
    b.lathe(egg(2.65, 8.6, 0.5, 3.6, 0.72), {
      slot: 0,
      deform: (p) => {
        const a = Math.atan2(p[2], p[0]);
        const k = 1 + 0.13 * Math.cos(a * ribs) * smooth(Math.hypot(p[0], p[2]) / 1.6);
        return [p[0] * k, p[1], p[2] * k];
      },
    });
    b.tube(
      [
        [2.2, 6.6, 0.2],
        [3.7, 6.7, 0.35],
        [4.55, 7.6, 0.4],
        [4.65, 9.3, 0.4],
        [4.6, 9.9, 0.4],
      ],
      1.15,
      { slot: 0 },
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.lathe(egg(0.62, 1.6, 0.6), {
        slot: 2,
        at: [0.15 + Math.cos(a) * 0.35, 12.0, Math.sin(a) * 0.35],
        rx: 1.05,
        ry: Math.PI / 2 - a,
        sz: 0.5,
      });
    }
    b.lathe(egg(0.55, 0.8, 0.5), { slot: 4, at: [0.15, 12.25, 0], keep: true });
    // Gai: mấy mũi thêu chữ V nhỏ.
    const r = rng(5);
    for (let i = 0; i < 26; i++) {
      const rib = Math.floor(r() * ribs);
      const a = (rib / ribs) * Math.PI * 2;
      const y = 5.6 + r() * 5.2;
      const R = 2.65 * Math.cos(Math.asin((y - 7.9) / 4.3)) ** 0.72 * 1.13 + 0.42;
      const p: V3 = [Math.cos(a) * R, y, Math.sin(a) * R];
      const o: V3 = [Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12];
      const s: V3 = mul([-Math.sin(a), 0, Math.cos(a)], 0.2);
      b.cord([add(add(p, o), s), p, add(add(p, o), mul(s, -1))], 0.07, 4, 0.12);
    }
    return b.build();
  },
};

const tulip: ModelDef = {
  id: 'tulip',
  name: 'Bó tulip',
  parts: [
    { name: 'Hoa giữa', color: '#F0508C' },
    { name: 'Hoa hai bên', color: '#FFE04A' },
    { name: 'Thân và lá', color: '#3E9B5B' },
    { name: 'Nơ', color: '#FFF6E6' },
  ],
  build() {
    const b = new Builder(0.56, 0.52);
    const heads: [V3, V3, number][] = [
      [[0, 14.6, 0.5], [0, 0.4, 0.4], 0],
      [[-3.3, 12.9, 0.7], [-1.0, 0.4, 0.5], 1],
      [[3.3, 13.1, 0.4], [1.0, 0.4, 0.3], 1],
      [[-1.6, 13.3, -2.3], [-0.6, 0.4, -0.7], 0],
      [[1.9, 12.2, 2.6], [0.6, 0.4, 0.9], 0],
    ];
    for (const [top, foot] of heads)
      b.tube(
        [
          foot,
          [foot[0] * 0.8, 4.5, foot[2] * 0.8],
          [top[0] * 0.55, 9, top[2] * 0.55],
          [top[0] * 0.96, top[1], top[2] * 0.96],
        ],
        0.42,
        { slot: 2, w: 0.6 },
      );
    for (const [x, z, k, y] of [
      [-1.7, 0.9, -1, 10.6],
      [1.9, 0.5, 1, 10.0],
      [0.4, -1.8, 0.2, 9.6],
    ]) {
      b.tube(
        [
          [x * 0.35, 1.4, z * 0.5],
          [x * 1.1, 4.8, z],
          [x * 1.9 + k * 0.6, 8.0, z * 1.4],
          [x * 2.1 + k * 1.6, y, z * 1.7],
        ],
        (t) => 0.25 + 1.15 * Math.sin(Math.PI * Math.min(0.97, t * 0.93 + 0.05)),
        { slot: 2, flat: 0.28 },
      );
    }
    for (const [top, , slot] of heads) {
      const tilt = Math.hypot(top[0], top[2]) * 0.07;
      const dir = Math.atan2(top[0], top[2]);
      b.lathe(egg(1.62, 3.9, 0.42, 0, 0.75), {
        slot,
        at: [top[0], top[1] - 0.2, top[2]],
        rx: tilt,
        ry: dir,
        deform: (p) => {
          // Ba cánh úp vào nhau ở miệng hoa.
          const a = Math.atan2(p[2], p[0]);
          const u = smooth((p[1] - 1.2) / 2.6);
          const k = 1 + 0.2 * u * Math.cos(a * 3 + 0.5);
          return [p[0] * k, p[1] + 0.55 * u * Math.cos(a * 3 + 0.5), p[2] * k];
        },
      });
    }
    b.tube(ring(1.0, 5.1, 0, 0), 0.42, { slot: 3, keep: true, flat: 1.3, open: true });
    for (const s of [-1, 1]) {
      b.tube(
        [
          [0, 5.1, 1.3],
          [s * 1.5, 6.2, 1.7],
          [s * 2.5, 5.4, 1.7],
          [s * 1.5, 4.6, 1.7],
          [0, 5.05, 1.4],
        ],
        0.36,
        { slot: 3, keep: true },
      );
      b.tube(
        [
          [s * 0.1, 5.0, 1.45],
          [s * 0.7, 3.7, 1.75],
          [s * 1.0, 2.5, 1.85],
        ],
        0.36,
        { slot: 3, keep: true },
      );
    }
    return b.build();
  },
};

const bag: ModelDef = {
  id: 'tui-soc',
  name: 'Túi kẻ sọc',
  parts: [
    { name: 'Sọc đậm', color: '#2458D3' },
    { name: 'Sọc sáng', color: '#FFF6E6' },
    { name: 'Đáy và quai', color: '#F47B20' },
  ],
  build() {
    const b = new Builder(0.86, 0.8);
    b.lathe(
      [
        [0.1, 0.3],
        [3.2, 0.3],
        [5.4, 0.4],
        [6.1, 1.2],
        [6.5, 4.2],
        [6.45, 8.0],
        [6.15, 11.8],
        [6.05, 12.9],
      ],
      {
        slot: (i, _, t) => (t < 0.42 || t > 0.94 ? 2 : Math.floor(i / 2) % 2),
        hollow: true,
        sx: 1.18,
        sz: 0.52,
        deform: (p) => [p[0], p[1] - 0.35 * smooth(p[1] / 12) * Math.cos(p[0] * 0.4) * 0.6, p[2]],
      },
    );
    for (const s of [-1, 1])
      b.tube(
        [
          [-3.9, 11.4, s * 2.6],
          [-3.75, 14.4, s * 2.35],
          [-2.2, 17.6, s * 1.6],
          [0, 18.6, s * 1.35],
          [2.2, 17.6, s * 1.6],
          [3.75, 14.4, s * 2.35],
          [3.9, 11.4, s * 2.6],
        ],
        0.62,
        { slot: 2, flat: 0.62, hollow: true, w: 0.78, h: 0.74 },
      );
    return b.build();
  },
};

const hat: ModelDef = {
  id: 'non-bucket',
  name: 'Nón bucket',
  view: { pitch: 0.3 },
  parts: [
    { name: 'Chóp nón', color: '#A8E0C2' },
    { name: 'Vành nón', color: '#0C7C86' },
    { name: 'Viền', color: '#FFE04A' },
  ],
  build() {
    const b = new Builder(0.92, 0.86);
    b.lathe(
      [
        [10.2, 0.9],
        [8.9, 1.9],
        [7.4, 3.1],
        [6.75, 4.2],
      ],
      { slot: (i) => (i === 0 ? 2 : 1), hollow: true },
    );
    b.lathe(
      [
        [6.72, 4.1],
        [6.7, 6.2],
        [6.45, 8.8],
        [5.9, 10.2],
        [4.2, 11.0],
        [2.0, 11.3],
        [0.1, 11.35],
      ],
      { slot: (i) => (i === 1 ? 2 : 0), hollow: true },
    );
    return b.build();
  },
};

const strawberry: ModelDef = {
  id: 'moc-khoa-dau',
  name: 'Móc khoá dâu',
  view: { yaw: -0.3 },
  parts: [
    { name: 'Quả dâu', color: '#E23B3B' },
    { name: 'Cuống lá', color: '#3E9B5B' },
    { name: 'Hạt', color: '#FFE9B8' },
    { name: 'Dây treo', color: '#FFF6E6' },
  ],
  build() {
    const b = new Builder(0.46, 0.42);
    const prof: [number, number][] = [
      [0.05, 0.25],
      [0.75, 0.45],
      [1.5, 1.3],
      [2.15, 2.6],
      [2.35, 3.7],
      [1.95, 4.75],
      [1.0, 5.2],
      [0.05, 5.25],
    ];
    b.lathe(prof, { slot: 0 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      b.tube(
        [
          [c * 0.3, 5.35, s * 0.3],
          [c * 1.3, 5.45, s * 1.3],
          [c * 2.15, 4.85, s * 2.15],
          [c * 2.55, 4.05, s * 2.55],
        ],
        (t) => 0.16 + 0.55 * Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.85)),
        { slot: 1, flat: 0.32, keep: true },
      );
    }
    b.tube(
      [
        [0, 5.2, 0],
        [0.05, 5.9, 0],
        [0, 6.4, 0],
      ],
      0.34,
      { slot: 1, keep: true },
    );
    const seeds = 5;
    for (let r = 0; r < seeds; r++)
      for (let k = 0; k < 9; k++) {
        const y = 1.15 + r * 0.72;
        const R = [1.42, 1.86, 2.19, 2.38, 2.28][r] + 0.2;
        const a = ((k + (r % 2) * 0.5) / 9) * Math.PI * 2;
        const p: V3 = [Math.cos(a) * R, y, Math.sin(a) * R];
        b.cord([add(p, [0, 0.13, 0]), add(p, [0, -0.13, 0])], 0.08, 2, 0.2);
      }
    const loop: V3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2 - Math.PI / 2;
      loop.push([Math.cos(a) * 1.0, 7.75 + Math.sin(a) * 1.45, Math.sin(a * 2) * 0.08]);
    }
    b.cord(loop, 0.17, 3, 0.26);
    return b.build();
  },
};

const coaster: ModelDef = {
  id: 'lot-ly-hoa',
  name: 'Lót ly hoa cúc',
  view: { pitch: 0.26 },
  parts: [
    { name: 'Nhuỵ', color: '#F7B71D' },
    { name: 'Cánh hoa', color: '#FFF6E6' },
    { name: 'Viền', color: '#2458D3' },
  ],
  build() {
    const b = new Builder(0.6, 0.56);
    const petals = 8;
    const flower = (put: (p: V3) => V3) => {
      const o = put([0, 0, 0]);
      const u = put([0, 1, 0]);
      const face: V3 = [u[0] - o[0], u[1] - o[1], u[2] - o[2]];
      const disc = (r0: number, r1: number, slot: number, y: number, dome: number, wave: number) =>
        b.rounds(
          r1 - r0,
          (t) => lerp(r0, r1, t),
          (t, th) => {
            const R = lerp(r0, r1, t);
            const k = 1 + wave * smooth((R - 1.6) / 3.4) * Math.abs(Math.cos((th * petals) / 2));
            return put([
              Math.cos(th) * R * k,
              y + dome * Math.cos((R / r1) * 1.5),
              -Math.sin(th) * R * k,
            ]);
          },
          { slot, hollow: true, face },
        );
      disc(0.05, 1.75, 0, 0.35, 0.3, 0);
      disc(1.72, 4.3, 1, 0.3, 0, 0.13);
      disc(4.28, 5.2, 2, 0.3, 0, 0.13);
    };
    flower((p) => p);
    // Chiếc thứ hai dựng tựa phía sau cho thấy mặt hoa.
    const c = Math.cos(1.22);
    const s = Math.sin(1.22);
    flower((p) => [p[0] - 1.2, p[1] * c - p[2] * s + 5.9, p[1] * s + p[2] * c - 4.6]);
    return b.build();
  },
};

const whale: ModelDef = {
  id: 'ca-voi',
  name: 'Cá voi',
  view: { yaw: -0.8 },
  parts: [
    { name: 'Lưng và vây', color: '#2458D3' },
    { name: 'Bụng', color: '#FFF6E6' },
    { name: 'Tia nước', color: '#8FCBF2' },
  ],
  fixed: [EYE],
  build() {
    const b = new Builder();
    const prof: [number, number][] = [
      [0.05, 0],
      [1.9, 0.35],
      [3.3, 1.5],
      [3.95, 3.3],
      [3.75, 5.6],
      [2.75, 8.2],
      [1.55, 10.3],
      [0.85, 11.8],
    ];
    b.lathe(prof, {
      slot: (_, th, t) => (Math.sin(th) > 0.3 + t * 0.4 && t > 0.06 ? 1 : 0),
      at: [0, 3.85, 5.0],
      rx: -Math.PI / 2,
      deform: (p) => [p[0], p[1], p[2] + 0.028 * p[1] * p[1] * (p[1] > 4 ? 1 : p[1] / 4)],
    });
    for (const s of [-1, 1]) {
      b.tube(
        [
          [0, 7.7, -6.2],
          [s * 1.5, 8.2, -6.9],
          [s * 2.9, 8.9, -7.2],
          [s * 3.6, 9.3, -7.1],
        ],
        (t) => lerp(1.15, 0.45, t),
        { slot: 0, flat: 0.4 },
      );
      b.tube(
        [
          [s * 3.3, 2.6, 2.0],
          [s * 4.6, 1.7, 1.2],
          [s * 5.3, 1.0, 0.3],
        ],
        (t) => lerp(1.1, 0.5, t),
        { slot: 0, flat: 0.42 },
      );
    }
    for (const k of [-1, 0, 1])
      b.cord(
        [
          [0, 7.6, 1.6],
          [k * 0.35, 8.8, 1.6],
          [k * 1.2, 10.1 - Math.abs(k) * 0.4, 1.6],
          [k * 1.9, 9.5 - Math.abs(k) * 0.3, 1.6],
        ].slice(0, k ? 4 : 3) as V3[],
        0.24,
        2,
      );
    b.eyes(2.5, 4.5, 0.85, 3, 0.9);
    b.sew(
      [
        [-1.9, 3.5],
        [-1.0, 3.05],
        [0, 2.9],
        [1.0, 3.05],
        [1.9, 3.5],
      ],
      0.1,
      3,
    );
    return b.build();
  },
};

const frog: ModelDef = {
  id: 'ech',
  name: 'Ếch',
  parts: [
    { name: 'Thân', color: '#8CC63F' },
    { name: 'Bụng', color: '#FFE9B8' },
    { name: 'Má', color: '#FFB1C6' },
  ],
  fixed: [EYE],
  build() {
    const b = new Builder();
    b.lathe(egg(3.5, 6.0, 0.4, 0.3), {
      slot: (_, th, t) => (Math.cos(th + Math.PI / 2) > 0.42 && t > 0.12 && t < 0.9 ? 1 : 0),
      sz: 0.95,
    });
    for (const s of [-1, 1]) {
      b.tube(
        [
          [s * 2.4, 1.6, -0.4],
          [s * 4.4, 2.0, 0.2],
          [s * 4.9, 1.0, 1.9],
          [s * 3.9, 0.55, 3.5],
        ],
        (t) => lerp(1.45, 0.75, t),
        { slot: 0 },
      );
      b.tube(
        [
          [s * 2.6, 4.6, 0.6],
          [s * 3.3, 3.2, 2.2],
          [s * 2.4, 1.7, 3.6],
        ],
        (t) => lerp(0.95, 0.7, t),
        { slot: 0 },
      );
    }
    b.lathe(egg(4.4, 6.0, 0.45), { slot: 0, at: [0, 5.1, 0.3], sx: 1.1, sz: 0.92 });
    for (const s of [-1, 1]) {
      b.lathe(egg(1.35, 2.6, 0.5), { slot: 0, at: [s * 2.35, 9.7, 0.9], rz: -s * 0.22 });
      b.lathe(egg(0.78, 0.55, 0.4), { slot: 2, at: [s * 3.35, 7.35, 3.1], rx: 1.4, ry: s * 0.62 });
    }
    b.eyes(2.5, 11.05, 1.15, 3, 0.2);
    b.sew(
      [
        [-2.0, 8.1],
        [-1.0, 7.55],
        [0, 7.4],
        [1.0, 7.55],
        [2.0, 8.1],
      ],
      0.11,
      3,
    );
    return b.build();
  },
};

export const MODELS: ModelDef[] = [
  bear,
  bunny,
  frog,
  octopus,
  whale,
  chick,
  cactus,
  tulip,
  bag,
  hat,
  strawberry,
  coaster,
];
export const VIEW = { yaw: -0.42, pitch: 0.2 };
export const modelById = (id: string | null | undefined) => MODELS.find((m) => m.id === id);
/** Bảng màu đầy đủ cho sân khấu: màu khách chọn rồi tới màu phụ kiện. */
export const paletteOf = (m: ModelDef, colors?: readonly (string | undefined)[]) => [
  ...m.parts.map((p, i) => colors?.[i] ?? p.color),
  ...(m.fixed ?? []),
];

function ring(r: number, y: number, z: number, tilt: number): V3[] {
  const out: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI;
    out.push([Math.sin(a) * r, y - Math.cos(a) * r * tilt, z + Math.cos(a) * r]);
  }
  return out;
}

/** Cuộn len: các vòng quấn theo đường tròn lớn, lớp ngoài nằm cuối để rút ra trước. */
export function yarnBall(R: number, slot: number, seed = 3): ModelData {
  const b = new Builder();
  const r = rng(seed);
  const wraps: V3[][] = [];
  for (const [k, n] of [
    [0.62, 14],
    [0.82, 22],
    [0.99, 34],
  ] as const) {
    let axis: V3 = norm([r() - 0.5, r() - 0.5, r() - 0.5]);
    for (let i = 0; i < n; i++) {
      // Quấn vài vòng cùng hướng rồi đổi hướng, như quấn tay.
      if (i % 5 === 0) axis = norm([r() - 0.5, (r() - 0.5) * 1.2, r() - 0.5]);
      const off = ((i % 5) - 2) * 0.19;
      const u = norm(cross(axis, Math.abs(axis[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
      const v = cross(axis, u);
      const c = Math.sqrt(1 - off * off);
      const pts: V3[] = [];
      const st = r() * 6.28;
      for (let q = 0; q <= 18; q++) {
        const a = st + (q / 18) * Math.PI * 2;
        const wob = 1 + 0.018 * Math.sin(a * 3 + i);
        pts.push(
          mul(
            add(add(mul(u, Math.cos(a) * c), mul(v, Math.sin(a) * c)), mul(axis, off)),
            R * k * wob,
          ),
        );
      }
      wraps.push(pts);
    }
  }
  wraps.forEach((w) => b.cord(w, 0.2, slot, 0.5));
  const m = b.build();
  // Dùng lại đường ống vẽ mũi móc: cuộn len chỉ gồm sợi.
  const f = new Float32Array(m.cords.data);
  const tips = new Float32Array(m.cords.count * 3);
  for (let i = 0; i < m.cords.count; i++) tips.set(f.subarray(i * 9, i * 9 + 3), i * 3);
  return { ...m, stitches: m.cords, tips, radius: R + 0.15 };
}
