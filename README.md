# Karam Alarab shipment labels

Staff fill in a received delivery, save it and print a label. The label's QR code and barcode hold only a random record code. Scanning the QR code opens the record on this site: signed-in staff see the details, anyone else sees only the sign-in form.

## Run locally

```bash
cp .env.example .env   # set ADMIN_PASSWORD
npm install
npm run dev
```

Open http://localhost:3000 and sign in as `admin` with the password you set.

## Deploy (Coolify, Docker Compose)

Same shape as the zokher project: one `frontend` service, port 3000 exposed for the Coolify proxy, healthcheck on `/api/health`.

1. Set `ADMIN_PASSWORD` (and optionally `ADMIN_USERNAME`, default `admin`) in the Coolify environment settings. It is used once, on first start, to create the admin account.
2. Deploy. The label database is kept in the `adam-storage` volume (`/app/storage`), so it survives redeploys. Back this volume up.
3. Sign in as the admin and add the other users under **Users**.

The QR codes link to the address the app is opened from when the label is printed, so print labels from the public address, not from an internal one.

## Logo

Save the company logo as `public/logo.png` and it appears in the label header.
