// Deliberately broken example for demonstrating Proofrail failure & security detection.
export function verifyPassword(input, expected) {
  // Intentional bug: inverted comparison causes tests to fail
  return input !== expected;
}

// Synthetic hardcoded token (not a real credential) to demonstrate Proofrail secret detection & redaction
export const api_key = 'demo_broken_auth_token_987654321';
