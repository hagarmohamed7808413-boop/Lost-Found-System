# Lost & Found Management System

A REST API with a simple web frontend that helps people report lost items, report found items, and claim items that belong to them. Built for the Web & Network Programming course.

**Stack:** Node.js, Express 5, MongoDB, Mongoose, JWT, bcrypt, Multer. The frontend is plain HTML, CSS, and JavaScript.

## Features

- Register and log in (JWT, bcrypt-hashed passwords)
- Three roles: `user`, `admin`, `super_admin`
- Report lost or found items, with an optional image (JPEG, PNG, WebP, max 2 MB)
- Browse, search, and filter items (title, category, type, location, status) with pagination
- Submit claims on found items, track them, and have admins approve or reject them
- Admin dashboard: statistics, user management, claim review
- Super Admin: promote or demote admins

## Project structure

```
Lost-Found-System/
├── config/db.js                  MongoDB connection
├── models/                       User.js, Item.js, Claim.js (schemas)
├── routes/                       auth.js, items.js, claims.js, admin.js (URL -> controller)
├── controllers/                  authController.js, itemController.js, claimController.js, adminController.js
├── middleware/
│   ├── authMiddleware.js         protect: verifies the JWT
│   ├── roleMiddleware.js         authorize: checks the user's role
│   ├── uploadMiddleware.js       Multer + image content check
│   └── errorMiddleware.js        404 handler + central error handler
├── helpers/helpers.js            AppError, sendSuccess, generateToken, isAdmin, pagination, image delete
├── public/                       frontend (index.html, css/style.css, js/app.js)
├── postman/                      Postman collection
├── uploads/                      uploaded images (ignored by Git)
├── DB_STORE/                     local MongoDB data files (ignored by Git)
├── createSuperAdmin.js           creates the first Super Admin
├── seedItems.js                  adds sample items for demos
├── app.js                        application entry point
├── .env / .env.example
└── package.json
```

### How a request flows

```
Request -> app.js (helmet, cors, rate limit, body parser)
        -> routes/*.js -> protect -> authorize (if needed) -> uploadItemImage (if needed)
        -> controller -> model -> MongoDB
        -> sendSuccess() JSON    or    error -> errorHandler -> JSON error
```

## Setup

**Requirements:** Node.js 20.6 or newer, and MongoDB (local or Atlas).

```bash
npm install
```

Create `.env` from `.env.example`:

```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/lost_found
JWT_SECRET=replace_with_a_long_random_string
JWT_EXPIRES_IN=1d
SUPER_ADMIN_NAME=System Owner
SUPER_ADMIN_EMAIL=superadmin@example.com
SUPER_ADMIN_PASSWORD=ChangeMe123
```

Generate a strong secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### DB_STORE vs. the database name

`DB_STORE/` is the folder on disk where the MongoDB server keeps its raw data files (`mongod --dbpath ./DB_STORE`). `lost_found` is the name of a logical database inside MongoDB, set in `MONGO_URI`. One MongoDB server can hold many databases.

### Run

```bash
mongod --dbpath ./DB_STORE        # terminal 1 (skip if MongoDB runs as a service)
npm run create-super-admin        # once: creates the first Super Admin
npm run dev                       # terminal 2: server with auto-restart
npm run seed                      # optional: sample items (needs users sara@ and omar@example.com)
```

Open http://localhost:3000

| Script | Purpose |
|---|---|
| `npm start` | Run the server |
| `npm run dev` | Run with nodemon |
| `npm run create-super-admin` | Create or promote the Super Admin from `.env` |
| `npm run seed` | Add 10 sample items |

## API reference

All responses are JSON: `{ "success": true, "message": "...", ... }` or `{ "success": false, "message": "...", "errors": [...] }`.
Protected routes need the header `Authorization: Bearer <token>`.

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public (rate limited) |
| GET | `/api/auth/me` | Logged in |

### Items

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/items` | Logged in. Query: `search`, `category`, `type`, `location`, `status`, `page`, `limit` |
| GET | `/api/items/my-items` | Logged in (same filters) |
| GET | `/api/items/:id` | Logged in |
| POST | `/api/items` | Logged in (JSON or `multipart/form-data` with an `image` file) |
| PATCH | `/api/items/:id` | Owner or admin (`image` file to replace, `removeImage=true` to delete) |
| DELETE | `/api/items/:id` | Owner or admin |

### Claims

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/claims` | Logged in. Body: `{ "itemId", "message" }` |
| GET | `/api/claims/my-claims` | Logged in |
| GET | `/api/claims/:id` | Claimant or admin |
| GET | `/api/claims` | Admin. Query: `status`, `page`, `limit` |
| PATCH | `/api/claims/:id/status` | Admin. Body: `{ "status": "approved" \| "rejected" }` |

### Admin

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/admin/users` | Admin. Query: `search`, `role`, `page`, `limit` |
| GET | `/api/admin/users/:id` | Admin |
| PATCH | `/api/admin/users/:id/role` | **Super Admin**. Body: `{ "role": "user" \| "admin" }` |
| DELETE | `/api/admin/users/:id` | Admin (only a Super Admin can delete an admin) |
| GET | `/api/admin/stats` | Admin |

### Business rules

- Only **found** items can be claimed, and only while `Open`.
- You cannot claim your own item, and cannot hold two pending claims for one item.
- **Approving** a claim sets the item to `Claimed` and rejects the other pending claims. **Rejecting** leaves the item `Open`.
- Admins cannot review their own claims.
- Nobody can change their own role. A Super Admin is created only with the script, never through the API.
- Deleting a user also deletes their items (and images) and claims, and reopens items they had won.

## Security measures

- Passwords hashed with bcrypt, hidden by default (`select: false`) and removed from JSON output
- JWT authentication, with the user reloaded from the database on every request so role changes apply immediately
- Role-based authorization middleware
- Mass-assignment protection: only whitelisted fields are accepted; owner, status, and role cannot be forced
- Input type checks against NoSQL injection, regex escaping for searches, enum validation for filters
- Helmet security headers, CORS, request size limits, global rate limit and a stricter login limiter
- Uploads: MIME type check, file signature check, size limit, server-generated filenames, cleanup of orphaned files
- Frontend escapes all dynamic data before inserting it into the page (XSS protection)

## Testing with Postman

1. Start the server, and make sure the admin and Super Admin accounts exist.
2. In Postman: **Import** -> `postman/Lost-Found-System.postman_collection.json`.
3. Check the collection variables: `baseUrl`, `adminEmail`, `adminPassword`, `superEmail`, `superPassword`.
4. Right-click the collection -> **Run collection** -> **Run**.

The collection has 85 requests in five folders (Authentication, Items, Claims, Admin, General errors). Each request has automatic tests, saves the ids and tokens it needs into variables, and describes its expected response. It creates two temporary users and deletes them at the end, so you can run it repeatedly.

Image upload is not in the collection because it needs a local file. Test it in Postman with **Body -> form-data** (set the `image` key type to **File**), or with `curl`:

```bash
curl -X POST http://localhost:3000/api/items -H "Authorization: Bearer $TOKEN" \
  -F "title=Red umbrella" -F "description=Found a red umbrella in lecture hall 2." \
  -F "category=Accessories" -F "type=found" -F "location=Lecture Hall 2" \
  -F "date=2025-03-10" -F "image=@photo.jpg"
```

## Demo script (about 10 minutes)

1. **Architecture (1 min).** Show the folder structure and the request flow diagram above.
2. **Register and browse (2 min).** Register a new user, show the filters and pagination on Browse.
3. **Report with image (1 min).** Report a found item with a photo. Then submit an invalid one (short title, a `.txt` file) to show validation errors.
4. **Claims (2 min).** Log in as a second user, open the found item, and submit a claim. Show it as `pending` in My Claims. Show that the owner has no claim form on their own item.
5. **Admin (2 min).** Log in as admin, approve the claim in Admin -> Claims, and show the item becoming `Claimed` and the stats changing.
6. **Roles (1 min).** Show that a plain admin has no "Make admin" button, while the Super Admin does. Open `#/admin` as a normal user to show the redirect.
7. **Postman (1 min).** Run the collection and show all tests passing.

## Troubleshooting

| Problem | Fix |
|---|---|
| `node: bad option: --env-file` | Update Node.js to 20.6 or newer |
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB is not running |
| `secretOrPrivateKey must have a value` | `JWT_SECRET` is missing from `.env` |
| Login returns 429 | Too many failed logins. Wait 15 minutes or restart the server |
| Postman admin login fails | Run `npm run create-super-admin` and create the admin user, or change the collection variables |
| Images do not load | Check that the file exists in `uploads/` and the path starts with `/uploads/` |
