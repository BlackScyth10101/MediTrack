## Team (CSE 327, Section 06)

| Student Name | Student ID |
|---|---|
| Hasin Anzum Inan | `2323133042` |
| Anas Ibne Majbha | `2322846642` |
| Md. Shahinul Islam | `2323756042` |
| Samiha Bokhtier | `2231530642` |

---

# MediTrack

**MediTrack** is a multi-vendor online pharmacy platform designed to make buying and managing medicines simple, transparent, and trustworthy. Instead of calling or visiting multiple neighborhood pharmacies to ask about availability, prices, or expiration dates, customers can search once, compare verified local pharmacies side by side, and have their medicines delivered straight to their door.

For neighborhood pharmacies, MediTrack offers an organized way to list real-time batch stock, clearly display expiry dates and approved discounts, and manage incoming customer orders. Dedicated delivery riders handle picking up orders across one or more pharmacies and completing doorstep delivery, while platform administrators verify pharmacy trade licenses and maintain accurate, standardized medicine information across the entire marketplace.

---

## Core Features by Role

- **Customers:** Search for medicines by generic name, brand name, or category; compare offers across licensed pharmacies by lowest price, highest price, or nearest expiry date; read complete dosage and safety information; choose a delivery speed (`Saver`, `Normal`, or `Priority`) at checkout; track order progress; and receive updates when new medicines are added.
- **Pharmacies (Vendors):** Onboard after trade-license approval, manage store batches with batch numbers and expiry dates linked to the master medicine catalog, request store discount changes (`0%` or `1%–5%`), and update order fulfillment status.
- **Delivery Riders:** View available delivery jobs, claim orders for delivery, collect items from each pharmacy stop, mark orders delivered, and track delivery earnings.
- **Administrators:** Review and approve pharmacy trade licenses, approve or reject pharmacy discount requests, add and update standardized 18-field medicine records, and oversee all platform orders and revenue.

---

## Tech Stack

- **Frontend:** React 18, Vite, `react-router-dom`, `lucide-react`
- **Backend:** Node.js, Express, TypeScript (`ts-node-dev`)
- **Database:** Embedded SQLite (`sql.js`) persisted to `database/meditrack.sqlite`
- **Auth & Security:** JWT (`jsonwebtoken`), password hashing (`bcryptjs`), role-based access control (`CUSTOMER`, `VENDOR`, `RIDER`, `ADMIN`)

---

## Design Patterns (8 Implemented)

| # | Pattern | Category | Layer | Implementation & Files |
|---|---|---|---|---|
| 1 | **Singleton** | Creational | Data & Application | `DatabaseManager` (mutex-guarded lazy initialization, serialized SQLite transactions, instance counter) & `UserFactoryRegistry` — `backend/src/patterns/singleton/DatabaseManager.ts`, `backend/src/patterns/factory/UserFactoryRegistry.ts` |
| 2 | **Factory Method** | Creational | Application | Abstract Product `BaseUser` (`CustomerUser`, `VendorUser`, `RiderUser`), Abstract Creator `UserFactory` (`CustomerUserFactory`, `VendorUserFactory`, `RiderUserFactory`), and `UserFactoryRegistry` — `backend/src/patterns/factory/BaseUser.ts`, `backend/src/patterns/factory/UserFactory.ts`, `backend/src/patterns/factory/UserFactoryRegistry.ts` |
| 3 | **Builder** | Creational | Application | `ChainMedicineBuilder`, `StandardMedicineBuilder`, and `buildMedicine()` constructing and validating 18-field Master Medicine records — `backend/src/patterns/builder/MedicineBuilder.ts`, `backend/src/controllers/adminController.ts` |
| 4 | **Protection Proxy** | Structural | Application | `UserFactoryProxy` wrapping `UserFactory` to block public `ADMIN` signup (`403`) and enforce role payload validation rules before database writes — `backend/src/patterns/proxy/UserFactoryProxy.ts`, `backend/src/controllers/authController.ts` |
| 5 | **Decorator** | Structural | Application | `NormalDelivery` (`Tk 40` base) wrapped by `SaverDeliveryDecorator` (`-Tk 10` -> `Tk 30`) or `PriorityDeliveryDecorator` (`+Tk 20` -> `Tk 60`) via `DeliveryFeeCalculator` — `backend/src/patterns/decorator/SurchargeCalculator.ts`, `backend/src/controllers/orderController.ts` |
| 6 | **Facade** | Structural | Application | `CatalogFacade` coordinating `DatabaseManager`, discount pricing formulas, and `CatalogSorter` for catalog search & medicine details — `backend/src/patterns/facade/CatalogFacade.ts`, `backend/src/controllers/catalogController.ts` |
| 7 | **Strategy** | Behavioral | Application | `SortStrategy` interface, concrete strategies (`LowestPriceStrategy`, `HighestPriceStrategy`, `NearestExpiryStrategy`), and `CatalogSorter` context — `backend/src/patterns/strategy/CatalogSorter.ts`, `backend/src/patterns/facade/CatalogFacade.ts` |
| 8 | **Observer** | Behavioral | Application | `CatalogUpdateSubject` notifying `UserFeedBroadcastObserver` when Admin creates a medicine, broadcasting announcements to subscribed users — `backend/src/patterns/observer/Observer.ts`, `backend/src/controllers/adminController.ts` |

---

## Project Structure

```text
MediTrack/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── controllers/
│       │   ├── adminController.ts
│       │   ├── authController.ts
│       │   ├── catalogController.ts
│       │   ├── orderController.ts
│       │   ├── riderController.ts
│       │   ├── updatesController.ts
│       │   └── vendorController.ts
│       ├── middleware/authMiddleware.ts
│       ├── patterns/
│       │   ├── builder/MedicineBuilder.ts
│       │   ├── decorator/SurchargeCalculator.ts
│       │   ├── facade/CatalogFacade.ts
│       │   ├── factory/ (BaseUser.ts, UserFactory.ts, UserFactoryRegistry.ts)
│       │   ├── observer/Observer.ts
│       │   ├── proxy/UserFactoryProxy.ts
│       │   ├── singleton/DatabaseManager.ts
│       │   └── strategy/CatalogSorter.ts
│       ├── routes/ (admin, auth, catalog, order, rider, updates, vendor)
│       ├── services/expiryCleanup.ts
│       └── types/index.ts
├── database/
│   └── meditrack.sqlite
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── components/ (Footer, Navbar, PharmacyArt, ProtectedRoute)
        ├── context/ (AuthContext.jsx, CartContext.jsx)
        ├── pages/ (AdminDashboardPage, CartPage, CustomerProfilePage, CustomerSearchPage,
        │           LoginPage, MedicineDetailPage, OrdersPage, RecentUpdatesPage,
        │           RegisterPage, RiderDashboardPage, VendorInventoryPage)
        ├── services/api.js
        └── styles/main.css
```

---

## API Endpoints Overview

- **Health:** `GET /api/health`
- **Auth (`/api/auth`):** `POST /register`, `POST /login`, `GET /me`, `PATCH /address`, `PATCH /profile`
- **Catalog (`/api/medicines`):** `GET /search`, `GET /:medicineId`
- **Admin (`/api/admin`):** `GET /dashboard`, `GET /vendors/pending`, `PATCH /vendors/:vendorId/verify`, `PATCH /vendors/:vendorId/discount`, `GET /medicines`, `POST /medicines`, `PUT /medicines/:medicineId`, `DELETE /medicines/:medicineId`, `GET /orders`
- **Vendor (`/api/vendor`):** `GET /dashboard`, `GET /medicines`, `GET /inventory`, `POST /inventory`, `PUT /inventory/:inventoryId`, `DELETE /inventory/:inventoryId`, `GET /orders`, `PATCH /orders/:subOrderId/status`, `POST /discount-request`
- **Orders (`/api/orders`):** `POST /checkout`, `GET /my`
- **Rider (`/api/rider`):** `GET /dashboard`, `PATCH /orders/:orderId/claim`, `PATCH /suborders/:subOrderId/collect`, `PATCH /orders/:orderId/deliver`
- **Updates (`/api/updates`):** `GET /my`, `PATCH /subscription`, `PATCH /:updateId/read`

---

## Quick Start (Zero-Config SQLite Mode)

Run the backend and frontend in **two separate terminals** from the repository root. If `node_modules` is missing, run `npm install` inside each folder first.

### 1. Backend API (`http://localhost:5001`)

`backend/.env.example` configures `PORT=5001` and `JWT_SECRET` (defaults to port `5000` in `server.ts` if omitted). Copy it to `.env` before starting the backend:

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

### 2. React Frontend (`http://localhost:5176`)

Vite proxies `/api` requests to `http://localhost:5001`.

```bash
cd frontend
npm install
npm run dev
```
