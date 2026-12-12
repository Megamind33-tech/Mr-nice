"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildGarment, fabricNormalMap } from "@/lib/kit/garment3d";
import type { Garment, Neck } from "@/lib/kit/garments";

export type Preview3DHandle = { refresh: () => void; view: (v: "front" | "back" | "side") => void; snapshot: () => Promise<Blob | null> };

/**
 * The live 3D garment. `texture` is a canvas the studio redraws; call refresh() after it changes.
 * Lit with a studio-style environment, with a knitted fabric surface and soft shadow.
 */
export const Preview3D = forwardRef<Preview3DHandle, { garment: Garment; neck: Neck; trim: string; texture: HTMLCanvasElement; className?: string }>(function Preview3D({ garment, neck, trim, texture, className = "" }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ tex: THREE.CanvasTexture; controls: OrbitControls; camera: THREE.PerspectiveCamera; render: () => void; renderer: THREE.WebGLRenderer; scene: THREE.Scene; root: THREE.Group; normal: THREE.Texture } | null>(null);
  const [failed, setFailed] = useState(false);
  const [spin, setSpin] = useState(false);

  const view = (v: "front" | "back" | "side") => { const a = api.current; if (!a) return; const d = 1.9, ang = v === "front" ? 0 : v === "back" ? Math.PI : Math.PI / 2.6; a.camera.position.set(Math.sin(ang) * d, 0.12, Math.cos(ang) * d); a.controls.target.set(0, 0, 0); a.controls.update(); a.render(); };
  useImperativeHandle(ref, () => ({
    refresh: () => { const a = api.current; if (a) { a.tex.needsUpdate = true; a.render(); } },
    view,
    snapshot: async () => { const a = api.current; if (!a) return null; a.render(); return new Promise((res) => a.renderer.domElement.toBlob((b) => res(b), "image/png")); },
  }), []);

  // Scene, once.
  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.85;
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.6, 2.4, 2.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6;
    Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 8 });
    const rim = new THREE.DirectionalLight(0xf2f5ff, 1.1); rim.position.set(-1.8, 1.6, -2.4);
    scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x404040, 0.35));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.18 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.62; floor.receiveShadow = true; scene.add(floor);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 30); camera.position.set(0, 0.1, 1.9);
    const controls = new OrbitControls(camera, renderer.domElement);
    Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 1.1, maxDistance: 4, enablePan: false, minPolarAngle: 0.5, maxPolarAngle: 2.3 });
    const tex = new THREE.CanvasTexture(texture); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const root = new THREE.Group(); scene.add(root);
    let raf = 0, wake = 0;
    const render = () => renderer.render(scene, camera);
    const loop = () => { raf = requestAnimationFrame(loop); if (controls.update() || controls.autoRotate || performance.now() < wake) render(); };
    controls.addEventListener("change", () => { wake = performance.now() + 400; });
    const size = () => { const w = el.clientWidth, h = el.clientHeight || w; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); render(); };
    const ro = new ResizeObserver(size); ro.observe(el);
    api.current = { tex, controls, camera, render, renderer, scene, root, normal: fabricNormalMap() };
    size(); loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); pmrem.dispose(); el.removeChild(renderer.domElement); api.current = null; };
  }, [texture]);

  // Garment geometry, whenever the garment changes.
  useEffect(() => {
    const a = api.current; if (!a) return;
    a.root.clear();
    const outer = new THREE.MeshPhysicalMaterial({ map: a.tex, alphaTest: 0.5, roughness: 0.72, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xbfbfbf), normalMap: a.normal, normalScale: new THREE.Vector2(0.35, 0.35), side: THREE.FrontSide });
    const inner = new THREE.MeshStandardMaterial({ map: a.tex, alphaTest: 0.5, roughness: 0.95, color: 0x8a8a8a, side: THREE.BackSide });
    const { parts, collar } = buildGarment(garment, neck);
    for (const p of parts) {
      const m = new THREE.Mesh(p.geo, outer); m.castShadow = true;
      const n = new THREE.Mesh(p.geo, inner);
      a.root.add(m, n);
    }
    const rib = new THREE.MeshPhysicalMaterial({ color: trim, roughness: 0.8, sheen: 0.3, normalMap: a.normal, normalScale: new THREE.Vector2(0.6, 0.6) });
    if (collar) { const c = new THREE.Mesh(collar, rib); c.castShadow = true; a.root.add(c); }
    a.render();
    return () => { for (const p of parts) p.geo.dispose(); collar?.dispose(); outer.dispose(); inner.dispose(); rib.dispose(); };
  }, [garment, neck, trim]);

  useEffect(() => { const a = api.current; if (a) a.controls.autoRotate = spin; }, [spin]);

  if (failed) return <div className={`grid place-items-center rounded-lg bg-black/5 p-6 text-center text-sm text-black/60 ${className}`}>3D preview needs WebGL, which this browser has turned off. The design sheet still shows everything.</div>;
  return (
    <div className={`relative ${className}`}>
      <div ref={host} className="size-full cursor-grab touch-none active:cursor-grabbing" aria-label="3D preview. Drag to turn the garment, scroll to zoom." role="img" />
      <div className="absolute inset-x-0 bottom-2 flex flex-wrap justify-center gap-1.5">
        {(["front", "back", "side"] as const).map((v) => <button key={v} type="button" onClick={() => view(v)} className="rounded-full border border-black/15 bg-white/90 px-3 py-1 text-xs font-semibold capitalize hover:bg-white">{v}</button>)}
        <button type="button" aria-pressed={spin} onClick={() => setSpin((s) => !s)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${spin ? "border-black bg-black text-white" : "border-black/15 bg-white/90"}`}>Turn</button>
      </div>
    </div>
  );
});
