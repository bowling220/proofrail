## Summary
Briefly describe what this pull request changes and why.

## Related Issue
Closes #(issue number)

## Verification Evidence
Run the following locally and confirm exit code `0`:

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] (If website changed) `cd website && npm run typecheck && npm test && npm run build`

## Safety & Design Checklist
- [ ] No real credentials, tokens, or private files included
- [ ] No unsafe shell interpolation (`shell: true` with concatenated strings)
- [ ] Skipped or unavailable checks are never reported as passed
- [ ] Works offline without paid APIs or mandatory telemetry
- [ ] Preserves `NO_COLOR`, non-TTY, and `--plain` accessibility
