import { parseBaseUrl } from '../settingsStore';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async () => null,
    setItem: async () => undefined,
    removeItem: async () => undefined,
  },
}));

describe('parseBaseUrl', () => {
  it('accepts an http address and drops trailing slashes', () => {
    expect(parseBaseUrl(' http://192.168.0.5:4000/ ')).toEqual({
      ok: true,
      url: 'http://192.168.0.5:4000',
    });
  });

  it('accepts https', () => {
    expect(parseBaseUrl('https://api.example.com')).toMatchObject({ ok: true });
  });

  it.each([
    ['10.0.2.2:4000', 'Start with http:// or https://'],
    ['ftp://host', 'Start with http:// or https://'],
    ['http://', "That isn't a valid address"],
  ])('rejects %s', (input, reason) => {
    expect(parseBaseUrl(input)).toEqual({ ok: false, reason });
  });
});
