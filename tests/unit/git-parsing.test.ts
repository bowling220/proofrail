import { describe, expect, it } from 'vitest';
import { parseNameStatus, parseNumstat } from '../../src/git/git-client.js';

describe('Git diff parsing', () => {
  it('parses added, modified, deleted, and renamed entries from name-status', () => {
    const raw = [
      'A\tsrc/new-file.ts',
      'M\tsrc/auth/login.ts',
      'D\ttests/old.test.ts',
      'R100\tsrc/old-name.ts\tsrc/new-name.ts',
    ].join('\n');

    const parsed = parseNameStatus(raw);
    expect(parsed).toEqual([
      { path: 'src/new-file.ts', status: 'added' },
      { path: 'src/auth/login.ts', status: 'modified' },
      { path: 'tests/old.test.ts', status: 'deleted' },
      { path: 'src/new-name.ts', previousPath: 'src/old-name.ts', status: 'renamed' },
    ]);
  });

  it('parses additions, deletions, binary markers, and renames from numstat', () => {
    const raw = [
      '12\t4\tsrc/auth/login.ts',
      '-\t-\tassets/logo.png',
      '3\t1\tsrc/{old.ts => new.ts}',
    ].join('\n');

    const stats = parseNumstat(raw);
    expect(stats.get('src/auth/login.ts')).toEqual({ additions: 12, deletions: 4 });
    expect(stats.get('assets/logo.png')).toEqual({ additions: 0, deletions: 0 });
    expect(stats.get('src/new.ts')).toEqual({ additions: 3, deletions: 1 });
  });
});
