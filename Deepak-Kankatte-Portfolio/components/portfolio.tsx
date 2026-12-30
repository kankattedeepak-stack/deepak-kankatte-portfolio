'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { Journey } from './journey';
import { useProgress } from './use-progress';
import { Sculpture } from './sculpture';
import { asset } from './assets';
import { useState, useEffect } from 'react';
import { ArrowDown, ArrowUpRight, ArrowUp, ArrowLeft, Menu, X, MapPin, MousePointer2, FileText } from 'lucide-react';
import { profile, githubUrl } from '@/lib/profile';
import { fmt, indiaToday } from '@/lib/calendar';
import type { PublicData } from '@/lib/types';
import { Printer } from './printer';
import { Journal, Day } from './journal';
import { Practice } from './practice';
import { Projects, ProjectDetail } from './projects';

const nav = [
  ['Home', 'overview'],
  ['Projects', 'projects'],
  ['Journey', 'journey'],
  ['Practice', 'practice'],
  ['Work log', 'log'],
];
function Header({ section }: { section: string }) {
  const [menu, setMenu] = useState(false);
  const [current, setCurrent] = useState(section);
  useEffect(() => {
    if (section !== 'overview') return;
    const sections = nav.map(([, id]) => document.getElementById(id));
    const update = () => {
      const active = sections
        .filter((el) => el && el.getBoundingClientRect().top <= window.innerHeight * 0.35)
        .at(-1);
      setCurrent(
        window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8
          ? 'log'
          : active?.id || 'overview',
      );
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => window.removeEventListener('scroll', update);
  }, [section]);
  return (
    <header className="site-head">
      <div className="wrap topbar">
        <Link
          href="/#overview"
          className="identity"
          aria-label="Deepak Kankatte Portfolio home"
          onClick={() => setMenu(false)}
        >
          <svg viewBox="0 0 75 41" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M8 2H25C38 2 43 11 40 22Q36 39 18 39H0ZM17 12L13 29H19Q27 29 29 21Q31 12 24 12Z"
            />
            <path d="M41 2H52L49 15L62 2H75L56 20L67 39H54L46 25L43 39H32Q41 34 43 23Q46 10 41 2Z" />
          </svg>
          <i />
        </Link>
        <nav className={menu ? 'links visible' : 'links'} aria-label="Portfolio">
          {nav.map(([label, id]) => (
            <a
              key={id}
              href={'/#' + id}
              aria-current={current === id ? 'location' : undefined}
              onClick={() => setMenu(false)}
            >
              {label}
            </a>
          ))}
          <a className="menu-contact" href={profile.linkedin} target="_blank" rel="noreferrer"
             onClick={() => setMenu(false)}>
            Let’s talk
          </a>
        </nav>
        <div className="header-actions">
          <a href={profile.linkedin} target="_blank" rel="noreferrer" className="contact">
            Let’s talk <ArrowUpRight size={16} />
          </a>
          <a
            className="resume-download"
            href="/api/resume"
            download="Deepak_Kankatte_Resume.pdf"
            type="application/pdf"
            title="Download a PDF with the latest verified LeetCode and GitHub activity"
            onClick={() => setMenu(false)}
          >
            <FileText aria-hidden="true" size={17} strokeWidth={2.2} />
            Download Resume
          </a>
        </div>
        <button
          aria-label={menu ? 'Close menu' : 'Open menu'}
          aria-expanded={menu}
          className="hamburger"
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
function Social() {
  return (
    <div className="social">
      <a href={githubUrl} target="_blank" rel="noreferrer">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 .55a11.7 11.7 0 0 0-3.7 22.8c.59.11.8-.26.8-.56v-2.2c-3.26.71-3.95-1.38-3.95-1.38-.53-1.36-1.3-1.72-1.3-1.72-1.07-.73.08-.72.08-.72 1.18.08 1.8 1.22 1.8 1.22 1.05 1.8 2.75 1.28 3.42.98.11-.76.41-1.28.75-1.57-2.6-.3-5.34-1.3-5.34-5.79 0-1.28.46-2.33 1.21-3.15-.12-.29-.52-1.49.12-3.1 0 0 .98-.31 3.22 1.2a11 11 0 0 1 5.87 0c2.23-1.51 3.21-1.2 3.21-1.2.64 1.61.24 2.81.12 3.1.75.82 1.2 1.87 1.2 3.15 0 4.5-2.74 5.49-5.35 5.78.42.37.8 1.08.8 2.18v3.22c0 .31.2.68.8.56A11.7 11.7 0 0 0 12 .55Z" />
        </svg>
        GitHub
      </a>
      <a href={profile.linkedin} target="_blank" rel="noreferrer">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <rect width="24" height="24" rx="3" fill="currentColor" />
          <path
            fill="#111"
            d="M4 9h3.3v11H4zm1.65-5.4a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8M10 9h3.25v1.5c.5-.9 1.5-1.8 3.25-1.8 3 0 4 1.9 4 5V20h-3.4v-5.5c0-1.5-.2-2.75-1.8-2.75-1.6 0-1.95 1.25-1.95 2.75V20H10Z"
          />
        </svg>
        LinkedIn
      </a>
      <a href={profile.leetcode} target="_blank" rel="noreferrer">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="3"
          aria-hidden="true"
        >
          <path d="M16 2 5 13Q3.5 15 6 18l3 3q3 2.8 7 0l2-2M10 8q3-3 6-1l3 3M12.5 15h9" />
        </svg>
        LeetCode
      </a>
    </div>
  );
}
type Props = { initial: PublicData; today: string; day?: string; project?: string };
export default function Portfolio({ initial, today: startingDay, day, project }: Props) {
  const [data, setData] = useState(initial);
  const [today, setToday] = useState(startingDay);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let busy = false;
    const control = new AbortController();
    const check = async () => {
      if (document.hidden || busy) return;
      busy = true;
      setToday(indiaToday());
      const expired = data.repos.some((r) => Date.now() - Date.parse(r.verifiedAt) >= 172800000);
      try {
        const options = { signal: control.signal, cache: 'no-store' as const };
        const r = await fetch('/api/version', options);
        if (!r.ok) throw Error();
        const remote=await r.json() as {version:number;projectKey?:string};
        if (remote.version !== data.version || remote.projectKey !== data.projectKey || expired) {
          const next = await fetch('/api/public', options);
          if (!next.ok) throw Error();
          setData((await next.json()) as PublicData);
        }
        setOffline(false);
      } catch {
        if (!control.signal.aborted) {
          setOffline(true);
          if (expired)
            setData((d) => ({
              ...d,
              version: -1,
              stale: true,
              repos: [],
              entries: d.entries.filter((e) => !e.repo),
              solves: d.solves.filter((s) => !s.repo),
            }));
        }
      } finally {
        busy = false;
      }
    };
    void check();
    const interval = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(interval);
      control.abort();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [data]);
  const progress = useProgress(data.leetcode);
  const isHome = !day && !project;
  useEffect(() => {
    const update = () => {
      document.documentElement.style.setProperty(
        '--scroll',
        String(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)),
      );
      if (isHome)
        document
          .querySelector<HTMLElement>('.hero')
          ?.style.setProperty('--hero-y', String(Math.min(1, scrollY / innerHeight)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [isHome]);

  return (
    <div className="portfolio" id="overview">
      <div className="scroll-track" aria-hidden="true" />
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Header section={day ? 'log' : project ? 'projects' : 'overview'} />
      <main id="main" className="wrap">
        {day || project ? (
          <div className={day ? 'inner' : 'inner project-page'}>
            <a className="text-link" href={day ? '/#log' : '/#projects'}>
              <ArrowLeft size={17} />
              Back to {day ? 'work log' : 'projects'}
            </a>
            {day ? <Day entries={data.entries} day={day} /> : <ProjectDetail data={data} name={project!} />}
          </div>
        ) : (
          <>
            <Hero total={progress.snapshot?.total} />
            <Projects data={data} />
            <Journey />
            <Practice solves={data.solves} today={today} progress={progress} />
            <Journal
              entries={data.entries}
              today={today}
              printer={<Printer today={today} entries={data.entries} />}
            />
            <section id="about" className="connect block">
              <div className="eyebrow">05 / Get in touch</div>
              <h2>
                Let’s build
                <br />
                <span>together.</span>
              </h2>
              <div>
                <p>
                  I’m looking for internships in software engineering and applied AI. If you’re working on
                  something interesting, I’d love to hear about it.
                </p>
                <a className="cta" href={profile.linkedin} target="_blank" rel="noreferrer">
                  Connect on LinkedIn <ArrowUpRight size={18} />
                </a>
                <Social />
              </div>
            </section>
          </>
        )}
      </main>
      <footer className="wrap site-bottom">
        <a href="/">© {today.slice(0, 4)} {profile.name} Portfolio</a>
        <div>
          {offline ? 'Offline · ' : data.stale ? 'Sync delayed · ' : ''}
          {data.lastSync ? 'GitHub checked ' + fmt(indiaToday(new Date(data.lastSync))) : 'The Daily Build'}
        </div>
        <a href="#overview">
          Back to top <ArrowUp size={15} />
        </a>
      </footer>
    </div>
  );
}

const tags = [
  ['C++', 'blue'],
  ['Python', 'violet'],
  ['Java', 'green'],
  ['Git', 'yellow'],
  ['AI / ML', 'pink'],
];
function Hero({ total }: { total?: number }) {
  const stage = useRef<HTMLElement>(null);
  return (
    <section
      className="hero"
      ref={stage}
      aria-label="Introduction"
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        const style = stage.current!.style;
        style.setProperty('--mx', String((e.clientX / innerWidth - 0.5) * 2));
        style.setProperty('--my', String((e.clientY / innerHeight - 0.5) * 2));
      }}
      onPointerLeave={() => {
        stage.current?.style.removeProperty('--mx');
        stage.current?.style.removeProperty('--my');
      }}
    >
      <div className="word">
        <Sculpture kind="title" />
      </div>
      <div
        className="portrait"
        role="img"
        aria-label="Illustrated portrait of a young developer wearing a black hoodie"
      >
        <div style={{ backgroundImage: 'url("' + asset('deepak.webp') + '")' }} />
      </div>
      <div className="intro">
        <p className="hello">Hello, I’m</p>
        <h1>
          Deepak{' '}
          <br />
          Kankatte<span>.</span>
        </h1>
        <h2>
          Software developer <br />
          &amp; CSE student
        </h2>
        <p className="bio">I build software, explore applied AI and solve problems in C++.</p>
        <a className="cta" href="#projects">
          View projects <ArrowDown size={18} />
        </a>
      </div>
      <div className="cursor-layer" aria-hidden="true">
        {tags.map(([tag, tint]) => (
          <div key={tag} className={'cursor-tag ' + tint}>
            <div>
              <MousePointer2 fill="currentColor" size={19} strokeWidth={1.5} />
              <b>{tag}</b>
            </div>
          </div>
        ))}
      </div>
      <aside className="figures" aria-label="Quick links">
        <a href="#projects">
          <b>02</b>Projects
        </a>
        <a href="#practice">
          <b>{total ?? '—'}</b>LeetCode
          <br />
          solved
        </a>
        <a href="#journey">
          <b>2nd</b>Year of
          <br />
          engineering
        </a>
      </aside>
      <div className="hero-foot">
        <Social />
        <a className="scroll-prompt" href="#projects">
          <ArrowDown size={14} />
          Scroll to explore
        </a>
        <div className="location">
          <MapPin size={15} /> Bengaluru, IN
        </div>
      </div>
    </section>
  );
}
