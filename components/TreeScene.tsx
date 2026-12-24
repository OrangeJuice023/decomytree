"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Billboard, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPixelatedPass } from "three/addons/postprocessing/RenderPixelatedPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { getNameLabel, getPatternTexture, getStickerTexture } from "@/lib/three-textures";
import { thump } from "@/lib/sound";
import type { Wish } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Pixelation pass                                                     */
/* ------------------------------------------------------------------ */

function PixelPass({ size }: { size: number }) {
  const { gl, scene, camera, size: viewport } = useThree();
  const composer = useMemo(() => new EffectComposer(gl), [gl]);

  useEffect(() => {
    const pixelPass = new RenderPixelatedPass(size, scene, camera);
    pixelPass.normalEdgeStrength = 0.3;
    pixelPass.depthEdgeStrength = 0.4;
    const out = new OutputPass();
    composer.addPass(pixelPass);
    composer.addPass(out);
    composer.setSize(viewport.width, viewport.height);
    return () => {
      composer.removePass(pixelPass);
      composer.removePass(out);
    };
  }, [composer, scene, camera, size, viewport.width, viewport.height]);

  useFrame((_, delta) => {
    composer.render(delta);
  }, 1);

  return null;
}

/* ------------------------------------------------------------------ */
/* Camera + controls                                                   */
/* ------------------------------------------------------------------ */

function Controls({ spinSpeed }: { spinSpeed: number }) {
  const { camera, size } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);

  // Frame the whole tree on narrow phone screens.
  useEffect(() => {
    const narrow = size.width / Math.max(1, size.height) < 0.85;
    camera.position.set(0, narrow ? 4.8 : 3.8, narrow ? 16 : 12);
  }, [camera, size.width, size.height]);

  // Ease the spin speed so the intro swirl settles smoothly.
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    c.autoRotateSpeed += (spinSpeed - c.autoRotateSpeed) * Math.min(1, dt * 2.2);
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, 2.6, 0]}
      autoRotate
      autoRotateSpeed={spinSpeed}
      enableDamping
      enablePan={false}
      minDistance={6.5}
      maxDistance={18}
      minPolarAngle={0.65}
      maxPolarAngle={1.5}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Voxel pine tree                                                     */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Voxel {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
}

function buildTreeVoxels(): Voxel[] {
  const rand = mulberry32(20261225);
  const greens = ["#1e6f50", "#289672", "#25a06f", "#1a6247"];
  const voxels: Voxel[] = [];
  const step = 0.34;
  for (let y = 0.9; y <= 4.72; y += step) {
    const t = (y - 0.85) / (4.7 - 0.85);
    const r = 2.3 + (0.22 - 2.3) * t;
    for (let x = -r; x <= r; x += step) {
      for (let z = -r; z <= r; z += step) {
        const d = Math.sqrt(x * x + z * z);
        if (d > r) continue;
        const edge = d / Math.max(0.001, r);
        if (edge > 0.72 && rand() < (edge - 0.72) * 3.4) continue;
        const snow = edge > 0.6 && rand() < 0.17;
        voxels.push({
          x: x + (rand() - 0.5) * 0.04,
          y,
          z: z + (rand() - 0.5) * 0.04,
          color: new THREE.Color(snow ? "#eef4ff" : greens[Math.floor(rand() * greens.length)]),
        });
      }
    }
  }
  return voxels;
}

function VoxelTree() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const voxels = useMemo(buildTreeVoxels, []);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const dummy = new THREE.Object3D();
    voxels.forEach((v, i) => {
      dummy.position.set(v.x, v.y, v.z);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, v.color);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [voxels]);

  return (
    <group>
      {/* Trunk */}
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.55, 1.1, 0.55]} />
        <meshLambertMaterial color="#6b4226" />
      </mesh>
      <instancedMesh ref={mesh} args={[undefined, undefined, voxels.length]} frustumCulled={false}>
        <boxGeometry args={[0.37, 0.37, 0.37]} />
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Twinkling light string                                              */
/* ------------------------------------------------------------------ */

function LightString() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const bulbs = useMemo(() => {
    const rand = mulberry32(77);
    const colors = ["#ffd166", "#e63946", "#7ddf90", "#eef4ff", "#ff9f5a"];
    const out: { pos: [number, number, number]; color: THREE.Color }[] = [];
    const turns = 5;
    const count = 72;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const y = 1.1 + t * 3.4;
      const ct = (y - 0.85) / (4.7 - 0.85);
      const r = (2.3 + (0.22 - 2.3) * ct) * 1.0 + 0.12;
      const a = t * turns * Math.PI * 2;
      out.push({
        pos: [Math.cos(a) * r, y, Math.sin(a) * r],
        color: new THREE.Color(colors[Math.floor(rand() * colors.length)]),
      });
    }
    return out;
  }, []);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const dummy = new THREE.Object3D();
    bulbs.forEach((b, i) => {
      dummy.position.set(...b.pos);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, b.color);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [bulbs]);

  useFrame(({ clock }) => {
    if (mat.current) {
      const tw = 0.72 + 0.28 * Math.sin(clock.elapsedTime * 4);
      mat.current.color.setScalar(tw);
    }
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, bulbs.length]} frustumCulled={false}>
      <sphereGeometry args={[0.07, 6, 5]} />
      <meshBasicMaterial ref={mat} toneMapped={false} />
    </instancedMesh>
  );
}

/* ------------------------------------------------------------------ */
/* Star topper with tap burst                                          */
/* ------------------------------------------------------------------ */

function StarTopper({ glow, onTap }: { glow: number; onTap: () => void }) {
  const group = useRef<THREE.Group>(null);
  const [burst, setBurst] = useState(0);
  const dirs = useMemo(() => {
    const rand = mulberry32(9);
    return Array.from({ length: 14 }, () => {
      const a = rand() * Math.PI * 2;
      const b = (rand() - 0.35) * Math.PI;
      return new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b) + 0.4, Math.sin(a) * Math.cos(b));
    });
  }, []);

  useFrame((state, dt) => {
    if (group.current) {
      group.current.rotation.y += dt * (0.7 + glow * 0.35);
      const s = 1 + glow * 0.12 + Math.sin(state.clock.elapsedTime * 4) * 0.06;
      group.current.scale.setScalar(s);
    }
    if (burst > 0) setBurst((b) => Math.min(1, b + dt * 1.5));
  });

  const tap = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setBurst(0.0001);
    onTap();
  };

  return (
    <group position={[0, 5.15, 0]}>
      <group ref={group} onClick={tap} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "auto")}>
        <mesh>
          <boxGeometry args={[0.34, 0.34, 0.34]} />
          <meshBasicMaterial color="#ffd166" toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.9, 0.22, 0.22]} />
          <meshBasicMaterial color="#ffd166" toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.22, 0.9, 0.22]} />
          <meshBasicMaterial color="#ffdf8e" toneMapped={false} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.22, 0.22, 0.9]} />
          <meshBasicMaterial color="#ffdf8e" toneMapped={false} />
        </mesh>
      </group>
      {burst > 0 && burst < 1 && (
        <group>
          {dirs.map((d, i) => (
            <mesh key={i} position={[d.x * burst * 2.2, d.y * burst * 2.2, d.z * burst * 2.2]}>
              <boxGeometry args={[0.12, 0.12, 0.12]} />
              <meshBasicMaterial color={i % 2 === 0 ? "#ffd166" : "#eef4ff"} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Wishes: hanging balls + gift boxes                                  */
/* ------------------------------------------------------------------ */

function selectCursor(on: boolean): void {
  document.body.style.cursor = on ? "pointer" : "auto";
}

function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    const done = () => {
      if (on) setReady(true);
    };
    if (typeof document !== "undefined" && document.fonts) {
      document.fonts.ready.then(done).catch(() => undefined);
      const id = setTimeout(done, 2500);
      return () => {
        on = false;
        clearTimeout(id);
      };
    }
    done();
    return undefined;
  }, []);
  return ready;
}

/** Floating sender name above a wish. Hidden wishes get no tag at all. */
function NameTag({
  name,
  position,
  onOpen,
}: {
  name: string;
  position: [number, number, number];
  onOpen: () => void;
}) {
  const fontsReady = useFontsReady();
  const label = useMemo(() => (fontsReady ? getNameLabel(name) : null), [fontsReady, name]);
  if (!label) return null;
  const h = 0.36;
  return (
    <Billboard position={position}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
      >
        <planeGeometry args={[Math.min(h * label.aspect, 2.4), h]} />
        <meshBasicMaterial map={label.texture} transparent toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

function Ornament({ wish, onSelect }: { wish: Wish; onSelect: (w: Wish) => void }) {
  const [hovered, setHovered] = useState(false);
  const tex = useMemo(
    () => getPatternTexture(wish.primaryColor, wish.secondaryColor, wish.pattern),
    [wish.primaryColor, wish.secondaryColor, wish.pattern],
  );
  const sticker = useMemo(
    () => (wish.stickerData ? getStickerTexture(wish.stickerData) : null),
    [wish.stickerData],
  );

  const open = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(wish);
  };

  return (
    <group position={[wish.posX, wish.posY, wish.posZ]} scale={hovered ? 1.22 : 1}>
      <mesh position={[0, 0.32, 0]}>
        <boxGeometry args={[0.035, 0.34, 0.035]} />
        <meshLambertMaterial color="#8a6a1f" />
      </mesh>
      <mesh
        onClick={open}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          selectCursor(true);
        }}
        onPointerOut={() => {
          setHovered(false);
          selectCursor(false);
        }}
      >
        <icosahedronGeometry args={[0.24, 1]} />
        <meshLambertMaterial map={tex} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.1, 6]} />
        <meshLambertMaterial color="#ffd166" />
      </mesh>
      {!wish.hidden && <NameTag name={wish.senderName} position={[0, 0.74, 0]} onOpen={() => onSelect(wish)} />}
      {sticker && (
        <Billboard position={[0.34, -0.08, 0]}>
          <mesh position={[0, 0, -0.006]}>
            <planeGeometry args={[0.37, 0.37]} />
            <meshBasicMaterial color="#eef4ff" />
          </mesh>
          <mesh onClick={open}>
            <planeGeometry args={[0.31, 0.31]} />
            <meshBasicMaterial map={sticker} transparent toneMapped={false} />
          </mesh>
        </Billboard>
      )}
    </group>
  );
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

function Gift({ wish, onSelect }: { wish: Wish; onSelect: (w: Wish) => void }) {
  const [hovered, setHovered] = useState(false);
  const tex = useMemo(
    () => getPatternTexture(wish.primaryColor, wish.secondaryColor, wish.pattern),
    [wish.primaryColor, wish.secondaryColor, wish.pattern],
  );
  const sticker = useMemo(
    () => (wish.stickerData ? getStickerTexture(wish.stickerData) : null),
    [wish.stickerData],
  );
  const s = useMemo(() => 0.85 + (hashId(wish.id) % 5) * 0.09, [wish.id]);

  const open = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(wish);
  };

  return (
    <group position={[wish.posX, 0, wish.posZ]} rotation={[0, wish.rotationY, 0]} scale={hovered ? s * 1.15 : s}>
      <mesh
        position={[0, 0.3, 0]}
        onClick={open}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          selectCursor(true);
        }}
        onPointerOut={() => {
          setHovered(false);
          selectCursor(false);
        }}
      >
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshLambertMaterial map={tex} />
      </mesh>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.64, 0.64, 0.15]} />
        <meshLambertMaterial color={wish.secondaryColor} />
      </mesh>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.15, 0.64, 0.64]} />
        <meshLambertMaterial color={wish.secondaryColor} />
      </mesh>
      <mesh position={[-0.13, 0.67, 0]} rotation={[0, 0, 0.5]}>
        <boxGeometry args={[0.22, 0.1, 0.13]} />
        <meshLambertMaterial color={wish.secondaryColor} />
      </mesh>
      <mesh position={[0.13, 0.67, 0]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.22, 0.1, 0.13]} />
        <meshLambertMaterial color={wish.secondaryColor} />
      </mesh>
      {!wish.hidden && <NameTag name={wish.senderName} position={[0, 1.22, 0]} onOpen={() => onSelect(wish)} />}
      {sticker && (
        <mesh position={[0, 0.3, 0.335]} onClick={open}>
          <planeGeometry args={[0.26, 0.26]} />
          <meshBasicMaterial map={sticker} transparent toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Environment: snow ground, mini pines, snowfall, night sky           */
/* ------------------------------------------------------------------ */

function Ground() {
  const mounds = useMemo(() => {
    const rand = mulberry32(4);
    return Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + rand() * 0.5;
      const r = 3.4 + rand() * 1.8;
      return { pos: [Math.cos(a) * r, -0.12, Math.sin(a) * r] as const, s: 0.5 + rand() * 0.6 };
    });
  }, []);
  const outer = useMemo(() => {
    const rand = mulberry32(11);
    return Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + rand() * 0.6;
      const r = 7 + rand() * 5;
      return { pos: [Math.cos(a) * r, -1.02, Math.sin(a) * r] as const, s: 0.6 + rand() * 0.9 };
    });
  }, []);
  return (
    <group>
      {/* Outer night land the mini pines stand on. */}
      <mesh position={[0, -1.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[17.7, 40]} />
        <meshLambertMaterial color="#0e1530" />
      </mesh>
      <mesh position={[0, -0.9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[17, 40]} />
        <meshLambertMaterial color="#1a2650" />
      </mesh>
      <mesh position={[0, -0.62, 0]}>
        <cylinderGeometry args={[5.9, 6.2, 0.5, 24]} />
        <meshLambertMaterial color="#1b2845" />
      </mesh>
      <mesh position={[0, -0.3, 0]}>
        <cylinderGeometry args={[5.4, 5.7, 0.6, 24]} />
        <meshLambertMaterial color="#dfe8fa" />
      </mesh>
      {mounds.map((m, i) => (
        <mesh key={i} position={[m.pos[0], m.pos[1], m.pos[2]]} scale={[m.s, m.s * 0.45, m.s]}>
          <icosahedronGeometry args={[1, 0]} />
          <meshLambertMaterial color="#eef4ff" flatShading />
        </mesh>
      ))}
      {outer.map((m, i) => (
        <mesh key={`o${i}`} position={[m.pos[0], m.pos[1], m.pos[2]]} scale={[m.s, m.s * 0.45, m.s]}>
          <icosahedronGeometry args={[1, 0]} />
          <meshLambertMaterial color="#2a3c6e" flatShading />
        </mesh>
      ))}
    </group>
  );
}

function MiniPine({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.3, 0.5, 0.3]} />
        <meshLambertMaterial color="#6b4226" />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <coneGeometry args={[0.9, 1.1, 7]} />
        <meshLambertMaterial color="#1e6f50" flatShading />
      </mesh>
      <mesh position={[0, 1.6, 0]}>
        <coneGeometry args={[0.65, 0.9, 7]} />
        <meshLambertMaterial color="#289672" flatShading />
      </mesh>
      <mesh position={[0, 2.15, 0]}>
        <coneGeometry args={[0.4, 0.6, 7]} />
        <meshLambertMaterial color="#eef4ff" flatShading />
      </mesh>
    </group>
  );
}

function Snowfall({ count = 320 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null);
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = Math.random() * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
      speeds[i] = 0.6 + Math.random() * 1.4;
    }
    return { positions, speeds };
  }, [count]);

  useFrame((state, dt) => {
    const p = ref.current;
    if (!p) return;
    const attr = p.geometry.getAttribute("position") as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      a[i * 3 + 1] -= speeds[i] * dt;
      a[i * 3] += Math.sin(t * 1.5 + i) * dt * 0.3;
      if (a[i * 3 + 1] < 0) {
        a[i * 3 + 1] = 12;
        a[i * 3] = (Math.random() - 0.5) * 26;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.09} color="#eef4ff" sizeAttenuation transparent opacity={0.9} depthWrite={false} />
    </points>
  );
}

function NightSky() {
  const positions = useMemo(() => {
    const rand = mulberry32(31);
    const arr = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      const a = rand() * Math.PI * 2;
      const e = 0.15 + rand() * 1.2;
      const r = 26 + rand() * 10;
      arr[i * 3] = Math.cos(a) * Math.cos(e) * r;
      arr[i * 3 + 1] = Math.sin(e) * r * 0.6 + 2;
      arr[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    return arr;
  }, []);
  return (
    <group>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.18} color="#eef4ff" sizeAttenuation toneMapped={false} depthWrite={false} />
      </points>
      <mesh position={[-10, 8.5, -15]} rotation={[0, 0.5, 0]}>
        <circleGeometry args={[1.6, 18]} />
        <meshBasicMaterial color="#f4f0dc" toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Fireworks: rockets from the outer land, square-pixel bursts        */
/* ------------------------------------------------------------------ */

const FW_MAX = 420;
const FW_RGB: [number, number, number][] = ["#ffd166", "#e63946", "#7ddf90", "#4cc9f0", "#f72585", "#eef4ff"].map(
  (c) => {
    const t = new THREE.Color(c);
    return [t.r, t.g, t.b];
  },
);

interface FWParticle {
  alive: boolean;
  rocket: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

function Fireworks() {
  const ref = useRef<THREE.Points>(null);
  const store = useMemo(() => {
    const positions = new Float32Array(FW_MAX * 3).fill(-999);
    const colors = new Float32Array(FW_MAX * 3);
    const parts: FWParticle[] = Array.from({ length: FW_MAX }, () => ({
      alive: false,
      rocket: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      r: 1,
      g: 1,
      b: 1,
    }));
    return { positions, colors, parts, timer: 2, cursor: 0 };
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const { positions, colors, parts } = store;

    const spawn = (init: Partial<FWParticle> & { x: number; y: number; z: number }): void => {
      for (let n = 0; n < FW_MAX; n++) {
        store.cursor = (store.cursor + 1) % FW_MAX;
        const p = parts[store.cursor];
        if (!p.alive) {
          Object.assign(
            p,
            { alive: true, rocket: false, vx: 0, vy: 0, vz: 0, life: 1, maxLife: 1, r: 1, g: 1, b: 1 },
            init,
          );
          return;
        }
      }
    };

    const explode = (x: number, y: number, z: number): void => {
      const colA = FW_RGB[Math.floor(Math.random() * FW_RGB.length)];
      const colB = FW_RGB[Math.floor(Math.random() * FW_RGB.length)];
      const count = 50 + Math.floor(Math.random() * 25);
      for (let i = 0; i < count; i++) {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const sp = 2.5 + Math.random() * 2.8;
        const col = Math.random() < 0.7 ? colA : colB;
        const life = 1.1 + Math.random() * 0.8;
        spawn({
          x,
          y,
          z,
          vx: Math.sin(ph) * Math.cos(th) * sp,
          vy: Math.cos(ph) * sp * 0.9 + 0.8,
          vz: Math.sin(ph) * Math.sin(th) * sp,
          life,
          maxLife: life,
          r: col[0],
          g: col[1],
          b: col[2],
        });
      }
      thump();
    };

    store.timer -= dt;
    if (store.timer <= 0) {
      store.timer = 3.5 + Math.random() * 4.5;
      const a = Math.random() * Math.PI * 2;
      const r = 7 + Math.random() * 3.5;
      const life = 1.1 + Math.random() * 0.3;
      spawn({
        rocket: true,
        x: Math.cos(a) * r,
        y: -0.5,
        z: Math.sin(a) * r,
        vx: -Math.cos(a) * 0.5,
        vy: 6.5 + Math.random() * 2,
        vz: -Math.sin(a) * 0.5,
        life,
        maxLife: life,
        r: 1,
        g: 0.85,
        b: 0.5,
      });
    }

    for (let i = 0; i < FW_MAX; i++) {
      const p = parts[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        if (p.rocket) explode(p.x, p.y, p.z);
        positions[i * 3 + 1] = -999;
        continue;
      }
      if (p.rocket) {
        p.vy -= 1.1 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (Math.random() < 0.7) {
          spawn({
            x: p.x,
            y: p.y,
            z: p.z,
            vx: (Math.random() - 0.5) * 0.6,
            vy: -0.5 - Math.random(),
            vz: (Math.random() - 0.5) * 0.6,
            life: 0.4,
            maxLife: 0.4,
            r: 1,
            g: 0.8,
            b: 0.45,
          });
        }
      } else {
        p.vy -= 3.2 * dt;
        p.vx *= 1 - 0.5 * dt;
        p.vy *= 1 - 0.2 * dt;
        p.vz *= 1 - 0.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
      const f = Math.min(1, p.life / (p.maxLife * 0.6));
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      colors[i * 3] = p.r * f;
      colors[i * 3 + 1] = p.g * f;
      colors[i * 3 + 2] = p.b * f;
    }

    const pts = ref.current;
    if (pts) {
      (pts.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      (pts.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    }
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[store.positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[store.colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.17}
        vertexColors
        sizeAttenuation
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ------------------------------------------------------------------ */
/* Scene root                                                          */
/* ------------------------------------------------------------------ */

export default function TreeScene({
  wishes,
  spinSpeed,
  pixelSize,
  glowLevel,
  onSelectWish,
  onStarTap,
  onGlReady,
}: {
  wishes: Wish[];
  spinSpeed: number;
  pixelSize: number;
  glowLevel: number;
  onSelectWish: (w: Wish) => void;
  onStarTap: () => void;
  onGlReady: (el: HTMLCanvasElement) => void;
}) {
  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={1}
        camera={{ position: [0, 3.8, 12], fov: 40, near: 0.1, far: 120 }}
        gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance", stencil: false }}
        onCreated={({ gl, scene }) => {
          scene.background = new THREE.Color("#0b1026");
          scene.fog = new THREE.Fog("#0b1026", 22, 40);
          onGlReady(gl.domElement);
        }}
      >
        <ambientLight intensity={0.9} color="#cdd8ff" />
        <directionalLight position={[6, 10, 6]} intensity={1.5} color="#fff2d9" />
        <pointLight position={[3, 2.5, 3]} intensity={14} distance={13} decay={2} color="#ffd166" />
        <pointLight position={[-3, 4.2, -2]} intensity={10} distance={12} decay={2} color="#7ddf90" />

        <NightSky />
        <Ground />
        <MiniPine position={[-7.5, -0.9, -6]} scale={1.4} />
        <MiniPine position={[8, -0.9, -5]} scale={1.1} />
        <MiniPine position={[6.5, -0.9, -8.5]} scale={1.7} />
        <MiniPine position={[-9.5, -0.9, 2.5]} scale={1.2} />
        <MiniPine position={[9.5, -0.9, 4.5]} scale={1.5} />
        <MiniPine position={[-1.5, -0.9, -11]} scale={1.3} />
        <MiniPine position={[-4.5, -0.9, 10.5]} scale={1.0} />
        <MiniPine position={[5.5, -0.9, 10]} scale={1.25} />
        <VoxelTree />
        <LightString />
        <StarTopper glow={glowLevel} onTap={onStarTap} />

        {wishes.map((w) =>
          w.type === "ORNAMENT" ? (
            <Ornament key={w.id} wish={w} onSelect={onSelectWish} />
          ) : (
            <Gift key={w.id} wish={w} onSelect={onSelectWish} />
          ),
        )}

        <Snowfall />
        <Fireworks />
        <Controls spinSpeed={spinSpeed} />
        <PixelPass size={pixelSize} />
      </Canvas>
    </div>
  );
}
