'use client';
import { useEffect, useRef, type PointerEvent } from 'react';
import { Rotate3D } from 'lucide-react';
import lettering from '@/lib/lettering.json';
import type { Kind } from './webgl';
import { asset } from './assets';

export function Sculpture({ kind, turn = false }: { kind: Kind; turn?: boolean }) {
  const target = useRef<HTMLDivElement>(null);
  const input = useRef({ drag: 0, tilt: 0, paused: false });
  useEffect(() => {
    const host = target.current!;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    let live = true,
      active = false;
    let dispose: (() => void) | undefined;
    const check = () => {
      if (
        preference.matches ||
        (navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData
      ) {
        dispose?.();
        dispose = undefined;
        return;
      }
      if (active && !dispose)
        void import('./webgl')
          .then(({ mountScene }) => {
            if (live && active && !preference.matches && !dispose)
              dispose = mountScene(host, kind, input.current);
          })
          .catch(() => {
            console.warn('3D module unavailable',kind);
          });
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        active = entry.isIntersecting;
        check();
      },
      { rootMargin: '300px' },
    );
    observer.observe(host);
    preference.addEventListener('change', check);
    return () => {
      live = false;
      observer.disconnect();
      preference.removeEventListener('change', check);
      dispose?.();
    };
  }, [kind]);
  const dragging = useRef({ x: 0, y: 0 });
  function grab(e: PointerEvent<HTMLDivElement>) {
    if (!turn) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = { x: e.clientX, y: e.clientY };
    input.current.paused = true;
  }
  function rotate(e: PointerEvent<HTMLDivElement>) {
    if (!turn || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const c = input.current;
    c.drag += (e.clientX - dragging.current.x) * 0.012;
    c.tilt = Math.max(-0.65, Math.min(0.62, c.tilt + (e.clientY - dragging.current.y) * 0.008));
    dragging.current = { x: e.clientX, y: e.clientY };
  }
  return (
    <div
      className={'sculpture ' + kind + (turn ? ' turn' : '')}
      onPointerDown={grab}
      onPointerMove={rotate}
      onLostPointerCapture={() => {
        input.current.paused = false;
      }}
    >
      <div ref={target} className="gl-view" aria-hidden="true" />
      {kind === 'title' ? (
        <svg
          aria-hidden="true"
          viewBox={lettering.box.join(' ')}
          preserveAspectRatio="none"
          className="fallback"
        >
          <defs>
            <linearGradient id="fire" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#ff4d22" />
              <stop offset=".42" stopColor="#db3212" />
              <stop offset="1" stopColor="#240803" />
            </linearGradient>
          </defs>
          <path fill="url(#fire)" d={lettering.path} />
        </svg>
      ) : (
        <span
          className="fallback"
          aria-hidden="true"
          style={{ backgroundImage: 'url("' + asset(kind + '.webp') + '")' }}
        />
      )}
      {turn && (
        <button
          className="rotate"
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            input.current.drag += Math.PI / 3;
          }}
          aria-label={'Rotate ' + kind + ' model'}
        >
          <Rotate3D size={16} /> Drag or tap to rotate
        </button>
      )}
    </div>
  );
}
