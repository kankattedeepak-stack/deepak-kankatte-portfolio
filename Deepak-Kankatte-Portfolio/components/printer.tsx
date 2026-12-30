'use client';
import { Component, useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, RefreshCcw } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { fmt, shift, labels } from '@/lib/calendar';
import type { Entry } from '@/lib/types';
const Model = dynamic(() => import('./model'), { ssr: false });
class Fallback extends Component<{ children: React.ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Hardware({ pulse, reset }: { pulse: number; reset: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [capable, setCapable] = useState(false);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => {
    setReady(false);
    setCapable(false);
  }, []);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 700px)');
    const target = container.current!;
    const check = () => {
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (media.matches || connection?.saveData) {
        onError();
        return;
      }
      try {
        const context = document.createElement('canvas').getContext('webgl2');
        context?.getExtension('WEBGL_lose_context')?.loseContext();
        setCapable(!!context);
      } catch {
        onError();
      }
    };
    // Defer the printer mesh until the work log is near the viewport.
    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        check();
        nearby.disconnect();
      },
      { rootMargin: '420px' },
    );
    nearby.observe(target);
    media.addEventListener('change', check);
    let visible = false;
    const toggle = () => setActive(visible && !document.hidden);
    const observer = new IntersectionObserver(([v]) => {
      visible = v.isIntersecting;
      toggle();
    });
    observer.observe(target);
    document.addEventListener('visibilitychange', toggle);
    return () => {
      nearby.disconnect();
      observer.disconnect();
      media.removeEventListener('change', check);
      document.removeEventListener('visibilitychange', toggle);
    };
  }, [onError]);
  return (
    <div ref={container} className="machine">
      <Image
        className="poster"
        alt="A silver desktop printer with a translucent amber cover, a roller and an orange key."
        width={1728}
        height={1000}
        src="/printer.webp"
        unoptimized
        loading="lazy"
      />
      {capable && (
        <div className={'scene' + (ready ? ' loaded' : '')} aria-hidden="true">
          <Fallback onError={onError}>
            <Model active={active} pulse={pulse} onReady={onReady} onError={onError} />
          </Fallback>
        </div>
      )}
      <button
        className="print-key"
        onClick={reset}
        aria-label="Print the latest entry"
        title="Print the latest entry"
      />
    </div>
  );
}
export function Printer({ entries, today }: { entries: Entry[]; today: string }) {
  const latest = entries[0]?.date || today;
  const [picked, setPicked] = useState('');
  const selected = picked || latest;
  const [pulse, setPulse] = useState(0);
  const [end, setEnd] = useState('');
  const last = end || (selected < shift(today, -6) ? selected : today);
  const input = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();
  const current = entries.filter((e) => e.date === selected);
  const item = current[0];
  const previous = entries.find((e) => e.date < selected)?.date;
  function choose(date: string) {
    setPicked(date);
    setPulse((v) => v + 1);
    const value = date || latest;
    setEnd(!date ? '' : value < shift(last, -6) || value > last ? value : last);
  }
  const dates = Array.from({ length: 7 }, (_, i) => shift(last, i - 6));
  function week(by: number) {
    const to = shift(last, by);
    const final = to > today ? today : to;
    setEnd(final);
    setPicked(final);
    setPulse((v) => v + 1);
  }
  return (
    <div className="printer-box" aria-label="Interactive daily printer">
      <div className="stage">
        <div className="paper-grid" aria-hidden="true" />
        <div className="device">
          <Hardware pulse={pulse} reset={() => choose('')} />
          <div className="ticket-mask">
            <motion.div
              className="slip"
              key={selected + pulse}
              initial={pulse && !reduced ? { y: '-102%' } : false}
              animate={{ y: 0 }}
              transition={{ duration: reduced ? 0 : 0.46, ease: [0.22, 0.73, 0.25, 1] }}
            >
              <div className="receipt-header">
                <span>
                  <i /> Work log
                </span>
                <time dateTime={selected}>{fmt(selected)}</time>
              </div>
              <div className="receipt-copy" aria-live="polite">
                <strong className={item ? undefined : 'empty-day'}>
                  {item?.title || 'No public entry for this day'}
                </strong>
                {item && <p>{item.body || labels[item.category]}</p>}
              </div>
              <div className="receipt-foot">
                {item && (
                  <a href={'/log/' + selected}>
                    View day <ArrowUpRight size={13} />
                  </a>
                )}
                {item?.url ? (
                  <a href={item.url} target="_blank" rel="noreferrer">
                    Source ↗
                  </a>
                ) : item ? (
                  <i className="barcode" aria-hidden="true" />
                ) : null}
                {!item && previous && (
                  <button onClick={() => choose(previous)}>
                    Previous entry <ChevronLeft size={13} />
                  </button>
                )}
                {!item && !previous && entries.length > 0 && (
                  <button onClick={() => choose('')}>
                    Latest entry <RefreshCcw size={13} />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </div>
      <div className="date-strip" role="group" aria-label="Choose a work log date">
        <button className="step" aria-label="Previous week" onClick={() => week(-7)}>
          <ChevronLeft size={17} />
        </button>
        {dates.map((d) => (
          <button
            className="day"
            key={d}
            aria-label={fmt(d)}
            onClick={() => choose(d)}
            aria-pressed={selected === d}
          >
            <span>{fmt(d, { weekday: 'short' })}</span>
            {d.slice(-2)}
            {entries.some((e) => e.date === d) && <i />}
          </button>
        ))}
        <button className="step" aria-label="Next week" disabled={last >= today} onClick={() => week(7)}>
          <ChevronRight size={17} />
        </button>
        <label className="picker" title="Pick a date">
          <CalendarDays size={18} />
          <input
            aria-label="Pick a date"
            type="date"
            ref={input}
            value={selected}
            max={today}
            min="2000-01-01"
            onClick={() => {
              try {
                input.current?.showPicker();
              } catch {}
            }}
            onChange={(e) => {
              if (e.target.value && e.target.value <= today && e.target.value >= '2000-01-01')
                choose(e.target.value);
            }}
          />
        </label>
      </div>
    </div>
  );
}
