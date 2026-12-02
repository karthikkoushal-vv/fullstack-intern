# PulseWorks task workspace

## Requirements

- Node.js 20 or newer
- MongoDB running locally, or a MongoDB Atlas connection string
- Cloudinary account credentials to enable task image uploads

## Configure the API

From this directory, install the API dependencies and create its environment file:

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and set `MONGODB_URI` and a private random `JWT_SECRET` of at least 32 characters. To enable image attachments, also set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Keep this file private; it is ignored by Git.

## Run locally

Open two terminals in this project directory:

```powershell
npm run dev:api
```

```powershell
npm run dev
```

Open the Vite URL shown in the second terminal (usually `http://localhost:5173`). The Vite development server proxies `/api` requests to the API on port 4000.

## API

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/tasks`, `POST /api/tasks`, `PUT /api/tasks/:id`, `DELETE /api/tasks/:id`

Task endpoints require a signed-in user and only return or modify that user's tasks. Passwords are bcrypt-hashed; the session uses an HttpOnly, SameSite=Strict cookie. Image uploads are limited to one image up to 5 MB.
