/**
 * Builds a garment as real 3D geometry in code (no paid model files). Front, back and sleeves are separate
 * cloth panels whose texture coordinates point at their own panel on the design sheet, the same layout the
 * printer cuts from. Armholes and necklines come from the panel outlines (transparent outside them).
 */
import * as THREE from "three";
import { PANELS, SHEET, SHOULDER_V, type Garment, type Neck, type Rect } from "./garments";

const smooth = (t: number) => t * t * (3 - 2 * t);
const uvIn = (r: Rect, u: number, v: number): [number, number] => [(r.x + u * r.w) / SHEET, 1 - (r.y + (1 - v) * r.h) / SHEET];

/** A grid surface: pos(i/nu, j/nv) gives a point, uv(...) its sheet coordinates. Triangles face outward from `inside`. */
function surface(nu: number, nv: number, pos: (a: number, b: number) => THREE.Vector3, uv: (a: number, b: number) => [number, number], inside: (p: THREE.Vector3, a: number, b: number) => THREE.Vector3) {
  const P: number[] = [], T: number[] = [], I: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = pos(i / nu, j / nv); P.push(p.x, p.y, p.z); T.push(...uv(i / nu, j / nv)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    I.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  // Make the winding face outward: compare a middle normal with the direction away from the inside.
  const k = (Math.floor(nv / 2) * (nu + 1) + Math.floor(nu / 2));
  const n = new THREE.Vector3().fromBufferAttribute(g.getAttribute("normal") as THREE.BufferAttribute, k);
  const p = new THREE.Vector3().fromBufferAttribute(g.getAttribute("position") as THREE.BufferAttribute, k);
  if (n.dot(p.clone().sub(inside(p, 0.5, 0.5))) < 0) { for (let q = 0; q < I.length; q += 3) [I[q + 1], I[q + 2]] = [I[q + 2], I[q + 1]]; g.setIndex(I); g.computeVertexNormals(); }
  return g;
}

export function buildGarment(g: Garment, neck: Neck = g.neck) {
  const cap = 0.105, Hb = g.height - cap, neckRx = 0.09, neckRz = 0.078, drop = g.armhole ? 0.09 : 0.065;
  const torso = (v: number) => {
    const waist = 1 - 0.045 * Math.exp(-(((v - 0.42) / 0.18) ** 2));
    const chest = 1 + 0.025 * Math.exp(-(((v - 0.68) / 0.12) ** 2));
    const flare = g.flare * Math.max(0, 1 - v / 0.55) ** 2;
    return { rx: g.chest * waist * chest + flare, rz: g.depth * waist * (1 + 0.06 * Math.exp(-(((v - 0.66) / 0.12) ** 2))) + flare * 0.6 };
  };
  const shoulder = torso(SHOULDER_V);
  const body = (theta: number, v: number) => {
    let rx: number, rz: number, y: number;
    if (v <= SHOULDER_V) { ({ rx, rz } = torso(v)); y = (v / SHOULDER_V) * Hb; }
    else {
      const s = (v - SHOULDER_V) / (1 - SHOULDER_V), k = Math.cos((s * Math.PI) / 2) ** 0.85;
      rx = neckRx + (shoulder.rx - neckRx) * k; rz = neckRz + (shoulder.rz - neckRz) * smooth(1 - s) ** 0.6;
      // Shoulders slope up to the neck; the front of the neckline drops onto the chest.
      y = Hb + cap * Math.sin((s * Math.PI) / 2) ** 0.8 - drop * s ** 1.6 * Math.max(0, Math.cos(theta)) ** 2;
    }
    // Soft drape folds, stronger towards the hem.
    const fold = (0.0028 + 0.005 * Math.max(0, 0.5 - v)) * (0.6 * Math.sin(7 * theta + 3 * v) + 0.4 * Math.sin(13 * theta - 6 * v + 1.3)) * (v < 0.95 ? 1 : 0);
    const front = Math.cos(theta) > 0 ? 1.06 : 1;
    return new THREE.Vector3((rx + fold) * Math.sin(theta), y - g.height / 2, (rz * front + fold) * Math.cos(theta));
  };
  const axis = (p: THREE.Vector3) => new THREE.Vector3(0, p.y, 0);
  const group = new THREE.Group();
  const parts: { geo: THREE.BufferGeometry }[] = [];
  const NU = 72, NV = 90;
  parts.push({ geo: surface(NU, NV, (a, b) => body(-Math.PI / 2 + a * Math.PI, b), (a, b) => uvIn(PANELS.front, a, b), axis) });
  parts.push({ geo: surface(NU, NV, (a, b) => body(Math.PI / 2 + a * Math.PI, b), (a, b) => uvIn(PANELS.back, a, b), axis) });

  if (g.sleeves !== "none") {
    const long = g.sleeves === "long", len = long ? 0.6 : g.id === "volley" ? 0.15 : 0.21, r0 = 0.108, r1 = long ? 0.052 : 0.088;
    for (const side of [-1, 1] as const) {
      const ang = (46 * Math.PI) / 180;
      const d = new THREE.Vector3(side * Math.cos(ang), -Math.sin(ang), 0), up = new THREE.Vector3(side * Math.sin(ang), Math.cos(ang), 0), z = new THREE.Vector3(0, 0, 1);
      const start = new THREE.Vector3(side * shoulder.rx * 0.8, Hb - g.height / 2 - 0.035, 0);
      const pos = (a: number, b: number) => {
        const s = 1 - b, phi = -Math.PI + a * 2 * Math.PI, r = r0 + (r1 - r0) * smooth(s) + 0.0025 * Math.sin(18 * s + 3 * phi) * s;
        // The top of the sleeve rises into the shoulder line.
        const lift = 0.03 * Math.max(0, Math.cos(phi)) * (1 - s) ** 3;
        return start.clone().addScaledVector(d, s * len).addScaledVector(up, r * Math.cos(phi) + lift).addScaledVector(z, side * r * Math.sin(phi));
      };
      const panel = side < 0 ? PANELS.sleeveL : PANELS.sleeveR;
      parts.push({ geo: surface(48, 36, pos, (a, b) => uvIn(panel, a, b), (p) => { const t = p.clone().sub(start).dot(d); return start.clone().addScaledVector(d, t); }) });
    }
  }
  // A knitted collar band around the neck opening (round necks).
  let collar: THREE.BufferGeometry | null = null;
  if (neck === "crew") {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) { const th = (i / 96) * Math.PI * 2; pts.push(body(th, 1)); }
    collar = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.011, 10, true);
  }
  return { group, parts, collar };
}

/** A knitted-polyester bump texture (normal map), drawn in code and repeated across the garment. */
export function fabricNormalMap() {
  const N = 128, h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const cx = (x % 8) - 4, cy = (y % 8) - 4, row = Math.floor(y / 8) % 2 ? 4 : 0, cx2 = ((x + row) % 8) - 4;
    h[y * N + x] = Math.exp(-(cx2 * cx2 * 0.35 + cy * cy * 0.12)) * 0.9 + 0.1 * Math.sin(x * 0.8) * (cx ? 1 : 1);
  }
  const c = document.createElement("canvas"); c.width = c.height = N;
  const ctx = c.getContext("2d")!, img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const H = (xx: number, yy: number) => h[((yy + N) % N) * N + ((xx + N) % N)];
    const dx = (H(x + 1, y) - H(x - 1, y)) * 2.2, dy = (H(x, y + 1) - H(x, y - 1)) * 2.2;
    const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    img.data[i] = ((-dx / l) * 0.5 + 0.5) * 255; img.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255; img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70);
  return t;
}
