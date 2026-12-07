export const EXIT_CODES = {
  SUCCESS: 0,
  VERIFICATION_FAILED: 1,
  CONFIG_ERROR: 2,
  POLICY_VIOLATION: 3,
  SECURITY_FINDING: 4,
  UNTRUSTED_EXECUTION: 5,
  RUNTIME_ERROR: 6,
  INCOMPLETE_VERIFICATION: 7,
  TAMPER_DETECTED: 8,
  CANCELLED: 130,
} as const;

export type ExitCode = (typeof EXIT_CODES)[keyof typeof EXIT_CODES];

export function describeExitCode(code: ExitCode): string {
  switch (code) {
    case EXIT_CODES.SUCCESS:
      return 'Verification passed';
    case EXIT_CODES.VERIFICATION_FAILED:
      return 'One or more verification checks failed or timed out';
    case EXIT_CODES.CONFIG_ERROR:
      return 'Invalid or unreadable ProofVow configuration';
    case EXIT_CODES.POLICY_VIOLATION:
      return 'One or more project policies were violated';
    case EXIT_CODES.SECURITY_FINDING:
      return 'Blocking security findings detected';
    case EXIT_CODES.UNTRUSTED_EXECUTION:
      return 'Execution requires explicit approval in the user-local trust store or --trust';
    case EXIT_CODES.RUNTIME_ERROR:
      return 'Unexpected runtime error';
    case EXIT_CODES.INCOMPLETE_VERIFICATION:
      return 'Verification incomplete (required checks skipped, unavailable, or none executed)';
    case EXIT_CODES.TAMPER_DETECTED:
      return 'Verification integrity or policy/script/test tampering detected';
    case EXIT_CODES.CANCELLED:
      return 'Verification cancelled by user';
  }
}
