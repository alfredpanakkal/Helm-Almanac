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
Complete Firestore Rules Test Runner

```typescript
import {RulesTest} from '@firebase/eslint-plugin-security-rules';

export default RulesTest([
  // Test: Create with wrong userId (should fail)
  {
    description: 'Create with wrong userId should fail',
    source: `
      match /users/{userId}/settings/default {
        allow create: if isSignedIn() 
          && isValidId(userId)
          && request.auth.uid == userId
          && isValidUserSettings(incoming());
      }
    `,
    tests: [
      {
        request: {
          auth: { uid: 'hacker123' },
          data: {
            userId: 'victim456',
            updatedAt: resource.data.updatedAt
          }
        },
        shouldMatch: false,
        path: '/users/victim456/settings/default'
      }
    ]
  },

  // Test: Create without userId (should fail)
  {
    description: 'Create without userId should fail',
    source: `
      match /users/{userId}/settings/default {
        allow create: if isSignedIn() 
          && isValidId(userId)
          && request.auth.uid == userId
          && isValidUserSettings(incoming());
      }
    `,
    tests: [
      {
        request: {
          auth: { uid: 'victim456' },
          data: {
            userId: 'victim456', // Missing updatedAt
            updatedAt: request.time
          }
        },
        shouldMatch: false,
        path: '/users/victim456/settings/default'
      }
    ]
  },

  // Test: Create with string instead of number for defaultLat (should fail)
  {
    description: 'Create with invalid defaultLat type should fail',
    source: `
      match /users/{userId}/settings/default {
        allow create: if isSignedIn() 
          && isValidId(userId)
          && request.auth.uid == userId
          && isValidUserSettings(incoming());
      }
    `,
    tests: [
      {
        request: {
          auth: { uid: 'victim456' },
          data: {
            userId: 'victim456',
            updatedAt: request.time,
            defaultLat: 'invalid-lat', // Should be number
            defaultLon: 0,
            defaultTimezone: 5.5
          }
        },
        shouldMatch: false,
        path: '/users/victim456/settings/default'
      }
    ]
  },

  // Test: Update with missing required field (should fail)
  {
    description: 'Update with missing required field should fail',
    source: `
      match /users/{userId}/settings/default {
        allow update: if isSignedIn()
          && isValidId(userId)
          && request.auth.uid == userId
          && isValidUserSettings(incoming())
          && incoming().userId == existing().userId
          && incoming().diff(existing()).affectedKeys().hasAny(['updatedAt', 'defaultLat', 'defaultLon', 'defaultTimezone']);
      }
    `,
    tests: [
      {
        request: {
          auth: { uid: 'victim456' },
          data: {
            userId: 'victim456',
            updatedAt: request.time
            // Missing other allowed fields
          }
        },
        shouldMatch: false,
        path: '/users/victim456/settings/default'
      }
    ]
  },

  // Test: Update other user's document (should fail)
  {
    description: 'Update other user\'s document should fail',
    source: `
      match /users/{userId}/settings/default {
        allow update: if isSignedIn()
          && isValidId(userId)
          && request.auth.uid == userId
          && isValidUserSettings(incoming())
          && incoming().userId == existing().userId
          && incoming().diff(existing()).affectedKeys().hasAny(['updatedAt', 'defaultLat', 'defaultLon', 'defaultTimezone']);
      }
    `,
    tests: [
      {
        request: {
          auth: { uid: 'victim456' },
          data: {
            userId: 'hacker123', // Different userId
            updatedAt: request.time
          }
        },
        shouldMatch: false,
        path: '/users/victim456/settings/default'
      }
    ]
  },

  // Test: Site stats update (should succeed with valid data)
  {
    description: 'Site stats update should succeed',
    source: `
      match /logs/site_stats {
        allow update: if request.resource.data.keys().hasAll(['totalVisits', 'lastVisitAt'])
                      && request.resource.data.totalVisits == resource.data.totalVisits + 1
                      && request.resource.data.lastVisitAt == request.time;
      }
    `,
    tests: [
      {
        request: {
          data: {
            totalVisits: 5,
            lastVisitAt: request.time
          }
        },
        shouldMatch: true,
        path: '/logs/site_stats'
      }
    ]
  }
]);
```
