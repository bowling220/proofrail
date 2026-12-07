import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyPassword } from '../src/auth/login.mjs';

test('verifyPassword returns true for matching passwords', () => {
  assert.equal(verifyPassword('correct-horse', 'correct-horse'), true);
});
