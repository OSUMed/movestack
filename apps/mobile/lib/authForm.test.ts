import { describe, expect, it } from 'vitest';
import { signUpOutcome, signUpProblem } from './authForm';

describe('signUpProblem', () => {
  it('accepts a normal email and password', () => {
    expect(signUpProblem(' a@b.co ', 'secret1')).toBeNull();
  });
  it('rejects a malformed email', () => {
    expect(signUpProblem('nope', 'secret1')).toMatch(/valid email/);
    expect(signUpProblem('a@b', 'secret1')).toMatch(/valid email/);
  });
  it('rejects a short password', () => {
    expect(signUpProblem('a@b.co', '12345')).toMatch(/at least 6/);
  });
});

describe('signUpOutcome', () => {
  it('signs in when a session comes back', () => {
    expect(signUpOutcome({ session: {}, user: { identities: [{}] } })).toBe(
      'signed-in',
    );
  });
  it('asks to confirm the email when there is no session', () => {
    expect(signUpOutcome({ session: null, user: { identities: [{}] } })).toBe(
      'confirm-email',
    );
  });
  it('detects an already registered address', () => {
    expect(signUpOutcome({ session: null, user: { identities: [] } })).toBe(
      'already-registered',
    );
  });
});
