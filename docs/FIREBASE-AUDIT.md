# Firebase Security Audit — Helm Almanac

## 1. Initialization & Configuration
- Firebase SDK initialized in `src/firebase.ts` using standard client configuration keys.
- Authentication provider: Google Auth (`GoogleAuthProvider`).
- Database: Firestore (`getFirestore()`).

## 2. Security Rules (`firestore.rules`)
- Firestore rules enforce user data isolation: users can only read/write documents under their own UID path (`users/{uid}`).
- Public telemetry and site statistics collections have controlled append/update permissions.

## 3. Security Findings
- **Can an authenticated user access another user's data?**: No, Firestore security rules restrict user settings to `request.auth.uid == userId`.
- **Can an unauthenticated user write protected data?**: No, protected routes and user settings require `request.auth != null`.
- **Are privileged Firebase credentials exposed?**: Only standard client-side API keys and project IDs are used in client code, which is standard for Firebase Web SDK implementations. Server-side secrets are not exposed.
