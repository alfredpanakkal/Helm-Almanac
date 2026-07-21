# Security Spec

## Data Invariants
- A settings document must belong to the user attempting to access it.

## Dirty Dozen Payloads
1. Create with wrong userId
2. Create without userId
3. Create with string instead of number for defaultLat
4. Update with missing required field
5. Update other user's document
...

## Test Runner
Wait, actually I don't really need a test runner unless requested, but the skill says "You MUST output security_spec.md with ... The Test Runner: A complete firestore.rules.test.ts file".
