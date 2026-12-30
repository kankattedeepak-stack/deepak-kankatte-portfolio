'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Sculpture } from './sculpture';

const chapters = [
  {
    model: 'school',
    place: 'Bijapur',
    label: 'Class 6 – Class 12',
    title: 'Sainik School Bijapur',
    href: 'https://ssbj.in/',
    copy: 'I joined Sainik School Bijapur in Class 6 and studied there through Class 12. Seven years on the same campus gave me a daily routine of classes, sports and training.',
  },
  {
    model: 'college',
    place: 'Bengaluru',
    label: 'B.E. / Currently studying',
    title: 'Bangalore Institute of Technology',
    href: 'https://www.bit-bangalore.edu.in/',
    copy: 'I’m in my second year of Computer Science and Engineering at BIT. Between classes, I practise DSA in C++, build AI projects and take them to hackathons.',
  },
] as const;

export function Journey() {
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const second = root.current!.querySelector<HTMLElement>('#college')!;
    function check() {
      const rect = second.getBoundingClientRect();
      const mobile = window.innerWidth <= 760;
      setActive(rect.top <= innerHeight * (mobile ? 0.7 : 0.52) ? 1 : 0);
    }
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);
  return (
    <section className="journey block" id="journey">
      <div className="eyebrow">02 / Education</div>
      <h2>
        My <span>journey.</span>
      </h2>
      <div className="journey-layout" ref={root}>
        <div className="journey-stage">
          <nav aria-label="Education chapters">
            {chapters.map((c, i) => (
              <a key={c.model} href={'#' + c.model} aria-current={active === i ? 'step' : undefined}>
                0{i + 1} / {c.place}
              </a>
            ))}
          </nav>
          <div className="campus-set">
            {chapters.map((c, i) => (
              <div
                key={c.model}
                className={'campus ' + (active === i ? 'active' : i ? 'after' : 'before')}
                inert={i !== active}
              >
                <Sculpture kind={c.model} turn />
              </div>
            ))}
          </div>
        </div>
        <div className="chapters">
          {chapters.map((c, i) => (
            <article key={c.model} id={c.model} className={active === i ? 'active' : ''}>
              <p className="small-label">
                <i /> 0{i + 1} &nbsp; / &nbsp; {c.label}
              </p>
              <h3>
                <a href={c.href} target="_blank" rel="noreferrer">
                  {c.title} <ArrowUpRight aria-hidden="true" />
                </a>
              </h3>
              <p>{c.copy}</p>
              <a className="text-link" href={c.href} target="_blank" rel="noreferrer">
                Visit {i ? 'college' : 'school'} website <ArrowUpRight size={17} />
              </a>
            </article>
          ))}
        </div>
      </div>
      <div className="toolkit">
        <b>My toolkit</b>
        {['C++', 'Python', 'Java', 'JavaScript', 'HTML', 'CSS', 'Git'].map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
      </div>
    </section>
  );
}
