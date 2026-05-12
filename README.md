# MLE Home Frontend

Ionic Angular frontend for MLE Home.

## Run

```bash
npm install
npm run dev
```

Local app: `http://localhost:5173`

The app expects the backend API at `http://localhost:3000/v1` by default. You can change it in the Settings screen for the current browser.

## Backend Integration

- Auth uses `/v1/accounts/register`, `/v1/auth/login`, `/v1/auth/refresh`, and `/v1/auth/logout`.
- Diary, stats, and reports use the active learner ID stored in Settings.
- Parent accounts can create tutor link codes in Settings.
- Tutor accounts can activate those codes from the Tutor dashboard.
- Parent accounts can create child connection codes in Settings.
- Child accounts can activate parent connection codes in Settings and then log against the linked learner when allowed.
- The Settings screen includes a backend health check against `/health/ready`.

## Current Screens

- Login
- Signup with parent, tutor, and child roles
- Parent dashboard
- Learning diary
- Quick capture activity form
- Stats
- Reports
- Invoices
- Tutor dashboard
- Settings/sign out
