

Course: CSE 327 (Section 06)  

Stack: React 18 + Vite (`react-router-dom`, `lucide-react`) • Node.js / Express / TypeScript • SQLite (`sql.js`) • JWT (`jsonwebtoken`) & `bcryptjs`

---

## Design Patterns (8 Implemented)

| # | Pattern | Category | Layer | Implementation & Files |
|---|---|---|---|---|
| 1 | **Singleton** | Creational | Data & Application | `DatabaseManager` (mutex-guarded lazy initialization, serialized SQLite transactions, instance counter) & `UserFactoryRegistry` — `backend/src/patterns/singleton/DatabaseManager.ts`, `backend/src/patterns/factory/UserFactoryRegistry.ts` |
| 2 | **Factory Method** | Creational | Application | Abstract Product `BaseUser` (`CustomerUser`, `VendorUser`, `RiderUser`), Abstract Creator `UserFactory` (`CustomerUserFactory`, `VendorUserFactory`, `RiderUserFactory`), and Singleton `UserFactoryRegistry` — `backend/src/patterns/factory/BaseUser.ts`, `backend/src/patterns/factory/UserFactory.ts`, `backend/src/patterns/factory/UserFactoryRegistry.ts` |
| 3 | **Builder** | Creational | Application | `ChainMedicineBuilder` and `StandardMedicineBuilder` (method chaining, no Director) constructing & validating 18-field Master Medicine records — `backend/src/patterns/builder/MedicineBuilder.ts`, `backend/src/controllers/adminController.ts` |
| 4 | **Protection Proxy** | Structural | Application | `UserFactoryProxy` wrapping `UserFactory` to block `ADMIN` signup (`403`) and enforce email domain, alphabet-only name, `+880` phone, and Vendor 3% contract/discount rules — `backend/src/patterns/proxy/UserFactoryProxy.ts`, `backend/src/controllers/authController.ts` |
| 5 | **Decorator** | Structural | Application | `NormalDelivery` (`Tk 40` base) wrapped by `SaverDeliveryDecorator` (`-Tk 10` → `Tk 30`) or `PriorityDeliveryDecorator` (`+Tk 20` → `Tk 60`), routed to the Rider — `backend/src/patterns/decorator/SurchargeCalculator.ts`, `backend/src/controllers/orderController.ts` |
| 6 | **Facade** | Structural | Application | `CatalogFacade` coordinating `DatabaseManager`, discount pricing, and `CatalogSorter` for catalog search & medicine details — `backend/src/patterns/facade/CatalogFacade.ts`, `backend/src/controllers/catalogController.ts` |
| 7 | **Strategy** | Behavioral | Application | Strategy Interface `SortStrategy`, Concrete Strategies (`LowestPriceStrategy`, `HighestPriceStrategy`, `NearestExpiryStrategy`), and Context `CatalogSorter` (with `NO_SORT_STRATEGY` fallback when unclicked) — `backend/src/patterns/strategy/CatalogSorter.ts`, `backend/src/patterns/facade/CatalogFacade.ts` |
| 8 | **Observer** | Behavioral | Application | `CatalogUpdateSubject` notifying `UserFeedBroadcastObserver` when Admin creates a new medicine, broadcasting to subscribed `CUSTOMER` and `VENDOR` accounts — `backend/src/patterns/observer/Observer.ts`, `backend/src/controllers/adminController.ts` |

---

## Quick Start (Zero-Config SQLite Mode)

Run these in **two separate PowerShell terminals** (only run `npm install` inside each folder first if `node_modules` is missing or on a new PC):

### Terminal 1 — Backend API (`http://localhost:5001`)
```powershell
cd "E:\MediTrack Progress\MediTrack Progress\backend"
npm run dev
```

### Terminal 2 — React Frontend (`http://localhost:5176/`)
```powershell
cd "E:\MediTrack Progress\MediTrack Progress\frontend"
npm run dev
```

---

## Seeded Accounts (Sign in with Username or Email)
- **Admin:** `dgda_admin` (`admin@meditrack.bd`) / `Admin@123`
- **Vendor (Approved):** `dhanmondi_care` (`vendor1@meditrack.bd`) / `Vendor@123`
- **Vendor (Approved):** `gulshan_mediplus` (`vendor2@meditrack.bd`) / `Vendor@123`
- **Vendor (Approved):** `uttara_health` (`vendor3@meditrack.bd`) / `Vendor@123`
- **Vendor (Pending Verification):** `banani_wellness` (`pending@meditrack.bd`) / `Vendor@123`
- **Customer:** `hasin_customer` (`customer@meditrack.bd`) / `Customer@123`
- **Rider:** `karim_rider` (`rider@meditrack.bd`) / `Rider@123`

---
