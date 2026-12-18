# MediTrack

Multi-vendor online pharmacy platform built for **CSE 327 (Software Engineering, Section 06)**.

MediTrack connects patients with DGDA-licensed local pharmacies across Dhaka. A single pre-seeded Admin maintains the 55-drug clinical catalog and verifies pharmacy trade licenses before any store can list stock. Approved pharmacies manage batch-level inventory with expiry dates and optional store-wide discounts (1% to 5%). Customers compare live offers across pharmacies, combine items from multiple stores in one cart, and check out in a single atomic SQLite transaction that splits the parent order into per-pharmacy sub-orders for Rider pickup and delivery.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 5, React Router v6 (`react-router-dom`), `lucide-react`, custom CSS (`frontend/`, port `5176`) |
| **Backend** | Node.js, Express 4, TypeScript 5 (`backend/`, port `5001`) |
| **Authentication** | `jsonwebtoken` (7-day Bearer JWTs), `bcryptjs` (10 salt rounds), role & vendor-approval middleware |
| **Database** | Embedded SQLite via `sql.js` persisted to `database/meditrack.sqlite` (13 tables, FIFO `AsyncMutex` transactions) |

---

## Architecture & Repository Layout

The codebase follows a 3-layer separation: a React/Vite client (`frontend/`), an Express/TypeScript application tier containing controllers, middleware, scheduled batch cleanup, and 8 Gang of Four (GoF) design patterns (`backend/src/`), and an embedded SQLite database file (`database/meditrack.sqlite`) that runs locally without external database installation.

```text
MediTrack/
├── backend/
│   ├── .env.example                  # PORT=5001 and JWT_SECRET defaults
│   └── src/
│       ├── app.ts                    # Express setup, /api/health, route mounting
│       ├── server.ts                 # DB init, schema/seed bootstrap, expiry scheduler
│       ├── config/seedData.ts        # 13-table SQLite schema & demo seed records
│       ├── controllers/              # auth, admin, vendor, catalog, order, rider, updates
│       ├── middleware/               # JWT verification, RBAC guard, approved-vendor guard
│       ├── patterns/
│       │   ├── singleton/            # DatabaseManager (sql.js + AsyncMutex)
│       │   ├── factory/              # BaseUser, UserFactory, UserFactoryRegistry
│       │   ├── builder/              # ChainMedicineBuilder, StandardMedicineBuilder
│       │   ├── proxy/                # UserFactoryProxy
│       │   ├── decorator/            # DeliveryFeeCalculator & delivery tier decorators
│       │   ├── facade/               # CatalogFacade
│       │   ├── strategy/             # CatalogSorter & SortStrategy implementations
│       │   └── observer/             # CatalogUpdateSubject, UserFeedBroadcastObserver
│       ├── routes/                   # Express routers per domain module
│       └── services/expiryCleanup.ts # Hourly & startup expired-batch deactivation
├── database/
│   └── meditrack.sqlite              # Persisted SQLite database (55 medicines, 7 demo users)
└── frontend/
    ├── vite.config.js                # Dev server on :5176 proxying /api -> localhost:5001
    └── src/
        ├── components/               # Navbar, Footer, ProtectedRoute, PharmacyArt
        ├── context/                  # AuthContext (JWT session) & CartContext (per-user cart)
        ├── pages/                    # Search, MedicineDetail, Cart, Orders, Profile, Updates,
        │                             # Login, Register, VendorInventory, Rider & Admin portals
        └── services/api.js           # Fetch wrapper with automatic Bearer token injection
```

---

## GoF Design Patterns (8 Implemented)

| # | Pattern | Category | Implementation Details | Source Files |
|---|---|---|---|---|
| 1 | **Singleton** | Creational | `DatabaseManager` holds one in-memory `sql.js` instance backed by `meditrack.sqlite` and serializes atomic writes through `AsyncMutex`. `UserFactoryRegistry` maintains one shared role-to-factory map. | `backend/src/patterns/singleton/DatabaseManager.ts`<br>`backend/src/patterns/factory/UserFactoryRegistry.ts` |
| 2 | **Factory Method** | Creational | Abstract creator `UserFactory` (`CustomerUserFactory`, `VendorUserFactory`, `RiderUserFactory`) produces `BaseUser` instances (`CustomerUser`, `VendorUser`, `RiderUser`) that persist into `CUSTOMERS`, `VENDORS`, or `RIDERS` and return role-scoped JWT claims. | `backend/src/patterns/factory/BaseUser.ts`<br>`backend/src/patterns/factory/UserFactory.ts`<br>`backend/src/patterns/factory/UserFactoryRegistry.ts` |
| 3 | **Builder** | Creational | `ChainMedicineBuilder` and `StandardMedicineBuilder` construct and validate 18-field master medicine monographs through chained steps (`setCore`, `setClassification`, `setClinicalInfo`, `setPackaging`, `build`). | `backend/src/patterns/builder/MedicineBuilder.ts`<br>`backend/src/controllers/adminController.ts` |
| 4 | **Protection Proxy** | Structural | `UserFactoryProxy` wraps `UserFactory` to block public `ADMIN` self-registration (`403`), restrict email domains (`@gmail.com`, `@outlook.com`, `@meditrack.bd`), enforce alphabet-only names and `+880` phone numbers (10 non-identical digits), and verify acceptance of the 3% Vendor commission contract before delegating account creation. | `backend/src/patterns/proxy/UserFactoryProxy.ts`<br>`backend/src/controllers/authController.ts` |
| 5 | **Decorator** | Structural | `DeliveryFeeCalculator` wraps `NormalDelivery` (`Tk 40`) with `SaverDeliveryDecorator` (`-Tk 10` -> `Tk 30`) or `PriorityDeliveryDecorator` (`+Tk 20` -> `Tk 60`) at checkout and assigns the fee to the delivering Rider. | `backend/src/patterns/decorator/SurchargeCalculator.ts`<br>`backend/src/controllers/orderController.ts` |
| 6 | **Facade** | Structural | `CatalogFacade` combines `DatabaseManager` queries, vendor discount pricing SQL, DTO mapping, and `CatalogSorter` behind `browseMedicines()` and `getMedicineFullView()`. | `backend/src/patterns/facade/CatalogFacade.ts`<br>`backend/src/controllers/catalogController.ts` |
| 7 | **Strategy** | Behavioral | `CatalogSorter` switches `SortStrategy` objects at runtime (`LowestPriceStrategy`, `HighestPriceStrategy`, `NearestExpiryStrategy`, or `NO_SORT_STRATEGY` default order). | `backend/src/patterns/strategy/CatalogSorter.ts`<br>`backend/src/patterns/facade/CatalogFacade.ts` |
| 8 | **Observer** | Behavioral | `CatalogUpdateSubject` triggers `UserFeedBroadcastObserver` whenever Admin adds a master medicine, inserting unread notifications into `USER_UPDATES` for subscribed `CUSTOMER` and `VENDOR` users. | `backend/src/patterns/observer/Observer.ts`<br>`backend/src/controllers/adminController.ts` |

---

## Core Workflows by Role

- **Customer:** Search generic names, brand names, or therapeutic categories; sort active offers by Lowest Price, Highest Price, or Nearest Expiry (FEFO); inspect 18-field clinical monographs; check out multi-pharmacy carts (`Tk 15` platform fee + `Tk 30 / 40 / 60` delivery tier); track split sub-orders and batch numbers; manage profile, password, and new-medicine feed subscriptions.
- **Vendor (Pharmacy):** Register with a DGDA trade license and 3% Admin commission agreement (`is_approved = 0` until verified); stock physical batches with future expiry dates; request `0%` or `1%` to `5%` store-wide discounts off Admin MRP; advance store sub-orders through `READY_FOR_PICKUP`.
- **Rider:** View unassigned multi-pharmacy orders, claim jobs exclusively inside a serialized SQLite transaction (`rider_id IS NULL`), collect sub-orders per pharmacy stop, mark orders `DELIVERED`, and track delivery fee earnings.
- **Admin (Single Pre-Seeded Regulator):** Verify pending pharmacy trade licenses, approve or reject vendor discount requests, create/edit/delete 18-field Master Medicines, and audit platform sales, `Tk 15` order fees, and 3% vendor commissions. Expired vendor batches are automatically deactivated on server startup and every hour by `expiryCleanup.ts`.

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**

### 1. Clone the Repository
```bash
git clone https://github.com/BlackScyth10101/MediTrack.git
cd MediTrack
```

### 2. Start the Backend API (`http://localhost:5001`)
Copy `.env.example` to `.env` so the API runs on port `5001` (matching Vite's `/api` proxy):

```powershell
cd backend
Copy-Item .env.example .env   # macOS / Linux: cp .env.example .env
npm install
npm run dev
```

### 3. Start the React Frontend (`http://localhost:5176`)
Open a second terminal from the project root:

```powershell
cd frontend
npm install
npm run dev
```

### Type Check & Health Check
- Strict backend TypeScript check:
  ```powershell
  cd backend
  npx tsc --noEmit --noUnusedLocals --noUnusedParameters
  ```
- Runtime health and Singleton instance verification: `GET http://localhost:5001/api/health`

---

## Seeded Demo Accounts

Sign in at `/login` using either **Username** or **Email**:

| Role | Username | Email | Password | Status / Notes |
|---|---|---|---|---|
| **Admin** | `dgda_admin` | `admin@meditrack.bd` | `Admin@123` | Single pre-seeded platform regulator |
| **Vendor** | `dhanmondi_care` | `vendor1@meditrack.bd` | `Vendor@123` | Approved pharmacy (0% discount) |
| **Vendor** | `gulshan_mediplus` | `vendor2@meditrack.bd` | `Vendor@123` | Approved pharmacy (1% discount) |
| **Vendor** | `uttara_health` | `vendor3@meditrack.bd` | `Vendor@123` | Approved pharmacy (5% discount) |
| **Vendor** | `banani_wellness` | `pending@meditrack.bd` | `Vendor@123` | Pending Admin license verification |
| **Customer** | `hasin_customer` | `customer@meditrack.bd` | `Customer@123` | Customer account with order history |
| **Rider** | `karim_rider` | `rider@meditrack.bd` | `Rider@123` | Motorcycle courier account |

---

## API Overview

| Base Path | Access | Summary |
|---|---|---|
| `/api/health` | Public | Server status, SQLite mode, active patterns, and Singleton instance counts |
| `/api/auth` | Public / Auth | `POST /register` (via `UserFactoryProxy`), `POST /login`, `GET /me`, `PATCH /profile`, `PATCH /address` |
| `/api/medicines` | Public | `GET /search?q=&sort=` and `GET /:medicineId` (via `CatalogFacade` + `CatalogSorter`) |
| `/api/orders` | Customer | `POST /checkout` (atomic sub-order split + `DeliveryFeeCalculator`) and `GET /my` |
| `/api/vendor` | Approved Vendor | Batch inventory CRUD, store sub-order progression, and `POST /discount-request` |
| `/api/rider` | Rider | `GET /dashboard`, `PATCH /orders/:id/claim`, `PATCH /suborders/:id/collect`, `PATCH /orders/:id/deliver` |
| `/api/updates` | Customer / Vendor | `GET /my`, `PATCH /:id/read`, `PATCH /subscription` (Observer announcement feed) |
| `/api/admin` | Admin | Dashboard revenue metrics, vendor & discount approvals, Master Medicine CRUD, order audit list |

---

## Team (CSE 327, Section 06)

| Student Name | Student ID |
|---|---|
| Hasin Anzum Inan | `2323133042` |
| Anas Ibne Majbha | `2322846642` |
| Md. Shahinul Islam | `2323756042` |
| Samiha Bokhtier | `2231530642` |
