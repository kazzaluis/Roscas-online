# Security Specification & Payload-First Verification

## Access Model
Per the confirmed user configuration, the bakery operations panel operates without end-user sign-in (`Acceso directo sin inicio de sesión`) on `/orders/{orderId}` and `/settings/general`. Because there is no `request.auth` gate, strict schema, key allowlists, enum enforcement, numeric ranges, string size bounds, document ID validation, query limit bounds, and server timestamp integrity (`request.time`) are enforced on every operation.

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any path outside `/orders/{orderId}` and `/settings/general` must be denied (`allow read, write: if false;`).
2. **Valid Document IDs**: `orderId` must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters. Settings documents are restricted strictly to `settingId == 'general'`.
3. **Strict Key Allowlists**: Every `Order` and `AppSettings` write must enforce `keys().hasAll(...)` and `keys().hasOnly(...)` so shadow/ghost fields are always rejected.
4. **Enumerated Domains & Bounded Text/Numbers**: `size`, `filling`, `paymentStatus`, `deliveryStatus`, `preparationStatus`, `paymentMethod`, and `liquidationPaymentMethod` must match their exact allowed enums; strings must pass min/max `.size()` bounds; prices/deposits/costs must be bounded numbers `>= 0 && <= 100000`.
5. **Temporal Integrity & Immutability**: `registrationDate` must equal `request.time` on create and remain unchanged on update. `updatedAt` must equal `request.time` on create and update. `liquidationDate` must equal `request.time` when transitioning to `paid`.
6. **Action-Scoped Updates**: Order updates must pass `isValidOrder(incoming())` AND belong to an explicit status update action (`preparationStatus`, `deliveryStatus`, or `paymentStatus` settlement) via `affectedKeys().hasOnly(...)`.
7. **Bounded List Queries & Singleton Settings**: `/orders` list queries require `request.query.limit != null && request.query.limit <= 500`. `/settings` list and delete operations are completely denied (`allow list, delete: if false;`).

## 2. "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Shadow/Ghost Field on Order Create**: `{ ..., isAdmin: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Invalid Order ID**: Document path `/orders/bad$id/with/slash` or >128 chars -> Rejected by `isValidId(orderId)`.
3. **Unbounded Client Name (>120 chars)**: `{ clientName: "A".repeat(121), ... }` -> Rejected by `size() <= 120`.
4. **Invalid Size Enum**: `{ size: "mega", ... }` -> Rejected by `size in ['chica', 'mediana', 'grande']`.
5. **Negative Deposit or Cost**: `{ initialDeposit: -50, totalCost: 370, ... }` -> Rejected by `>= 0`.
6. **Spoofed Registration Timestamp on Create**: `{ registrationDate: Timestamp(2020-01-01), ... }` -> Rejected by `registrationDate == request.time`.
7. **Mutating Immutable `registrationDate` or `totalCost` on Update**: `{ registrationDate: request.time }` -> Rejected by `affectedKeys().hasOnly(...)` and `incoming().registrationDate == existing().registrationDate`.
8. **Type Poisoning on Update (`preparationStatus: true`)**: Updating `preparationStatus` with boolean instead of valid enum string -> Rejected by `isValidOrder(incoming())`.
9. **Unbounded `/orders` List Query**: Querying `collection(db, 'orders')` without `.limit(...)` or `limit(1000)` -> Rejected by `request.query.limit <= 500`.
10. **Arbitrary Settings Document ID**: Writing to `/settings/hacked` -> Rejected by `settingId == 'general'`.
11. **Out-of-Range `productionDaysAhead` in Settings**: `{ productionDaysAhead: 999, ... }` -> Rejected by `<= 30`.
12. **Deleting Settings Document or Writing to Unknown Collection**: `deleteDoc(doc(db, 'settings', 'general'))` or `setDoc(doc(db, 'secrets', 'x'), {})` -> Rejected by catch-all deny and `allow delete: if false`.
