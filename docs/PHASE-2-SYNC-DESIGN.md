# Phase 2 Synchronization Architecture — Helm Almanac

## 1. Local-First Execution Lifecycle

```
User Action (e.g. Save Position)
           │
           ▼
Write directly to localStorage
           │
           ▼
Instant UI Update (zero latency)
           │
     ┌─────┴─────┐
     ▼           ▼
  Online?     Offline?
     │           │
    YES          NO
     │           │
     ▼           ▼
Push to      Append to `helm_sync_queue`
Firestore    Mark as `pending`
     │           │
     └─────┬─────┘
           ▼
Network Reconnect / Next Sync Cycle
           │
           ▼
Flush queue sequentially
Mark records as `synced`
```

## 2. Offline Queue (`helm_sync_queue`)
Each queued operation represents a discrete mutation:
```typescript
interface SyncQueueItem {
  id: string;
  collection: 'positions' | 'calculations' | 'vessels' | 'preferences';
  action: 'upsert' | 'delete';
  data: any;
  timestamp: string;
}
```
- **Deduplication**: Enqueueing a mutation for an entity ID automatically replaces any older pending mutation for that same ID.
- **Fail-Safe Persistence**: Queue entries persist across browser reloads until successfully acknowledged by Firestore.

## 3. First Login & Local Data Merge Handling
When an unauthenticated user uses Helm for days or weeks (saving waypoints, calculations, and preferences) and subsequently signs in with Google:
1. `onAuthStateChanged` fires with the authenticated user object.
2. The sync engine checks `getSyncQueue()`.
3. If pending local data exists, Helm displays a non-intrusive modal:
   > *"Local Helm Data Found: You have saved navigation data on this device. Would you like to keep and synchronize them with your cloud account?"*
4. Choosing **"Keep & Sync Local Data"** merges the local records into the cloud database without erasing any existing cloud data.
5. On logout, local data is preserved on device rather than destroyed.

## 4. Reconnect & Background Periodic Sync
- Event listeners on `window.addEventListener('online')` trigger immediate queue processing and bidirectional cloud synchronization.
- A background ticker re-evaluates the queue every 60 seconds if authenticated and online.
