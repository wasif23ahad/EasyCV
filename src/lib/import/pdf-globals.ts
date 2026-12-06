/**
 * Minimal pure-TS 2D affine DOMMatrix (plus ImageData / Path2D) polyfills for
 * Node.js runtimes where `@napi-rs/canvas` is not bundled (e.g. Next.js
 * standalone Docker images). Satisfies `pdfjs-dist/legacy/build/pdf.mjs`
 * module load (`new DOMMatrix()`) and text-extraction coordinate transforms
 * without shipping native canvas binaries.
 */

type MatrixInit =
  | number[]
  | Float32Array
  | Float64Array
  | {
      a?: number;
      b?: number;
      c?: number;
      d?: number;
      e?: number;
      f?: number;
    };

class MinimalDomMatrix {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;
  readonly is2D = true;

  constructor(init?: string | MatrixInit) {
    if (Array.isArray(init) || ArrayBuffer.isView(init)) {
      const nums = Array.from(init as ArrayLike<number>);
      if (nums.length >= 6) {
        this.a = nums[0] ?? 1;
        this.b = nums[1] ?? 0;
        this.c = nums[2] ?? 0;
        this.d = nums[3] ?? 1;
        this.e = nums[4] ?? 0;
        this.f = nums[5] ?? 0;
      }
    } else if (init && typeof init === "object") {
      this.a = init.a ?? 1;
      this.b = init.b ?? 0;
      this.c = init.c ?? 0;
      this.d = init.d ?? 1;
      this.e = init.e ?? 0;
      this.f = init.f ?? 0;
    }
  }

  get m11() { return this.a; }
  set m11(v: number) { this.a = v; }
  get m12() { return this.b; }
  set m12(v: number) { this.b = v; }
  get m21() { return this.c; }
  set m21(v: number) { this.c = v; }
  get m22() { return this.d; }
  set m22(v: number) { this.d = v; }
  get m41() { return this.e; }
  set m41(v: number) { this.e = v; }
  get m42() { return this.f; }
  set m42(v: number) { this.f = v; }
  get m13() { return 0; }
  get m14() { return 0; }
  get m23() { return 0; }
  get m24() { return 0; }
  get m31() { return 0; }
  get m32() { return 0; }
  get m33() { return 1; }
  get m34() { return 0; }
  get m43() { return 0; }
  get m44() { return 1; }
  get isIdentity() {
    return (
      this.a === 1 &&
      this.b === 0 &&
      this.c === 0 &&
      this.d === 1 &&
      this.e === 0 &&
      this.f === 0
    );
  }

  private clone(): MinimalDomMatrix {
    return new MinimalDomMatrix([this.a, this.b, this.c, this.d, this.e, this.f]);
  }

  multiplySelf(other: MatrixInit): this {
    const o = other instanceof MinimalDomMatrix ? other : new MinimalDomMatrix(other);
    const a = this.a * o.a + this.c * o.b;
    const b = this.b * o.a + this.d * o.b;
    const c = this.a * o.c + this.c * o.d;
    const d = this.b * o.c + this.d * o.d;
    const e = this.a * o.e + this.c * o.f + this.e;
    const f = this.b * o.e + this.d * o.f + this.f;
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    this.e = e;
    this.f = f;
    return this;
  }

  preMultiplySelf(other: MatrixInit): this {
    const o = other instanceof MinimalDomMatrix ? other : new MinimalDomMatrix(other);
    const next = o.clone().multiplySelf(this);
    this.a = next.a;
    this.b = next.b;
    this.c = next.c;
    this.d = next.d;
    this.e = next.e;
    this.f = next.f;
    return this;
  }

  translateSelf(tx = 0, ty = 0): this {
    return this.multiplySelf([1, 0, 0, 1, tx, ty]);
  }

  translate(tx = 0, ty = 0): MinimalDomMatrix {
    return this.clone().translateSelf(tx, ty);
  }

  scaleSelf(scaleX = 1, scaleY = scaleX): this {
    return this.multiplySelf([scaleX, 0, 0, scaleY, 0, 0]);
  }

  scale(scaleX = 1, scaleY = scaleX): MinimalDomMatrix {
    return this.clone().scaleSelf(scaleX, scaleY);
  }

  invertSelf(): this {
    const det = this.a * this.d - this.b * this.c;
    if (!det) {
      this.a = Number.NaN;
      this.b = Number.NaN;
      this.c = Number.NaN;
      this.d = Number.NaN;
      this.e = Number.NaN;
      this.f = Number.NaN;
      return this;
    }
    const a = this.d / det;
    const b = -this.b / det;
    const c = -this.c / det;
    const d = this.a / det;
    const e = (this.c * this.f - this.d * this.e) / det;
    const f = (this.b * this.e - this.a * this.f) / det;
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    this.e = e;
    this.f = f;
    return this;
  }

  transformPoint(point?: { x?: number; y?: number; z?: number; w?: number }) {
    const x = point?.x ?? 0;
    const y = point?.y ?? 0;
    return {
      x: this.a * x + this.c * y + this.e,
      y: this.b * x + this.d * y + this.f,
      z: point?.z ?? 0,
      w: point?.w ?? 1,
    };
  }
}

class MinimalImageData {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;

  constructor(
    dataOrWidth: Uint8ClampedArray | number,
    widthOrHeight: number,
    height?: number,
  ) {
    if (typeof dataOrWidth === "number") {
      this.width = dataOrWidth;
      this.height = widthOrHeight;
      this.data = new Uint8ClampedArray(this.width * this.height * 4);
    } else {
      this.data = dataOrWidth;
      this.width = widthOrHeight;
      this.height =
        height ?? Math.floor(dataOrWidth.length / (4 * Math.max(1, widthOrHeight)));
    }
  }
}

class MinimalPath2D {
  addPath(): void {
    // Unused during pure text extraction
  }
}

export function ensurePdfJsNodeGlobals(): void {
  const g = globalThis as unknown as Record<string, unknown>;
  if (typeof g.DOMMatrix === "undefined") {
    g.DOMMatrix = MinimalDomMatrix;
  }
  if (typeof g.ImageData === "undefined") {
    g.ImageData = MinimalImageData;
  }
  if (typeof g.Path2D === "undefined") {
    g.Path2D = MinimalPath2D;
  }
}
