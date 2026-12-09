import { shouldRelock, unlockMessage } from '../lockPolicy';

describe('shouldRelock', () => {
  it('never relocks when the app was not in the background', () => {
    expect(shouldRelock(null, 1_000_000, 0)).toBe(false);
  });

  it('relocks every time with "Immediately"', () => {
    expect(shouldRelock(1000, 1001, 0)).toBe(true);
  });

  it('lets a quick app switch through, and relocks once the timeout passes', () => {
    expect(shouldRelock(0, 29_999, 30)).toBe(false);
    expect(shouldRelock(0, 30_000, 30)).toBe(true);
  });
});

describe('unlockMessage', () => {
  it('says nothing when the person closed the prompt', () => {
    expect(unlockMessage('user_cancel')).toEqual({ text: null, needsSetup: false });
  });

  it('asks for a screen lock when the device has none', () => {
    expect(unlockMessage('passcode_not_set').needsSetup).toBe(true);
    expect(unlockMessage('not_enrolled').needsSetup).toBe(true);
  });

  it('names a fingerprint that was not recognised, and a lockout', () => {
    expect(unlockMessage('authentication_failed').text).toBe('Not recognised. Try again.');
    expect(unlockMessage('lockout').text).toMatch(/PIN/);
  });
});
