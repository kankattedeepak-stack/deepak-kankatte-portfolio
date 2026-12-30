'use client';
import { useState } from 'react';
import { ArrowUpRight, ArrowRight, RotateCcw } from 'lucide-react';
import { githubUrl } from '@/lib/profile';
import { showcase } from '@/lib/showcase';
import { fmt, indiaToday } from '@/lib/calendar';
import type { PublicData,Repo } from '@/lib/types';
import {featureCopy} from '@/lib/project-copy';
import { Sculpture } from './sculpture';
import { EntryList } from './journal';

export function Projects({ data }: { data: PublicData }) {
  return (
    <section className="projects block" id="projects">
      <div className="eyebrow">01 / GitHub</div>
      <div className="section-title">
        <h2>
          Selected <span>work.</span>
        </h2>
        <a className="text-link" href={githubUrl} target="_blank" rel="noreferrer">
          GitHub profile <ArrowUpRight size={17} />
        </a>
      </div>
      <div className="works">
        {showcase.map((item, i) => {
          const synced = data.repos.find((r) => r.name === item.name);
          return (
            <article key={item.name} className="project-tile">
              <a href={'/projects/' + item.name} className="open-project">
                <div className="object-stage">
                  <span>
                    0{i + 1} / {item.event}
                  </span>
                  <Sculpture kind={item.model} />
                  <div className="out-arrow">
                    <ArrowUpRight />
                  </div>
                </div>
                <h3>{item.title}</h3>
                <p>{synced?.description || item.intro}</p>
                <span className="stack">{item.stack.join('   /   ')}</span>
                <span className="text-link">
                  Case study <ArrowRight size={17} />
                </span>
              </a>
              {synced && (
                <a className="repo-link" href={githubUrl + '/' + item.name} target="_blank" rel="noreferrer">
                  GitHub · Updated {fmt(indiaToday(new Date(synced.pushedAt || synced.verifiedAt)))}{' '}
                  <ArrowUpRight size={14} />
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function StockDemo() {
  const [step, setStep] = useState(0);
  const steps = [
    [
      'Local store',
      '₹849 · 2 days',
      'Aviators cost ₹500. Lenses add ₹300 and delivery adds ₹49. The local store has one pair left.',
      'Simulate a stock change',
    ],
    [
      'Stock changed',
      'Reservation blocked',
      'Someone else just bought the last pair. The quote fails the stock check and the cart stays empty.',
      'Find another option',
    ],
    [
      'Warehouse',
      '₹800 · 5 days',
      'The warehouse has the same frame and lenses. Delivery is free, but the order will take three extra days.',
      'Accept the longer wait',
    ],
    [
      'Revised quote',
      '₹800 · 5 days',
      'The new deadline is approved. The shopper still needs to confirm before anything enters the cart.',
      'Add to demo cart',
    ],
    [
      'Demo cart',
      '1 pair · ₹800',
      'The new quote passed the final check. The pair is on a temporary hold. No order was placed.',
      'Replay',
    ],
  ];
  const [label, title, body, action] = steps[step];
  return (
    <div className="example">
      <div className="small-label">Demo / {label}</div>
      <div key={step} aria-live="polite">
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
      <button className="cta" onClick={() => setStep((step + 1) % steps.length)}>
        {action} {step === 4 ? <RotateCcw size={17} /> : <ArrowRight size={17} />}
      </button>
    </div>
  );
}
function RiskDemo() {
  const [score, setScore] = useState(52);
  const [decision, copy] =
    score < 35
      ? ['Auto-clear', 'The order goes through without a manual check.']
      : score < 65
        ? ['Human review', 'A reviewer checks the order and the factors behind the score.']
        : ['Enhanced review', 'The merchant takes a closer look before shipping.'];
  return (
    <div className="example">
      <label className="small-label" htmlFor="score">
        Demo / Adjust the risk score
      </label>
      <output htmlFor="score" aria-live="polite">
        <strong>
          {(score / 100).toFixed(2)} · {decision}
        </strong>
      </output>
      <input
        type="range"
        id="score"
        min={0}
        max={100}
        value={score}
        onChange={(e) => setScore(+e.target.value)}
      />
      <p>{copy}</p>
    </div>
  );
}

function Story({ lens,repo }: { lens: boolean;repo?:Repo }) {
  const additions=featureCopy(repo);
  return (
    <div className="story-copy">
      <section>
        <div className="eyebrow">01 / The problem</div>
        <h2>{lens ? 'Will this pair actually work?' : 'Which orders need a second look?'}</h2>
        {lens ? (
          <p>
            A shopper needs glasses that fit their face, work with their prescription and arrive on time. A
            frame can look affordable until the lenses and delivery are added. A recommendation can also go
            out of stock while the shopper is deciding.
          </p>
        ) : (
          <p>
            Returns cost merchants money, but reviewing every order delays shipping and takes staff time. The
            challenge is to identify risky orders before dispatch and give the reviewer a clear reason to
            check each one.
          </p>
        )}
      </section>
      <section>
        <div className="eyebrow">02 / My solution</div>
        <h2>{lens ? 'Check the complete cart.' : 'Explain each decision.'}</h2>
        {lens ? (
          <>
            <p>
              I built a conversational assistant that turns a shopper’s request into checks against a
              catalogue of frames and lenses.
            </p>
            <ol>
              <li>
                <b>Understand the request.</b> Extract the budget, fit, style, prescription, location and
                deadline. Ask for any details needed to decide.
              </li>
              <li>
                <b>Verify each pair.</b> Compare frame measurements and lens compatibility, check local and
                warehouse stock, then add lab time, shipping and all costs.
              </li>
              <li>
                <b>Recover safely.</b> Recheck the quote before a temporary hold. If stock changes or no pair
                qualifies, explain the constraint. Let the shopper approve a trade-off and confirm the new
                cart.
              </li>
            </ol>
          </>
        ) : (
          <>
            <p>
              I trained a balanced logistic regression model on simulated orders and exposed its decisions
              through a FastAPI endpoint.
            </p>
            <ol>
              <li>
                <b>Score the order.</b> Standardize seven inputs covering order value, relative price, past
                returns, account age, delivery timing, quantity and category return rate.
              </li>
              <li>
                <b>Route the decision.</b> Clear scores below 0.35. Send scores from 0.35 to below 0.65 to a
                human. Escalate scores of 0.65 or more. Incomplete inputs go to a person without a score.
              </li>
              <li>
                <b>Explain the result.</b> Rank the factors that increased or reduced the score and write the
                decision to a CSV log for review.
              </li>
            </ol>
          </>
        )}
        {additions.length>0 && (
          <div className="feature-notes">
            <h3>Project updates</h3>
            {additions.map(change=>(
              <div key={change.link+change.bullet}>
                <p>{change.site}</p>
                <a className="text-link" href={change.link} target="_blank" rel="noreferrer">
                  {change.source==='readme'?'Read documentation':'View commit'}
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <div className="eyebrow">03 / Try it</div>
        <h2>{lens ? 'The last pair sells.' : 'Test a risk score.'}</h2>
        {lens ? <StockDemo /> : <RiskDemo />}
      </section>
      <section>
        <div className="eyebrow">04 / What I tested</div>
        {lens ? (
          <p>
            In a simulation with 10,000 fictional products, 1,000 requests produced 640 carts and 360 valid
            no-match results. No completed cart broke a tested constraint. The prototype uses simulated stock
            and takes no payments.
          </p>
        ) : (
          <p>
            I used 1,200 synthetic orders to explore the cost of unnecessary reviews and missed returns. The
            example assigns ₹150 to a false flag and the order value to a missed return. Real savings still
            need validation on independent merchant data.
          </p>
        )}
      </section>
    </div>
  );
}
export function ProjectDetail({ name, data }: { name: string; data: PublicData }) {
  const idx = showcase.findIndex((r) => r.name === name);
  const item = showcase[idx];
  if (!item) return <h1>Project unavailable</h1>;
  const next = showcase[1 - idx];
  const repo = data.repos.find((r) => r.name === name);
  const entries = data.entries.filter((e) => e.repo === name);
  return (
    <>
      <div className="case-layout">
        <div className="story-visual">
          <div className="eyebrow">
            0{idx + 1} / {item.event}
          </div>
          <h1>
            {item.title}
            <span>.</span>
          </h1>
          <div className="case-model">
            <Sculpture kind={item.model} turn />
          </div>
          <div className="case-actions">
            <span className="stack">{item.stack.join(' / ')}</span>
            {repo && (
              <a href={githubUrl + '/' + name} target="_blank" rel="noreferrer" className="text-link">
                View source <ArrowUpRight size={16} />
              </a>
            )}
          </div>
        </div>
        <Story lens={idx === 0} repo={repo} />
      </div>
      {entries.length > 0 && (
        <div className="case-log">
          <div className="eyebrow">From my work log</div>
          <EntryList entries={entries.slice(0, 3)} />
        </div>
      )}
      <a className="next-case" href={'/projects/' + next.name}>
        Next project{' '}
        <b>
          {next.title} <ArrowRight />
        </b>
      </a>
    </>
  );
}
