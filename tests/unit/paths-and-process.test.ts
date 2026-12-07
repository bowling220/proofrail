import { describe, expect, it } from 'vitest';
import { isPathInside, toPosixPath } from '../../src/utils/paths.js';
import { tokenizeCommand } from '../../src/utils/process.js';

describe('Cross-platform path handling and command tokenization', () => {
  it('normalizes Windows backslashes and leading ./ to POSIX paths', () => {
    expect(toPosixPath('src\\auth\\login.ts')).toBe('src/auth/login.ts');
    expect(toPosixPath('./tests\\unit\\a.test.ts')).toBe('tests/unit/a.test.ts');
  });

  it('detects path containment and blocks traversal outside root', () => {
    expect(isPathInside('/repo', '/repo/src/index.ts')).toBe(true);
    expect(isPathInside('/repo', '/repo')).toBe(true);
    expect(isPathInside('/repo', '/repo/../other/secret.txt')).toBe(false);
  });

  it('tokenizes quoted arguments safely without invoking a shell', () => {
    expect(tokenizeCommand('node -e "console.log(\'hello world\')"')).toEqual([
      'node',
      '-e',
      "console.log('hello world')",
    ]);
    expect(() => tokenizeCommand('node -e "unterminated')).toThrow(/Unterminated quote/);
  });
});
