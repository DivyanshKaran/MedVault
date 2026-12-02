import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, fieldError } from '../../lib/api.ts';
import { useAuthActions, useNow } from '../../lib/session.tsx';
import type { User } from '../../lib/types.ts';
import { ErrorNote } from '../../ui/Async.tsx';
import { TextField, formValues } from '../../ui/Field.tsx';

type Mode = 'join' | 'login';

/** Creating a patient account or signing in. Used by the two pages for it and inside the booking flow. */
export function useAccountForm({ onEntered, start = 'join' }: { onEntered: (user: User) => void; start?: Mode }) {
  const { enter } = useAuthActions();
  const [mode, setMode] = useState<Mode>(start);
  const [needsCode, setNeedsCode] = useState(false);
  const send = useMutation({
    mutationFn: async (form: Record<string, string>) => {
      if (mode === 'join') await api.post('/auth/register/patient', form);
      const { email, password, code } = form;
      return api.post<User | { twoFactorRequired: true }>('/auth/login', { email, password, code });
    },
    onSuccess: (result) => {
      if ('twoFactorRequired' in result) return setNeedsCode(true);
      enter(result);
      onEntered(result);
    },
  });
  return {
    mode,
    needsCode,
    busy: send.isPending,
    error: send.error,
    intro: mode === 'join' ? 'The doctor needs to know who they will meet. That is all we ask for.' : undefined,
    submit: (form: HTMLFormElement) => send.mutate(formValues(form)),
    change: (next: Mode) => {
      send.reset();
      setNeedsCode(false);
      setMode(next);
    },
  };
}

export const NewPasswordField = ({ name, error }: { name: string; error?: string | null }) => (
  <TextField
    label={name === 'password' ? 'Password' : 'New password'}
    name={name}
    type="password"
    autoComplete="new-password"
    required
    minLength={12}
    maxLength={72}
    error={error}
    hint="At least 12 characters. Three or four unrelated words are easy to remember and hard to guess."
  />
);

export function AccountFields({
  account,
  switchable = true,
}: {
  account: ReturnType<typeof useAccountForm>;
  switchable?: boolean;
}) {
  const { today } = useNow();
  const { mode, needsCode } = account;
  const bad = fieldError(account.error);
  const error = (field: string) => (bad?.field === field ? bad.message : null);
  return (
    <>
      {switchable && (
        <div className="toggle" role="group" aria-label="Account">
          <button type="button" aria-pressed={mode === 'join'} onClick={() => account.change('join')}>
            I am new here
          </button>
          <button type="button" aria-pressed={mode === 'login'} onClick={() => account.change('login')}>
            I have an account
          </button>
        </div>
      )}
      {mode === 'join' && (
        <>
          <div className="pair">
            <TextField
              label="First name"
              name="firstName"
              autoComplete="given-name"
              required
              maxLength={100}
              error={error('firstName')}
            />
            <TextField
              label="Last name"
              name="lastName"
              autoComplete="family-name"
              required
              maxLength={100}
              error={error('lastName')}
            />
            <TextField
              label="Date of birth"
              name="dateOfBirth"
              type="date"
              autoComplete="bday"
              required
              max={today}
              error={error('dateOfBirth')}
            />
            <TextField label="Phone" name="phone" type="tel" autoComplete="tel" required error={error('phone')} />
          </div>
          <TextField label="Email" name="email" type="email" autoComplete="username" required error={error('email')} />
          <NewPasswordField name="password" error={error('password')} />
        </>
      )}
      {mode === 'login' && (
        <>
          <TextField label="Email" name="email" type="email" autoComplete="username" required readOnly={needsCode} />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            readOnly={needsCode}
          />
          {needsCode ? (
            <TextField
              label="Code from your authenticator app"
              name="code"
              autoComplete="one-time-code"
              required
              // The step appeared because of what the person just did, so that is where they continue.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              hint="No phone at hand? Use one of your recovery codes."
            />
          ) : (
            <p>
              <Link to="/forgot-password">Forgot your password?</Link>
            </p>
          )}
        </>
      )}
      {!bad && <ErrorNote error={account.error} />}
    </>
  );
}
