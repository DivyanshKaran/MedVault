import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Page, Section } from '../../layout/Page.tsx';
import { api } from '../../lib/api.ts';
import { useMe } from '../../lib/session.tsx';
import { fmtDate } from '../../lib/time.ts';
import type { Issue } from '../../lib/types.ts';
import { Async, ErrorNote } from '../../ui/Async.tsx';
import { Button } from '../../ui/Button.tsx';
import { TextArea, TextField, formValues } from '../../ui/Field.tsx';

const QUESTIONS: [string, string][] = [
  [
    'How do I book a visit?',
    'Search for a doctor, choose a free time and send the request. It is fixed once the doctor confirms. You see the answer in your inbox.',
  ],
  ['What does it cost?', 'MedVault takes no payment. The fee shown is the doctor’s own and is paid at the clinic.'],
  ['Can I change or cancel?', 'Yes. Open the visit and choose another time or cancel. After a change the doctor confirms again.'],
  [
    'Who can see my records?',
    'You. A doctor can ask during a visit you booked with them, and sees your records only after you agree. Open Records, then Who has access, to take it back at any time. Administrators cannot open medical records.',
  ],
  [
    'What does “Credentials checked” mean?',
    'An administrator of this service looked at the licence and degree the doctor uploaded. It is not a recommendation.',
  ],
  [
    'I need help now. What do I do?',
    'If a life may be in danger, call 112. If it cannot wait for a normal appointment but is not an emergency, sign in and ask for an urgent visit.',
  ],
  ['Why was I signed out?', 'After 30 minutes without activity, so that nobody else can read your data on a shared computer.'],
];

const STATE = { pending: 'Received', 'in-progress': 'Being looked at', resolved: 'Answered' } as const;

export function Help() {
  const { data: user } = useMe();
  const [find, setFind] = useState('');
  const hits = QUESTIONS.filter((pair) => pair.join(' ').toLowerCase().includes(find.trim().toLowerCase()));
  const mine = useQuery({ queryKey: ['issues'], queryFn: () => api.get<Issue[]>('/issues/mine'), enabled: Boolean(user) });
  const send = useMutation({
    mutationFn: (form: Record<string, string>) => api.post('/issues', form),
    onSuccess: () => user && mine.refetch(),
  });
  return (
    <Page title="Help" narrow>
      <TextField label="Search the answers" type="search" value={find} onChange={(e) => setFind(e.target.value)} />
      <div className="answers">
        {hits.map(([q, a]) => (
          <details key={q} open={find.trim() !== '' || undefined}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        {!hits.length && <p className="muted">No answer mentions that. Write to us below.</p>}
      </div>
      <Section title="Write to support">
        {send.isSuccess ? (
          <p role="status">
            Sent. {user ? 'The answer will appear on this page.' : 'We will answer by email.'}{' '}
            <button type="button" className="link-btn" onClick={() => send.reset()}>
              Write another
            </button>
          </p>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              send.mutate(formValues(e.currentTarget));
            }}
          >
            {!user && (
              <div className="pair">
                <TextField label="Your name" name="name" required maxLength={200} autoComplete="name" />
                <TextField label="Email" name="email" type="email" required autoComplete="email" />
              </div>
            )}
            <TextField label="Subject" name="subject" required maxLength={255} />
            <TextArea
              label="What happened?"
              name="message"
              required
              maxLength={5000}
              hint="Please leave out medical details. To report a doctor or a patient, say who and when."
            />
            <ErrorNote error={send.error} />
            <Button type="submit" look="primary" busy={send.isPending}>
              Send
            </Button>
          </form>
        )}
      </Section>
      {user && (
        <Section title="Your messages">
          <Async query={mine} rows={1}>
            {(list) =>
              list.length ? (
                <ul className="list">
                  {list.map((i) => (
                    <li key={i.issueId} className="line">
                      <div className="line-main">
                        <h3>{i.subject}</h3>
                        <p className="muted small">
                          {fmtDate(i.createdAt)}. {STATE[i.status]}
                        </p>
                        {i.adminMessage && <p className="message">{i.adminMessage}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Nothing sent yet.</p>
              )
            }
          </Async>
        </Section>
      )}
    </Page>
  );
}

export const Privacy = () => (
  <Page title="Your data, in plain words" narrow>
    <div className="prose">
      <p>
        This page describes what the software does. Whoever runs this installation should add who they are and which law applies.
      </p>
      <h2>What is kept</h2>
      <ul>
        <li>Your name, date of birth, email and phone, so a doctor knows who is coming.</li>
        <li>Your visits, and what you wrote about them.</li>
        <li>Records, conditions and prescriptions, if you or your doctor add them.</li>
        <li>A log of sign-ins and of every time a doctor opened your data, with the internet address used.</li>
      </ul>
      <h2>Who can see it</h2>
      <ul>
        <li>
          <strong>You</strong> see all of it, and can download it from <Link to="/account">your account</Link>.
        </li>
        <li>
          <strong>A doctor you booked</strong> sees your name, the time and the reason. Your records only after you agree, until
          you take it back.
        </li>
        <li>
          <strong>Administrators</strong> see accounts and the times of visits. The software does not let them open records,
          prescriptions or the reason for a visit.
        </li>
        <li>
          <strong>Everyone</strong> can read reviews. They are shown without your name; the reviewed doctor does see it.
        </li>
      </ul>
      <h2>What is not done</h2>
      <ul>
        <li>No advertising, no analytics, no tracking. Pages load nothing from other companies.</li>
        <li>No payments, so no card numbers.</li>
        <li>No location. If you ask for an urgent visit you may type where you are.</li>
      </ul>
      <h2>How it is protected</h2>
      <p>
        Uploaded documents and identity numbers are encrypted where they are stored. The location your phone hides inside photos
        is removed before they are sent. You can add a second step to signing in. No system is perfectly safe; if something looks
        wrong, <Link to="/help">tell us</Link>.
      </p>
      <h2>Leaving</h2>
      <p>
        You can close your account yourself. Coming visits are cancelled and doctors lose access at once. Past visits and
        prescriptions are kept, because doctors have to keep them; ask support if you want the rest erased.
      </p>
    </div>
  </Page>
);
