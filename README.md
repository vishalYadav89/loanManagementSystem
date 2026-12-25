# Lendwise

Lendwise is a multi-tenant loan management SaaS for lender teams and borrowers.

## Features

- Organization registration and Super Admin approval
- OTP authentication for borrowers, staff, and organization admins
- Borrower profiles with masked PAN and bank account details
- Loan product configuration and EMI estimates
- Borrower applications, lender review, loan approval, and repayment schedules
- Collections dashboard, payment history, and staff management
- MSG91 Flow API support for SMS OTP delivery

## Requirements

- Node.js 22.12 or later
- MongoDB
- An SMS provider account for real OTP delivery (optional for local development)

## Backend setup

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` with your MongoDB URI, a private JWT secret, and a private 64-character hexadecimal `ENCRYPTION_KEY`. Start the API:

```powershell
npm run dev
```

To create the first platform administrator:

```powershell
node scripts/createSuperAdmin.js "Admin Name" 9876543210
```

With `SMS_PROVIDER=console`, development OTPs are printed in the backend terminal. For real SMS, set `SMS_PROVIDER=msg91`, configure the MSG91 Auth Key and approved Flow template ID, and map the OTP template variable to `var1`. Never commit `.env` or provider credentials.

## Frontend setup

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The frontend uses `http://localhost:5000/api` by default. To change it, set `VITE_API_URL` in `frontend/.env.local`.

## Checks

```powershell
cd frontend
npm run lint
npm run build
```
