import type { Batch, ModelData } from './builder';
import { STRIDE } from './builder';
import {
  type Mat4,
  type V3,
  add,
  clamp,
  cross,
  hexToLinear,
  lerp,
  lookAt,
  mat4Mul,
  modelMatrix,
  mul,
  norm,
  ortho,
  perspective,
  rng,
  smooth,
  sub,
  transformPoint,
} from './math';
import {
  DEPTH_FS,
  FUZZ_FS,
  GROUND_FS,
  GROUND_VS,
  PICK_FS,
  SOLID_FS,
  SOLID_VS,
  YARN_FS,
  YARN_VS,
} from './shaders';

const FOV = (26 * Math.PI) / 180;
const SHADOW = 1024;
const SUN: V3 = norm([-0.55, 0.95, 0.62]);
const MAX_COLORS = 12;
/** Hai ô màu cuối dành cho cuộn len và kim móc. */
export const BALL_SLOT = 10;

interface Mesh {
  vbo: WebGLBuffer;
  ibo: WebGLBuffer | null;
  count: number;
}
interface GpuBatch {
  vao: Record<string, WebGLVertexArrayObject>;
  buf: WebGLBuffer;
  count: number;
}
interface GpuModel {
  data: ModelData;
  stitches: GpuBatch;
  cords: GpuBatch;
  solids: GpuBatch;
}
interface Prog {
  p: WebGLProgram;
  u: (name: string) => WebGLUniformLocation | null;
}

export interface StageOptions {
  /** Vẽ xơ len quanh từng mũi. */
  fuzz?: boolean;
  /** Đặt cuộn len cạnh sản phẩm và rút sợi từ đó. */
  ball?: boolean;
  maxDpr?: number;
  preserve?: boolean;
}

/** Sân khấu 3D vẽ khi cần: không có gì chuyển động thì không tốn khung hình nào. */
export class YarnStage {
  private yaw = -0.42;
  private pitch = 0.2;
  private zoom = 1;
  private shift: [number, number] = [0, 0];
  private onFrame: ((s: YarnStage) => void) | null = null;

  private gl: WebGL2RenderingContext;
  private progs!: Record<
    'yarn' | 'fuzz' | 'solid' | 'ground' | 'depth' | 'depthSolid' | 'pick',
    Prog
  >;
  private meshes!: Record<
    'stitch' | 'strand' | 'tail' | 'hair' | 'proxy' | 'ball' | 'hook' | 'slab',
    Mesh
  >;
  private models = new Map<string, GpuModel>();
  private ballBatch: { gpu: GpuBatch; data: ModelData } | null = null;
  private hookBatch: GpuBatch | null = null;
  private phoneBatch: GpuBatch | null = null;
  private _compare = false;
  private groundVao!: WebGLVertexArrayObject;
  private shadowTex!: WebGLTexture;
  private shadowFbo!: WebGLFramebuffer;
  private cur: GpuModel | null = null;
  private colors = new Float32Array(MAX_COLORS * 3);
  private targetColors = new Float32Array(MAX_COLORS * 3);
  private ink: V3 = [0.1, 0.05, 0.25];
  private bounce: V3 = [0.4, 0.3, 0.4];
  private _progress = 1;
  private anim: { from: number; to: number; t0: number; ms: number; done?: () => void } | null =
    null;
  private raf = 0;
  private last = 0;
  private dpr = 1;
  private slow = 0;
  private fuzzOn: boolean;
  private glow = -1;
  private visible = true;
  private disposed = false;
  private hookPos: V3 | null = null;
  private vYaw = 0;
  private vPitch = 0;
  private held = false;
  private frameRadius = 0;
  private frameCenter: V3 = [0, 0, 0];
  private cam: { vp: Mat4; eye: V3 } = { vp: new Float32Array(16), eye: [0, 0, 1] };

  static supported() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return !!gl;
    } catch {
      return false;
    }
  }

  constructor(
    readonly canvas: HTMLCanvasElement,
    private opts: StageOptions = {},
  ) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: !!opts.preserve,
    });
    if (!gl) throw new Error('WebGL2 không khả dụng');
    this.gl = gl;
    this.fuzzOn = opts.fuzz ?? true;
    this.dpr = Math.min(globalThis.devicePixelRatio || 1, opts.maxDpr ?? 2);
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
    this.init();
  }

  // ---------- Điều khiển ----------

  /** Nạp một mẫu vào GPU mà chưa hiện, để lúc chuyển mẫu không khựng. */
  load(id: string, make: () => ModelData) {
    if (!this.models.has(id)) {
      const data = make();
      this.models.set(id, {
        data,
        stitches: this.batch(data.stitches),
        cords: this.batch(data.cords),
        solids: this.batch(data.solids),
      });
    }
    return this.models.get(id)!.data;
  }
  show(id: string) {
    const m = this.models.get(id);
    if (!m || m === this.cur) return;
    this.cur = m;
    this.hookPos = null;
    this.invalidate();
  }
  /** Bảng màu theo thứ tự chi tiết; `now` bỏ qua đoạn chuyển màu. */
  setColors(hex: string[], now = false) {
    hex.slice(0, MAX_COLORS).forEach((h, i) => this.targetColors.set(hexToLinear(h), i * 3));
    if (now) this.colors.set(this.targetColors);
    this.invalidate();
  }
  /** Màu nền trang, dùng cho bóng đổ và ánh hắt từ dưới lên. */
  setGround(hex: string) {
    this.bounce = hexToLinear(hex);
    this.ink = mul(this.bounce, 0.1);
    this.invalidate();
  }
  /** Đặt một chiếc điện thoại 7×15 cm cạnh sản phẩm để thấy cỡ thật. */
  setCompare(on: boolean) {
    this._compare = on;
    this.invalidate();
  }
  highlight(slot: number) {
    if (this.glow === slot) return;
    this.glow = slot;
    this.invalidate();
  }
  get progress() {
    return this._progress;
  }
  /** Nhảy tới một mốc tiến độ, dừng mọi chuyển động móc đang chạy. */
  seek(v: number) {
    this.anim = null;
    if (v === this._progress) return;
    this._progress = clamp(v);
    this.invalidate();
  }
  play(to: number, ms: number, from = this._progress) {
    this._progress = from;
    return new Promise<void>((done) => {
      this.anim = { from, to, t0: performance.now(), ms, done };
      this.invalidate();
    });
  }
  /** Đặt góc nhìn. */
  look(yaw: number, pitch = this.pitch) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.vYaw = this.vPitch = 0;
    this.invalidate();
  }
  /** Phóng và dời khung hình theo tỉ lệ bề ngang, cao để chừa chỗ cho chữ. */
  compose(zoom: number, shift: [number, number] = [0, 0]) {
    this.zoom = zoom;
    this.shift = shift;
    this.invalidate();
  }
  /** Gọi lại sau mỗi khung hình. */
  watch(fn: ((s: YarnStage) => void) | null) {
    this.onFrame = fn;
  }
  /** Khung cố định cho nhiều mẫu, để đổi mẫu mà máy quay không giật. */
  setFrame(radius: number, center: V3) {
    this.frameRadius = radius;
    this.frameCenter = center;
    this.invalidate();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const W = Math.max(1, Math.round(w * this.dpr));
    const H = Math.max(1, Math.round(h * this.dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.invalidate();
  }
  setVisible(v: boolean) {
    this.visible = v;
    if (v) this.invalidate();
  }
  invalidate() {
    if (!this.raf && this.visible && !this.disposed) this.raf = requestAnimationFrame(this.tick);
  }
  grab() {
    this.held = true;
    this.vYaw = this.vPitch = 0;
  }
  drag(dx: number, dy: number) {
    this.vYaw = dx * 0.0085;
    this.vPitch = dy * 0.006;
    this.yaw += this.vYaw;
    this.pitch = clamp(this.pitch + this.vPitch, -0.12, 1.25);
    this.invalidate();
  }
  release() {
    this.held = false;
    this.invalidate();
  }

  /** Chi tiết nằm dưới con trỏ, hoặc -1. */
  pick(clientX: number, clientY: number): number {
    const m = this.cur;
    if (!m) return -1;
    const gl = this.gl;
    const box = this.canvas.getBoundingClientRect();
    const x = Math.round(((clientX - box.left) / box.width) * this.canvas.width);
    const y = Math.round((1 - (clientY - box.top) / box.height) * this.canvas.height);
    this.draw();
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x - 1, y - 1, 3, 3);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.yarnPass(this.progs.pick, 'yarn', true);
    const px = new Uint8Array(4);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.disable(gl.SCISSOR_TEST);
    this.draw();
    return px[3] > 200 ? px[0] - 1 : -1;
  }

  /** Vẽ một khung ngay lập tức, dùng khi chụp ảnh. */
  renderNow() {
    this.colors.set(this.targetColors);
    this.draw();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.free();
  }

  // ---------- Vòng lặp ----------

  private tick = (now: number) => {
    this.raf = 0;
    if (this.disposed || !this.visible) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
    this.governor(now);
    this.last = now;
    let busy = false;

    if (this.anim) {
      const a = this.anim;
      const t = clamp((now - a.t0) / a.ms);
      this._progress = lerp(a.from, a.to, t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      busy = true;
      if (t >= 1) {
        this.anim = null;
        a.done?.();
      }
    }
    if (!this.held) {
      if (Math.abs(this.vYaw) > 1e-4 || Math.abs(this.vPitch) > 1e-4) {
        const k = Math.exp(-dt * 4.2);
        this.vYaw *= k;
        this.vPitch *= k;
        this.yaw += this.vYaw;
        this.pitch = clamp(this.pitch + this.vPitch, -0.12, 1.25);
        busy = true;
      }
    }
    if (this.ballBatch && this.cur) {
      // Cuộn len mang màu của chi tiết đang móc tới.
      const n = this.cur.data.stitches.count;
      const s = this._progress > 0.998 ? 0 : this.slotAt(this.cur, this._progress * n) * 3;
      this.targetColors.set(this.targetColors.slice(s, s + 3), BALL_SLOT * 3);
    }
    const k = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < this.colors.length; i++) {
      const d = this.targetColors[i] - this.colors[i];
      if (Math.abs(d) > 0.002) {
        this.colors[i] += d * k;
        busy = true;
      } else this.colors[i] = this.targetColors[i];
    }
    this.onFrame?.(this);
    if (this.draw()) busy = true;
    if (busy) this.invalidate();
    else this.last = 0;
  };

  /** Máy yếu thì hạ độ phân giải trước, rồi mới tắt xơ len. */
  private governor(now: number) {
    if (!this.last) return;
    const ms = now - this.last;
    this.slow = this.slow * 0.92 + (ms > 26 && ms < 250 ? 1 : 0) * 0.08;
    if (this.slow < 0.6) return;
    this.slow = 0;
    if (this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.5);
      this.resize();
    } else this.fuzzOn = false;
  }

  private draw(): boolean {
    const gl = this.gl;
    const m = this.cur;
    if (!m || gl.isContextLost()) return false;
    let R = this.frameRadius || m.data.radius;
    let C = this.frameRadius ? this.frameCenter : m.data.center;
    const phoneX = -(m.data.halfWidth + 5.2);
    if (this._compare) {
      // Lùi máy quay cho vừa cả hai vật.
      const top = Math.max(m.data.height, 14.7);
      const w = m.data.halfWidth * 2 + 9;
      R = Math.hypot(top, w) / 2 + 0.5;
      C = [phoneX / 2 + 0.8, top / 2, 0];
    }
    const aspect = this.canvas.width / this.canvas.height;
    const [sx, sy] = this.shift;
    const usable = Math.min(1, aspect * (1 - Math.abs(sx)));
    const dist = (R * 1.12) / Math.sin(FOV / 2) / Math.max(0.35, usable) / this.zoom;
    const eye = add(C, mul([0, Math.sin(this.pitch), Math.cos(this.pitch)], dist));
    const proj = perspective(FOV, aspect, Math.max(1, dist - R * 5), dist + R * 8);
    proj[8] = -sx;
    proj[9] = -sy;
    const vp = mat4Mul(proj, lookAt(eye, C));
    this.cam = { vp, eye };

    const modelM = modelMatrix([0, 0, 0], this.yaw);
    const half = R * (this.opts.ball ? 2.1 : 1.45);
    const lc: V3 = [this.opts.ball ? R * 0.35 : this._compare ? C[0] : 0, C[1] * 0.7, 0];
    const light = mat4Mul(ortho(half, 1, R * 9), lookAt(add(lc, mul(SUN, R * 5)), lc));

    // Vị trí cuộn len và sợi đang chạy.
    let tail: { a: V3; b: V3; c: V3; d: V3; len: number } | null = null;
    let ballM: Mat4 | null = null;
    let ballN = 0;
    const N = m.data.stitches.count;
    const shown = this._progress * N;
    const active = this._progress > 0.0005 && this._progress < 0.9995;
    let settling = false;
    if (this.ballBatch) {
      const bd = this.ballBatch.data;
      // Rút vừa hết lớp vỏ ngoài: phần còn lại vẫn là một cuộn tròn, chỉ nhỏ hơn.
      ballN = Math.round(bd.stitches.count * lerp(1, 0.443, this._progress));
      const br = bd.radius;
      ballM = modelMatrix(
        [R * 1.0, br, R * 0.62],
        this._progress * 9 + 0.6,
        1,
        -this._progress * 7,
      );
      const bi = clamp(ballN - 1, 0, bd.stitches.count - 1) * 3;
      const a = transformPoint(ballM, [bd.tips[bi], bd.tips[bi + 1], bd.tips[bi + 2]]);
      const si = clamp(Math.floor(shown) - 1, 0, N - 1) * 3;
      const target = active
        ? transformPoint(modelM, [m.data.tips[si], m.data.tips[si + 1], m.data.tips[si + 2]])
        : null;
      if (target) {
        // Đầu sợi bám mũi mới bằng lò xo nhẹ để không giật theo từng mũi.
        this.hookPos = this.hookPos
          ? add(this.hookPos, mul(sub(target, this.hookPos), 0.45))
          : target;
        const d = this.hookPos;
        settling = Math.hypot(...sub(target, d)) > 0.02;
        const out = norm([d[0], 0, d[2]]);
        tail = {
          a,
          b: [a[0] * 0.8, 0.25, a[2] + R * 0.5],
          c: add(d, add(mul(out, R * 0.35), [R * 0.12, -d[1] * 0.35, R * 0.22])),
          d,
          len: R * 2.6,
        };
      } else this.hookPos = null;
    }

    const passYarn = (pr: Prog, kind: 'yarn' | 'shadow', pick = false) => {
      gl.uniformMatrix4fv(pr.u('uM'), false, modelM);
      gl.uniform4f(pr.u('uTailA'), 0, 0, 0, 0);
      this.drawBatch(
        pr,
        m.stitches,
        kind === 'shadow' ? 'proxy' : 'stitch',
        Math.ceil(shown),
        shown,
      );
      const cn = Math.ceil(m.cords.count * clamp((this._progress - 0.94) / 0.06));
      this.drawBatch(pr, m.cords, 'strand', cn, 1e9);
      if (this.ballBatch && ballM && !pick) {
        gl.uniformMatrix4fv(pr.u('uM'), false, ballM);
        this.drawBatch(pr, this.ballBatch.gpu, 'strand', ballN, 1e9);
        if (tail) {
          gl.uniform4f(pr.u('uTailA'), ...tail.a, 0.13);
          gl.uniform4f(pr.u('uTailB'), ...tail.b, tail.len);
          gl.uniform4f(pr.u('uTailC'), ...tail.c, BALL_SLOT);
          gl.uniform4f(pr.u('uTailD'), ...tail.d, 0);
          this.drawBatch(pr, this.ballBatch.gpu, 'tail', 1, 1e9);
          gl.uniform4f(pr.u('uTailA'), 0, 0, 0, 0);
        }
      }
    };
    this.yarnPass = (pr, kind, pick) => {
      gl.useProgram(pr.p);
      gl.uniformMatrix4fv(pr.u('uVP'), false, vp);
      gl.uniformMatrix4fv(pr.u('uL'), false, light);
      passYarn(pr, kind, pick);
    };
    const solids = (pr: Prog, view: Mat4) => {
      gl.useProgram(pr.p);
      gl.uniformMatrix4fv(pr.u('uVP'), false, view);
      gl.uniformMatrix4fv(pr.u('uL'), false, light);
      gl.uniformMatrix4fv(pr.u('uM'), false, modelM);
      let n = 0;
      while (n < m.data.solidAt.length && m.data.solidAt[n] <= this._progress) n++;
      this.drawBatch(pr, m.solids, 'ball', n, 1e9);
      if (this._compare && this.phoneBatch) {
        gl.uniformMatrix4fv(pr.u('uM'), false, modelMatrix([phoneX, 7.4, 0], 0.35));
        this.drawBatch(pr, this.phoneBatch, 'slab', 2, 1e9);
      }
      if (tail && this.hookBatch) {
        const dir = norm(add(mul(norm([tail.d[0], 0, tail.d[2] + 0.5]), 0.75), [0.35, 0.75, 0.25]));
        gl.uniformMatrix4fv(pr.u('uM'), false, basis(tail.d, dir));
        this.drawBatch(pr, this.hookBatch, 'hook', 1, 1e9);
      }
    };

    // 1. Bản đồ bóng
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.progs.depth.p);
    gl.uniformMatrix4fv(this.progs.depth.u('uVP'), false, light);
    passYarn(this.progs.depth, 'shadow');
    solids(this.progs.depthSolid, light);

    // 2. Cảnh chính
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

    const common = (pr: Prog) => {
      gl.useProgram(pr.p);
      gl.uniform1i(pr.u('uShadow'), 0);
      gl.uniform3f(pr.u('uEye'), ...eye);
      gl.uniform3f(pr.u('uSun'), ...SUN);
      gl.uniform3f(pr.u('uBounce'), ...this.bounce);
      gl.uniform3fv(pr.u('uPal'), this.colors);
    };
    common(this.progs.yarn);
    gl.uniform1i(this.progs.yarn.u('uGlow'), this.glow);
    this.yarnPass(this.progs.yarn, 'yarn');
    common(this.progs.solid);
    solids(this.progs.solid, vp);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    const g = this.progs.ground;
    common(g);
    gl.uniformMatrix4fv(g.u('uVP'), false, vp);
    gl.uniformMatrix4fv(g.u('uL'), false, light);
    gl.uniform1f(g.u('uSize'), R * 4);
    gl.uniform3f(g.u('uInk'), ...this.ink);
    const f = m.data.footprint;
    const blobs = [0, 0, f * 1.15, clamp(this._progress * 6), 0, 0, 1, 0];
    if (ballM && this.ballBatch)
      blobs.splice(4, 4, ballM[12], ballM[14], this.ballBatch.data.radius * 0.95, 1);
    gl.uniform4fv(g.u('uBlob'), blobs);
    gl.bindVertexArray(this.groundVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (this.fuzzOn) {
      const z = this.progs.fuzz;
      common(z);
      gl.uniform1f(z.u('uFuzz'), 0.42);
      gl.uniformMatrix4fv(z.u('uVP'), false, vp);
      gl.uniformMatrix4fv(z.u('uL'), false, light);
      gl.uniformMatrix4fv(z.u('uM'), false, modelM);
      gl.uniform4f(z.u('uTailA'), 0, 0, 0, 0);
      this.drawBatch(z, m.stitches, 'hair', Math.floor(shown), shown);
      if (this.ballBatch && ballM) {
        gl.uniformMatrix4fv(z.u('uM'), false, ballM);
        this.drawBatch(z, this.ballBatch.gpu, 'hair', ballN, 1e9);
      }
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    return settling;
  }

  private yarnPass: (pr: Prog, kind: 'yarn' | 'shadow', pick?: boolean) => void = () => {};

  private slotAt(m: GpuModel, shown: number) {
    const i = clamp(Math.floor(shown), 0, m.stitches.count - 1);
    return new Uint8Array(m.data.stitches.data)[i * STRIDE + 28];
  }

  private drawBatch(
    pr: Prog,
    b: GpuBatch,
    mesh: keyof YarnStage['meshes'],
    n: number,
    count: number,
  ) {
    const k = Math.min(n, b.count);
    if (k <= 0) return;
    const gl = this.gl;
    gl.uniform1f(pr.u('uCount'), count);
    let vao = b.vao[mesh];
    if (!vao) vao = b.vao[mesh] = this.vao(this.meshes[mesh], b.buf);
    gl.bindVertexArray(vao);
    const M = this.meshes[mesh];
    if (mesh === 'hair') gl.drawArraysInstanced(gl.LINES, 0, M.count, k);
    else gl.drawElementsInstanced(gl.TRIANGLES, M.count, gl.UNSIGNED_SHORT, 0, k);
  }

  // ---------- Tài nguyên ----------

  private onLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  };
  private onRestored = () => {
    const keep = [...this.models].map(([id, m]) => [id, m.data] as const);
    const shown = this.cur?.data;
    this.models.clear();
    this.ballBatch = null;
    this.init();
    for (const [id, data] of keep) {
      this.load(id, () => data);
      if (data === shown) this.cur = this.models.get(id)!;
    }
    if (this.ballSource) this.setBall(this.ballSource);
    this.invalidate();
  };
  private ballSource: ModelData | null = null;
  setBall(data: ModelData) {
    this.ballSource = data;
    this.ballBatch = { data, gpu: this.batch(data.stitches) };
  }

  private init() {
    const gl = this.gl;
    const programs = this.compile({
      yarn: [YARN_VS, YARN_FS],
      fuzz: [YARN_VS, FUZZ_FS],
      solid: [SOLID_VS, SOLID_FS],
      ground: [GROUND_VS, GROUND_FS],
      depth: [YARN_VS, DEPTH_FS],
      depthSolid: [SOLID_VS, DEPTH_FS],
      pick: [YARN_VS, PICK_FS],
    });
    this.progs = programs as YarnStage['progs'];
    this.meshes = {
      stitch: this.mesh(stitchMesh(7, 6)),
      strand: this.mesh(strandMesh(3, 6)),
      tail: this.mesh(strandMesh(56, 6)),
      proxy: this.mesh(proxyMesh()),
      hair: this.mesh(hairMesh()),
      ball: this.mesh(sphereMesh(18, 12)),
      hook: this.mesh(hookMesh()),
      slab: this.mesh(slabMesh()),
    };
    this.hookBatch = this.batch(props([[0, 0, 0, 1, 1, 1, MAX_COLORS - 1]]));
    // Thân máy và mặt kính, nằm lồng nhau.
    this.phoneBatch = this.batch(
      props([
        [0, 0, 0, 7.1, 14.7, 0.8, MAX_COLORS - 1],
        [0, 0, 0.1, 6.7, 14.3, 0.72, BALL_SLOT],
      ]),
    );
    this.targetColors.set(hexToLinear('#C9CEDA'), (MAX_COLORS - 1) * 3);
    this.targetColors.set(hexToLinear('#1C1838'), BALL_SLOT * 3);

    this.groundVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.groundVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.shadowTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Biên dịch song song: gửi hết rồi mới hỏi kết quả, đỡ khựng lúc mở trang. */
  private compile(src: Record<string, [string, string]>): Record<string, Prog> {
    const gl = this.gl;
    const jobs = Object.entries(src).map(([name, [vs, fs]]) => {
      const p = gl.createProgram()!;
      const shaders = (
        [
          [gl.VERTEX_SHADER, vs],
          [gl.FRAGMENT_SHADER, fs],
        ] as const
      ).map(([t, s]) => {
        const sh = gl.createShader(t)!;
        gl.shaderSource(sh, s);
        gl.compileShader(sh);
        gl.attachShader(p, sh);
        return sh;
      });
      gl.linkProgram(p);
      return { name, p, shaders };
    });
    const out: Record<string, Prog> = {};
    for (const { name, p, shaders } of jobs) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(
          `Shader ${name}: ${gl.getProgramInfoLog(p)} ${shaders.map((s) => gl.getShaderInfoLog(s)).join('\n')}`,
        );
      shaders.forEach((s) => gl.deleteShader(s));
      const loc = new Map<string, WebGLUniformLocation | null>();
      out[name] = {
        p,
        u: (k) => {
          if (!loc.has(k)) loc.set(k, gl.getUniformLocation(p, k));
          return loc.get(k)!;
        },
      };
    }
    return out;
  }
  private mesh({ v, i }: MeshData): Mesh {
    const gl = this.gl;
    gl.bindVertexArray(null);
    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    let ibo: WebGLBuffer | null = null;
    if (i) {
      ibo = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(i), gl.STATIC_DRAW);
    }
    return { vbo, ibo, count: i ? i.length : v.length / 9 };
  }
  private batch(b: Batch): GpuBatch {
    const gl = this.gl;
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, b.data, gl.STATIC_DRAW);
    return { buf, count: b.count, vao: {} };
  }
  private vao(m: Mesh, inst: WebGLBuffer) {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 36, k * 12);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    const a = (loc: number, n: number, type: number, nrm: boolean, off: number) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, type, nrm, STRIDE, off);
      gl.vertexAttribDivisor(loc, 1);
    };
    a(3, 3, gl.FLOAT, false, 0);
    a(4, 4, gl.SHORT, true, 12);
    a(5, 2, gl.FLOAT, false, 20);
    a(6, 4, gl.UNSIGNED_BYTE, true, 28);
    a(7, 1, gl.FLOAT, false, 32);
    if (m.ibo) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
    return vao;
  }
  private free() {
    const gl = this.gl;
    const batches = [...this.models.values()].flatMap((m) => [m.stitches, m.cords, m.solids]);
    if (this.ballBatch) batches.push(this.ballBatch.gpu);
    if (this.hookBatch) batches.push(this.hookBatch);
    if (this.phoneBatch) batches.push(this.phoneBatch);
    for (const b of batches) {
      Object.values(b.vao).forEach((v) => gl.deleteVertexArray(v));
      gl.deleteBuffer(b.buf);
    }
    Object.values(this.meshes).forEach((m) => {
      gl.deleteBuffer(m.vbo);
      if (m.ibo) gl.deleteBuffer(m.ibo);
    });
    Object.values(this.progs).forEach((p) => gl.deleteProgram(p.p));
    gl.deleteTexture(this.shadowTex);
    gl.deleteFramebuffer(this.shadowFbo);
    gl.deleteVertexArray(this.groundVao);
    this.models.clear();
  }
}

// ---------- Lưới gốc: chỉ dựng một lần, mọi mũi dùng chung ----------

interface MeshData {
  v: number[];
  i?: number[];
}

/** Ống bao quanh một đường; bán kính thay đổi theo t. */
function sweep(
  path: (t: number) => V3,
  rad: (t: number) => number,
  segs: number,
  sides: number,
  ao: (p: V3) => number,
  out: Required<MeshData>,
) {
  const base = out.v.length / 9;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const p = path(t);
    const d = norm(sub(path(Math.min(1, t + 0.02)), path(Math.max(0, t - 0.02))));
    const a = norm(cross(Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], d));
    const b = cross(d, a);
    const r = rad(t);
    for (let q = 0; q <= sides; q++) {
      const th = (q / sides) * Math.PI * 2;
      const n = add(mul(a, Math.cos(th)), mul(b, Math.sin(th)));
      const w = add(p, mul(n, r));
      out.v.push(...w, ...n, t * 1.6, q / sides, ao(w));
    }
  }
  const W = sides + 1;
  for (let s = 0; s < segs; s++)
    for (let q = 0; q < sides; q++) {
      const k = base + s * W + q;
      out.i.push(k, k + 1, k + W, k + 1, k + W + 1, k + W);
    }
}

/** Đường tim của một chân chữ V trong mũi đơn. */
const leg =
  (side: number) =>
  (t: number): V3 => {
    const x = side * (0.045 + 0.4 * smooth(t * 0.95 + 0.05));
    const y = -0.78 + 1.42 * t;
    const z = -0.05 + 0.33 * Math.sin(Math.PI * clamp(t * 0.98 + 0.02)) ** 0.8;
    return [x, y, z];
  };
const legRadius = (t: number) => 0.15 + 0.135 * Math.sin(Math.PI * clamp(0.1 + t * 0.82));

function stitchMesh(segs: number, sides: number): MeshData {
  const m = { v: [] as number[], i: [] as number[] };
  const ao = (p: V3) => clamp(0.3 + (p[2] + 0.08) * 1.55) * clamp(0.62 + Math.abs(p[0]) * 1.1);
  for (const s of [-1, 1]) sweep(leg(s), legRadius, segs, sides, ao, m);
  // Thanh ngang phía sau bịt khe hở giữa hai hàng.
  sweep(
    (t) => [-0.62 + 1.24 * t, -0.08, -0.2],
    () => 0.46,
    1,
    6,
    (p) => 0.3 + 0.35 * clamp(p[2] + 0.3),
    m,
  );
  return m;
}
function strandMesh(segs: number, sides: number): MeshData {
  const m = { v: [] as number[], i: [] as number[] };
  sweep(
    (t) => [t - 0.5, 0, 0],
    () => 0.5,
    segs,
    sides,
    (p) => 0.72 + 0.28 * clamp(p[2] + 0.5),
    m,
  );
  return m;
}
/** Bản rất thô của mũi, chỉ dùng để đổ bóng. */
function proxyMesh(): MeshData {
  const m = { v: [] as number[], i: [] as number[] };
  sweep(
    (t) => [0, -0.6 + 1.2 * t, 0.02],
    () => 0.5,
    1,
    4,
    () => 1,
    m,
  );
  return m;
}
/** Xơ len: vài sợi tơ cong mọc từ mặt sợi, vẽ bằng đường 1px. */
function hairMesh(): MeshData {
  const r = rng(11);
  const v: number[] = [];
  for (let k = 0; k < 13; k++) {
    const s = r() < 0.5 ? -1 : 1;
    const t = 0.15 + r() * 0.75;
    const c = leg(s)(t);
    const th = r() * Math.PI * 2;
    const n = norm([Math.cos(th) * 0.8, (r() - 0.5) * 0.9, 0.35 + Math.abs(Math.sin(th))]);
    const root = add(c, mul(n, legRadius(t) * 0.95));
    const L = 0.16 + r() * r() * 0.5;
    const bend: V3 = [(r() - 0.5) * 0.35, (r() - 0.5) * 0.35, 0.05];
    const mid = add(root, add(mul(n, L * 0.55), mul(bend, 0.35)));
    const tip = add(root, add(mul(n, L), bend));
    const put = (p: V3, a: number) => v.push(...p, ...n, 0, 0, a);
    put(root, 0.25);
    put(mid, 0.45);
    put(mid, 0.45);
    put(tip, 1);
  }
  return { v };
}
function sphereMesh(U: number, V: number): MeshData {
  const m = { v: [] as number[], i: [] as number[] };
  for (let b = 0; b <= V; b++)
    for (let a = 0; a <= U; a++) {
      const th = (a / U) * Math.PI * 2;
      const ph = (b / V) * Math.PI;
      const n: V3 = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      m.v.push(n[0] / 2, n[1] / 2, n[2] / 2, ...n, 0, 0, 1);
      if (a < U && b < V) {
        const k = b * (U + 1) + a;
        m.i.push(k, k + 1, k + U + 1, k + 1, k + U + 2, k + U + 1);
      }
    }
  return m;
}
/** Kim móc nhôm: đầu móc, cổ thon, thân có chỗ tì tay. Trục Y, đầu ở gốc. */
function hookMesh(): MeshData {
  const m = { v: [] as number[], i: [] as number[] };
  const prof: [number, number][] = [
    [0, 0.02], [0.03, 0.12], [0.09, 0.19], [0.2, 0.2], [0.29, 0.11], [0.42, 0.12],
    [0.6, 0.2], [1.6, 0.22], [2.4, 0.24], [2.6, 0.34], [4.2, 0.34], [4.4, 0.24], [7.8, 0.24], [8, 0.02],
  ]; // prettier-ignore
  const n = prof.length - 1;
  const at = (t: number, k: 0 | 1) => {
    const i = Math.min(n - 1, Math.floor(t * n + 1e-6));
    return lerp(prof[i][k], prof[i + 1][k], t * n - i);
  };
  sweep(
    (t) => [0, at(t, 0) - 0.12, 0],
    (t) => at(t, 1),
    n,
    10,
    () => 1,
    m,
  );
  return m;
}
/** Tấm bo góc 1×1×1, mặt phẳng, cạnh lượn. */
function slabMesh(): MeshData {
  const m = { v: [] as number[], i: [] as number[] };
  const C = 6;
  const ring: [number, number][] = [];
  const [rx, ry] = [0.13, 0.063];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
    for (let k = 0; k <= C; k++) {
      const a = ((a0 + k / C) * Math.PI) / 2;
      ring.push([sx * (0.5 - rx) + Math.cos(a) * rx, sy * (0.5 - ry) + Math.sin(a) * ry]);
    } // prettier-ignore
  const n = ring.length;
  const face = (z: number) => {
    const c = m.v.length / 9;
    m.v.push(0, 0, z / 2, 0, 0, z, 0, 0, 1);
    ring.forEach(([x, y]) => m.v.push(x, y, z / 2, 0, 0, z, 0, 0, 1));
    for (let i = 0; i < n; i++) m.i.push(c, c + 1 + i, c + 1 + ((i + 1) % n));
  };
  face(1);
  face(-1);
  const b = m.v.length / 9;
  ring.forEach(([x, y]) => {
    const q = norm([x, y * 0.5, 0]);
    m.v.push(x, y, 0.5, ...q, 0, 0, 1, x, y, -0.5, ...q, 0, 0, 1);
  });
  for (let i = 0; i < n; i++) {
    const a = b + i * 2;
    const c = b + ((i + 1) % n) * 2;
    m.i.push(a, a + 1, c, c, a + 1, c + 1);
  }
  return m;
}
/** Vài khối đặc dựng sẵn: [x, y, z, rộng, cao, sâu, ô màu]. */
function props(list: number[][]): Batch {
  const data = new ArrayBuffer(STRIDE * list.length);
  const f = new Float32Array(data);
  const i16 = new Int16Array(data);
  const u8 = new Uint8Array(data);
  list.forEach(([x, y, z, w, h, d, slot], i) => {
    const o = (i * STRIDE) / 4;
    f.set([x, y, z], o);
    i16[o * 2 + 9] = 32767;
    f.set([w, h], o + 5);
    u8[o * 4 + 28] = slot;
    u8[o * 4 + 30] = 255;
    f[o + 8] = d;
  });
  return { data, count: list.length };
}
/** Ma trận đặt vật có trục Y theo hướng `dir`. */
function basis(at: V3, dir: V3): Mat4 {
  const x = norm(cross(dir, [0.2, 0.1, 1]));
  const z = cross(x, dir);
  return new Float32Array([...x, 0, ...dir, 0, ...z, 0, ...at, 1]);
}
