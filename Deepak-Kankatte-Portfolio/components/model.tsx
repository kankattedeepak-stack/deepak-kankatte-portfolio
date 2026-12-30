'use client';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

type ModelProps = { pulse: number; active: boolean; onReady: () => void; onError: () => void };
const view = [2.85893, 5.748774, 10.669673] as const;
const half = 3.125;
const height = (half * 1000) / 1728;
function Machine({ pulse, active, onReady, onError }: ModelProps) {
  const { scene } = useLoader(GLTFLoader, '/printer.glb');
  const texture = useLoader(T.TextureLoader, '/printer.webp');
  const { gl, invalidate } = useThree();
  const pointer = useRef(0);
  const timer = useRef(-1);
  const ready = useRef(false);
  const group = useRef<T.Group>(null);
  // Bake the Cycles studio lighting onto the actual meshes in the same
  // orthographic projection. The roller and key keep their local pivots.
  const model = useMemo(() => {
    const camera = new T.OrthographicCamera(-half, half, height, -height, 0.1, 40);
    camera.position.set(...view);
    camera.lookAt(0, 1.06, 0);
    camera.updateMatrixWorld();
    const object = scene.clone(true);
    object.updateMatrixWorld(true);
    const ink = texture.clone();
    ink.colorSpace = T.SRGBColorSpace;
    ink.needsUpdate = true;
    const baked = new T.MeshBasicMaterial({ map: ink, side: T.DoubleSide, toneMapped: false });
    const roller = new T.MeshStandardMaterial({ color: '#2b2927', roughness: 0.64, metalness: 0.27 });
    object.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      node.geometry = node.geometry.clone();
      node.material = node.name === 'Roller' ? roller : baked;
      const p = node.geometry.attributes.position;
      const uv = new Float32Array(p.count * 2);
      const v = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld).project(camera);
        uv[i * 2] = 0.5 + 0.5 * v.x;
        uv[i * 2 + 1] = 0.5 + 0.5 * v.y;
      }
      node.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
    });
    return object;
  }, [scene, texture]);
  useEffect(() => {
    const el = gl.domElement;
    const move = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      pointer.current = Math.max(-1, Math.min(1, (2 * (e.clientX - rect.left)) / rect.width - 1)) * 0.028;
      invalidate();
    };
    const reset = () => {
      pointer.current = 0;
      invalidate();
    };
    const parent = el.closest('.machine');
    el.addEventListener('webglcontextlost', onError);
    if (active) {
      parent?.addEventListener('pointermove', move as EventListener);
      parent?.addEventListener('pointerleave', reset);
      invalidate();
    }
    return () => {
      parent?.removeEventListener('pointermove', move as EventListener);
      parent?.removeEventListener('pointerleave', reset);
      el.removeEventListener('webglcontextlost', onError);
    };
  }, [gl, invalidate, active, onError]);
  useEffect(() => {
    if (pulse) {
      timer.current = performance.now();
      invalidate();
    }
  }, [pulse, invalidate]);
  useFrame(() => {
    if (!active || !group.current) return;
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
    const t = timer.current < 0 ? 1 : Math.min(1, (performance.now() - timer.current) / 460);
    group.current.getObjectByName('Roller')!.rotation.x = 2 * Math.PI * (1 - (1 - t) ** 3);
    group.current.getObjectByName('Button')!.position.y =
      1.638 - 0.052 * Math.sin(Math.PI * Math.min(1, t * 2.4));
    const delta = pointer.current - group.current.rotation.y;
    group.current.rotation.y += delta * 0.17;
    if (Math.abs(delta) > 0.0001 || t < 1) invalidate();
  });
  return (
    <group ref={group}>
      <primitive object={model} />
    </group>
  );
}
export default function Model(props: ModelProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      orthographic
      camera={{
        position: [...view],
        manual: true,
        left: -half,
        right: half,
        top: height,
        bottom: -height,
        near: 0.1,
        far: 40,
      }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 1.06, 0);
        camera.updateProjectionMatrix();
      }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
    >
      <ambientLight intensity={1.1} />
      <directionalLight position={[-3, 6, 5]} intensity={3.4} />
      <Suspense fallback={null}>
        <Machine {...props} />
      </Suspense>
    </Canvas>
  );
}
