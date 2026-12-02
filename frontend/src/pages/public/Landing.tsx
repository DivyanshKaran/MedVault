import { ArrowRight, Check, MagnifyingGlass } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api } from '../../lib/api.ts';
import { useNow } from '../../lib/session.tsx';
import { addDays, fmtLongDay, fmtTime } from '../../lib/time.ts';
import type { Facet } from '../../lib/types.ts';
import { AccessTable } from '../../ui/AccessTable.tsx';
import { Board } from '../../ui/Board.tsx';
import { SlotField } from '../../ui/Brand.tsx';
import { ButtonLink } from '../../ui/Button.tsx';
import { Calendar } from '../../ui/Calendar.tsx';
import { DateBox } from '../../ui/DateBox.tsx';
import { Portrait } from '../../ui/Portrait.tsx';
import { VisitStatus } from '../../ui/Status.tsx';
import { iconFor } from './specialties.ts';

export function Landing() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const facets = useQuery({
    queryKey: ['doctors', 'facets'],
    queryFn: () => api.get<{ specialties: Facet[]; cities: Facet[] }>('/doctors/facets'),
    staleTime: 60_000,
  });
  useEffect(() => {
    document.title = 'MedVault: find a doctor, keep your records';
  }, []);
  useEffect(() => {
    if (hash === '#how') document.getElementById('how')?.scrollIntoView();
  }, [hash]);
  const specialties = facets.data?.specialties ?? [];
  return (
    <div className="landing">
      <section className="hero dark">
        <SlotField />
        <div className="hero-in">
          <div className="hero-text">
            <h1>See a doctor this week. Keep your records for life.</h1>
            <p>
              Book a real free time with a doctor whose credentials were checked. Your medical history stays in one place, closed
              to everyone until you open it.
            </p>
            <form
              className="hero-search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const query = [...form].filter((x): x is [string, string] => typeof x[1] === 'string' && x[1].trim() !== '');
                void navigate(`/doctors?${new URLSearchParams(query)}`);
              }}
            >
              <div>
                <label htmlFor="hero-q">Who do you need?</label>
                <input
                  id="hero-q"
                  name="q"
                  type="search"
                  list="hero-kinds"
                  placeholder="Dentist, skin, Dr. Rao"
                  maxLength={100}
                  autoComplete="off"
                />
                <datalist id="hero-kinds">
                  {specialties.map((s) => (
                    <option key={s.name} value={s.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="hero-city">Where?</label>
                <select id="hero-city" name="city" defaultValue="">
                  <option value="">Anywhere</option>
                  {facets.data?.cities.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-primary">
                <MagnifyingGlass size={20} weight="bold" aria-hidden="true" /> Search
              </button>
            </form>
          </div>
          <Board />
        </div>
      </section>

      {specialties.length > 1 && (
        <section className="band">
          <div className="band-head">
            <h2>What is it about?</h2>
            <Link to="/doctors">All doctors</Link>
          </div>
          <ul className="kinds-wall">
            {specialties.slice(0, 8).map((s) => {
              const KindIcon = iconFor(s.name);
              return (
                <li key={s.name}>
                  <Link to={`/doctors?${new URLSearchParams({ specialty: s.name })}`}>
                    <KindIcon size={40} weight="light" aria-hidden="true" />
                    <b>{s.name}</b>
                    <span>
                      {s.doctors} {s.doctors === 1 ? 'doctor' : 'doctors'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Walkthrough />

      <section className="band band-ink dark">
        <div className="band-in">
          <h2 className="display">Who can see what</h2>
          <p className="lead">Not a promise in a policy. These are the rules the server applies to every request.</p>
          <AccessTable />
          <p>
            <Link to="/privacy">How your data is handled, in plain words</Link>
          </p>
        </div>
      </section>

      <section className="band doctors-band">
        <div>
          <h2 className="display">Your week, without the phone calls</h2>
          <p className="lead">
            For doctors: drag over the half hours you want to work. Patients book exactly those, and you confirm with one press.
          </p>
          <ul className="ticks">
            {[
              'Requests sorted by urgency',
              'Records of a patient, once they agree',
              'Prescriptions that reach the patient at once',
              'You set the fee. Patients pay you, not us',
            ].map((t) => (
              <li key={t}>
                <Check size={20} weight="bold" aria-hidden="true" /> {t}
              </li>
            ))}
          </ul>
          <ButtonLink to="/join/doctor" look="primary">
            Join as a doctor
          </ButtonLink>
        </div>
        <MiniWeek />
      </section>

      <section className="closing dark">
        <SlotField />
        <div>
          <h2 className="display">Ready when you are</h2>
          <div className="row">
            <ButtonLink to="/doctors" look="light">
              Find a doctor
            </ButtonLink>
            <ButtonLink to="/join" look="outline">
              Create an account
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}

/** The product explained with its own parts, not with drawings of it. */
function Walkthrough() {
  const { today } = useNow();
  const [step, setStep] = useState(0);
  const [day, setDay] = useState(addDays(today, 3));
  const at = `${day}T10:30`;
  const steps: [string, string, ReactNode][] = [
    [
      'Choose a time that is really free',
      'The number under each day is how many times are left. Try it.',
      <Calendar
        key="c"
        today={today}
        value={day}
        onPick={setDay}
        offer={(d) =>
          Number(d.slice(8)) % 7 === 0 ? 0 : Number(d.slice(8)) % 5 === 1 ? undefined : (Number(d.slice(8)) * 3) % 8 || 4
        }
      />,
    ],
    [
      'The doctor confirms',
      'You get a message, and the visit is yours. Move it or cancel it whenever you need to.',
      <div key="t" className="sample-card">
        <DateBox at={at} />
        <div>
          <b>Visit with your doctor</b>
          <p className="muted">
            {fmtLongDay(at)}, {fmtTime(at)}
          </p>
          <VisitStatus state="confirmed" />
        </div>
      </div>,
    ],
    [
      'You decide about your records',
      'If the doctor needs your history, they ask. Nothing opens before you say yes, and you can close it again.',
      <div key="q" className="sample-card">
        <Portrait name="Your Doctor" size="s" />
        <div>
          <b>May this doctor open your records?</b>
          <p className="muted">For the visit you booked.</p>
          <div className="row" aria-hidden="true">
            <span className="btn">No</span>
            <span className="btn btn-primary">Yes, allow</span>
          </div>
        </div>
      </div>,
    ],
    [
      'It all stays with you',
      'Prescriptions, reports and past visits, sorted and encrypted. Download everything or leave at any time.',
      <div key="r" className="sample-list">
        {[
          ['Blood test', 'Lab report'],
          ['Amoxicillin 500 mg', 'Three times a day, for 7 days'],
          ['Chest X-ray', 'Scan'],
        ].map(([a, b]) => (
          <div key={a}>
            <b>{a}</b>
            <span className="muted">{b}</span>
          </div>
        ))}
      </div>,
    ],
  ];
  const onKeyDown = (e: KeyboardEvent) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = (step + move + steps.length) % steps.length;
    setStep(next);
    document.getElementById(`how-tab-${next}`)?.focus();
  };
  return (
    <section className="band how" id="how">
      <h2 className="display">How a visit goes</h2>
      <div className="how-grid">
        {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- the tabs inside take focus */}
        <div role="tablist" aria-label="Steps of a visit" aria-orientation="vertical" className="how-steps" onKeyDown={onKeyDown}>
          {steps.map(([title, text], i) => (
            <button
              key={title}
              type="button"
              role="tab"
              id={`how-tab-${i}`}
              aria-controls="how-stage"
              aria-selected={i === step}
              tabIndex={i === step ? 0 : -1}
              onClick={() => setStep(i)}
            >
              <i>{i + 1}</i>
              <span>
                <b>{title}</b>
                <span>{text}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="how-stage" role="tabpanel" id="how-stage" aria-labelledby={`how-tab-${step}`}>
          <span className="how-example">Example</span>
          {steps[step]![2]}
        </div>
      </div>
      <Link to="/doctors" className="arrow-link">
        Find a doctor <ArrowRight size={18} weight="bold" aria-hidden="true" />
      </Link>
    </section>
  );
}

const WEEK = ['0110010', '0110110', '0011200', '1100100', '0200110', '0012010', '1001100', '0110210'];
const MiniWeek = () => (
  <div className="mini-week" role="img" aria-label="Example of a doctor’s week: open half hours and booked visits">
    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
      <b key={i}>{d}</b>
    ))}
    {WEEK.flatMap((row, r) => [...row].map((c, i) => <i key={`${r}${i}`} className={['', 'open', 'visit'][Number(c)]} />))}
  </div>
);
