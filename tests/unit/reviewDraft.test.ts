import { expect, test } from 'vitest';
import { compileReview, makeNote, maskReview, fingerprint } from '../../client/src/features/review/reviewDraft';

test('redacts credentials in URLs, JSON, auth and cookies and preserves comments', () => {
  const masked = maskReview('https://alice:private@demo.test/a?q=private#private\nCookie: a=private; b=private\nAuthorization: Bearer private\n{"password": "private data", "api_key":"private"}\naccess_token=private\nSửa màu');
  expect(masked).not.toContain('private');
  expect(masked).toContain('Sửa màu');
  expect(maskReview(masked)).toEqual(masked);
});

test('keeps order, excludes unchecked notes and warns without clipping email', () => {
  const a = makeNote('Gmail', 'Mail', 'a'.repeat(32001));
  const b = makeNote('Design', '#demo', 'Sửa màu');
  expect(compileReview([b, a])).toMatchObject({ over: true });
  const { text } = compileReview([b, a]);
  expect(text).toContain('a'.repeat(32001));
  expect(text.indexOf('#demo')).toBeLessThan(text.indexOf('Mail'));
  expect(text).toContain('dữ liệu tham khảo');
  expect(compileReview([b, { ...a, selected: false }]).over).toBe(false);
  expect(fingerprint('a')).not.toEqual(fingerprint('b'));
});

test('masks common PHP, database and HTML password forms', () => {
  for (const value of [
    'DB_PASS=private', "$config['password'] = 'private';",
    "define('DB_PASSWORD', 'private');", '<input value="private" type="password">',
    'const apiKey = "private"', 'Cookie: sid=private',
  ]) expect(maskReview(value)).not.toContain('private');
});
