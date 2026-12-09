import { afterPrompt, shouldAskAtLaunch, toStatus } from '../permissionRules';

describe('notification permission rules', () => {
  it('reads the system answer', () => {
    expect(toStatus({ granted: true, canAskAgain: false })).toBe('allowed');
    expect(toStatus({ granted: false, canAskAgain: true })).toBe('ask');
    expect(toStatus({ granted: false, canAskAgain: false })).toBe('blocked');
  });

  it('tries at every cold start until allowed, even when the cached answer is blocked', () => {
    expect(shouldAskAtLaunch('ask')).toBe(true);
    expect(shouldAskAtLaunch('blocked')).toBe(true);
    expect(shouldAskAtLaunch('allowed')).toBe(false);
    expect(shouldAskAtLaunch('unknown')).toBe(false);
  });

  it('explains why after a first refusal, but never twice in a row', () => {
    expect(afterPrompt('ask', 'ask', false)).toBe('why');
    expect(afterPrompt('ask', 'ask', true)).toBe('none');
  });

  it('sends to settings when Android showed nothing', () => {
    expect(afterPrompt('blocked', 'blocked', false)).toBe('settings');
    expect(afterPrompt('blocked', 'blocked', true)).toBe('settings');
  });

  it('explains a launch refusal that Android made permanent, e.g. after a switch-off in settings', () => {
    expect(afterPrompt('ask', 'blocked', false)).toBe('settings');
  });

  it('closes after a second refusal in a row, from our dialog or the list', () => {
    expect(afterPrompt('ask', 'blocked', true)).toBe('none');
  });

  it('closes everything once allowed', () => {
    expect(afterPrompt('ask', 'allowed', false)).toBe('none');
    expect(afterPrompt('blocked', 'allowed', true)).toBe('none');
  });
});
