# Security Specification: SIAKSI Cross-Device & Server-Client Sync

## 1. Data Invariants
1. **No Account or Server Enumeration**: `list` operations on `/accounts`, `/accountSecrets`, and `/servers` are strictly denied (`allow list: if false`).
2. **Non-Readable Write Secrets**: `/accountSecrets/{accountKey}` is strictly non-readable (`allow get, list, delete: if false`) via client SDKs.
3. **Zero Plaintext Passwords**: `accounts/{accountKey}` stores only a salted SHA-256 `passwordHash`, and `statePayload.currentUser` must never include a non-empty `password`.
4. **Atomic Creation**: Creating `/accounts/{accountKey}` requires simultaneously creating `/accountSecrets/{accountKey}` in the same batch (`existsAfter`), and vice versa.
5. **Authorized Updates Only**: Updating `/accounts/{accountKey}` requires an atomic batch update to `/accountSecrets/{accountKey}` (`getAfter(...).data.updatedAt == request.time`) where `previousAuthVerifier == existing().authVerifier`.
6. **Master Gate for Server-Client Feeds**: Every `/servers/{serverKey}/clients/{clientKey}` document must reference an existing parent `/servers/{serverKey}` and an existing `/accounts/{clientKey}`.
7. **Scoped Server Client List Queries**: Listing `/servers/{serverKey}/clients` is strictly bound to `existing().serverKey == serverKey`, preventing cross-server data scraping.
8. **PII Isolation & Strict Payload Bounds**: Client feeds omit personal `email`, `phone`, and `password` fields, and enforce strict `keys().hasAll`, `keys().hasOnly`, type, string length, and array size bounds on every write.
9. **Immutability & Temporal Integrity**: `accountKey`, `userId`, `normalizedName`, `serverKey`, `ownerAccountKey`, `clientKey`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Account Enumeration**: `getDocs(collection(db, 'accounts'))` -> denied (`allow list: if false`).
2. **Server Enumeration**: `getDocs(collection(db, 'servers'))` -> denied (`allow list: if false`).
3. **Secret Exfiltration**: `getDoc(doc(db, 'accountSecrets', validKey))` -> denied (`allow get: if false`).
4. **Invalid ID Poisoning**: `getDoc(doc(db, 'servers', 'not-a-64-char-hex'))` -> denied (`isValidId` fails).
5. **Orphan Server Create (Missing Owner Account)**: `setDoc(doc(db, 'servers', key), { ownerAccountKey: 'deadbeef...' })` -> denied (`exists(/accounts/...)` fails).
6. **Orphan Client Feed (Missing Parent Server)**: Writing to `/servers/{missingServer}/clients/{clientKey}` -> denied (`exists(/servers/...)` fails).
7. **Cross-Server Client Spoofing**: Writing `serverKey: otherServerKey` inside `/servers/{serverKey}/clients/{clientKey}` -> denied (`incoming().serverKey == serverKey` fails).
8. **Ghost Field Injection**: `setDoc` including `isAdmin: true` on `servers` or `clients` -> denied (`hasOnly` fails).
9. **Plaintext Password Leak**: `statePayload.currentUser.password = 'secret123'` -> denied (`password == ''` check fails).
10. **Unauthorized Account Overwrite**: `updateDoc(doc(db, 'accounts', key), { statePayload })` without matching `previousAuthVerifier` batch write on `accountSecrets` -> denied (`getAfter` fails).
11. **Immutable Field Tampering**: Trying to mutate `ownerAccountKey`, `serverCode`, `clientKey`, or `createdAt` on update -> denied.
12. **Client-Forged Timestamp**: Setting `createdAt` or `updatedAt` to a past/future Date instead of `serverTimestamp()` (`request.time`) -> denied.
