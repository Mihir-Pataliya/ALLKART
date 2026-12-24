# AllKart storefront

The React Create React App frontend provides the customer storefront and seller/admin workspaces. It uses React Router, Axios, Bootstrap styles, and marketplace APIs served by `backend`.

## Run locally

1. Start MongoDB.
2. In `backend`, copy `.env.example` to `.env`, set a private `JWT_SECRET` (at least 32 characters), a valid `MONGO_URI`, and an admin email/password, then run `npm install` and `npm run dev`.
3. In `frontend`, run `npm install` and `npm start`. The API defaults to `http://localhost:5000/api`; set `REACT_APP_API_URL` before starting CRA to use another API URL.

The backend creates the configured admin account and initial category taxonomy at startup. It does not create example products or sellers. Approved sellers create the real catalog.

## Current marketplace foundation

- Customer registration/sign-in, persistent cart, checkout order requests, and order history.
- Seller applications, administrator approval, seller-owned product/inventory management, and seller-scoped order fulfillment.
- Admin customer/seller/category/product/order management.
- Public catalog/category/search APIs and JWT role checks.

Checkout records an order request only; online payments, shipping-rate calculation, product image uploads, multi-currency pricing, and localized translations are not implemented yet.

## Validation

- `npm test -- --watchAll=false --runInBand`
- `npm run build`
