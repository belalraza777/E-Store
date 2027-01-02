# 🛒 E-Store — Full-Stack E-Commerce Platform with AI Assistant

A modern, full-featured e-commerce platform built with **React 19**, **Express 5**, **MongoDB**, and **Redis** — complete with an **AI shopping assistant**, **Razorpay payments**, **Google OAuth**, and a full **admin dashboard**.

The repository contains the E-Store Vite frontend and Express API. Logistics is
a separate project integrated by E-Store through its client API and signed
shipment webhooks; it has independent configuration and deployment.

---

## ✨ Features

### 🛍️ Shopping
- Browse products by category with numbered pagination
- Full-text product search with Redis caching
- Product detail pages with SEO-friendly slugs
- Shopping cart with discount price support
- Wishlist with heart-icon toggle
- Smart product recommendations (order-history & category based)

### 🤖 AI Shopping Assistant
- Conversational chatbot powered by **LangChain + Groq (LLaMA 3.3 70B)**
- ReAct agent with tools to browse products, view cart, check orders, list categories, and submit complaints
- Per-user chat history stored in Redis (auto-expires after 1 hour)

### 💳 Payments
- **Razorpay** integration (online payments in INR)
- Cash on Delivery (COD) support
- HMAC SHA256 signature verification for payment security
- Automated payment confirmation emails

### 👤 Authentication & Users
- JWT access token (15 min) + rotating refresh token (7 days) in httpOnly cookies
- Per-device refresh sessions (logout revokes only the current device)
- **Google OAuth 2.0** via Passport.js
- Email verification & password reset
- Role-based access control (User / Admin)

### 📦 Orders
- Place orders with automatic stock reduction
- Order confirmation emails via Gmail (Nodemailer)
- Track order status (Placed → Shipped → Delivered)
- Cancel orders with reason
- Automatic Razorpay refund on cancellation of paid online orders
- Send eligible COD or paid orders to Logistics and track each shipment step
- Confirm COD payment only after the delivery boy reports cash collection

### 🚚 Fulfillment
- Logistics manages pickup, warehouse processing, packing, and delivery assignment
- Logistics staff see pickup and delivery codes and assignment details on
  shipment cards, and can print or reprint labels at the appropriate stages.
- Logistics delivery staff update progress to out for delivery, delivered, or failed
- Signed Logistics webhooks keep E-Store shipment status and history in sync
- Customers receive email updates for out-for-delivery, failed-delivery, and delivered milestones
- See the [fulfillment flow and rules](./docs/fulfillment-flow.md)

### ⭐ Reviews & Ratings
- 1–5 star ratings with verified-purchase badges
- Auto-calculated average ratings on products
- Review spam prevention via rate limiting

### 🔧 Admin Dashboard
- Product CRUD with Cloudinary image uploads (up to 5 images)
- Stock management
- Order management with filtering and fulfillment-aware status controls
- User management (view / block / unblock)

#### Dashboard reporting API

`GET /api/v1/admin/dashboard?period=month` requires an authenticated admin. The `period` query accepts `today`, `month`, or `year` and defaults to `month`. These are calendar periods in `Asia/Kolkata`; the backend returns the filtered metrics and lists so the client does not need to download all orders or products to calculate them.

The response contains:

- `stats.orders` and `stats.revenue` for orders created in the selected period. Revenue includes paid, non-cancelled orders; COD revenue appears when delivery confirms cash collection and the order becomes paid.
- `stats.revenueGrowth`, compared with the previous matching calendar period. It is `0` when the previous period has no paid revenue.
- `stats.periodPendingOrders` for placed or shipped orders in the selected period, and `stats.pendingOrders` for all currently open placed or shipped orders.
- `stats.totalProducts` and `stats.lowStockProducts` for the whole catalog. Low stock means fewer than 10 units.
- `recentOrders`, the five latest orders in the selected period, and `lowStockProducts`, up to five lowest-stock products.

#### Admin orders list

`GET /api/v1/orders/filter` requires an authenticated admin and returns one page of orders (20 by default, maximum 100). Query parameters are `page`, `limit`, `status`, `city`, `postalCode`, and `search`; search matches customer name/email or order ID. The response includes the page data, filtered result count and pagination details, overall status counts, and available cities. The admin orders screen uses this endpoint instead of loading and filtering the complete order collection in the browser.

### ⚡ Performance
- **Redis caching** across products, reviews, recommendations, search, and AI agent
- Rate limiting on all routes (global + per-feature)
- Lazy-loaded routes for admin & heavy pages
- Optimized MongoDB indexes

---

## 🏗️ Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, React Router 7, Zustand, Framer Motion, Vite 7 |
| **Backend** | Express 5, Node.js (ES Modules) |
| **Database** | MongoDB (Mongoose 9) |
| **Cache** | Redis (ioredis) |
| **AI** | LangChain, LangGraph, Groq (LLaMA 3.3 70B) |
| **Payments** | Razorpay |
| **Auth** | JWT (access + refresh tokens), Passport.js (Google OAuth 2.0), bcrypt |
| **File Storage** | Cloudinary (via Multer) |
| **Email** | Nodemailer (Gmail) |
| **Validation** | Joi (server), Zod (AI agent schemas) |
| **UI** | React Icons, React Markdown, Sonner (toasts), jsPDF (invoices) |
| **Fulfillment** | Separate Logistics project integrated through an API key and signed webhooks |

---

## 📁 Project Structure

```
E-STORE/
├── client/                     # React frontend (Vite)
│   ├── src/
│   │   ├── api/                # Axios API layer (auth, cart, orders, products, etc.)
│   │   ├── assets/             # Static assets
│   │   ├── components/         # Reusable components
│   │   │   ├── FunctionalBtn/  #   Action buttons (add-to-cart, wishlist toggle)
│   │   │   ├── OnlinePayment/  #   Razorpay checkout UI
│   │   │   ├── product/        #   Product cards & lists
│   │   │   ├── profile/        #   Profile display/edit
│   │   │   ├── Recommendation/ #   Product recommendations
│   │   │   ├── reviews/        #   Review list, form, ratings
│   │   │   └── ui/             #   Skeleton loaders, pagination & primitives
│   │   ├── context/            # React Context (auth)
│   │   ├── helper/             # Client-side helpers (invoices, stats, etc.)
│   │   ├── layout/             # Header, Footer, Admin & User layouts
│   │   ├── pages/              # Route pages
│   │   │   ├── Admin/          #   Dashboard, Products, Orders, Users
│   │   │   ├── Ai_Agent/       #   AI chat assistant
│   │   │   ├── Auth/           #   Login, Register, OAuth
│   │   │   ├── Cart/           #   Shopping cart
│   │   │   ├── Checkout/       #   Checkout flow
│   │   │   ├── Home/           #   Homepage
│   │   │   ├── Order/          #   Order list & detail
│   │   │   ├── Product/        #   Product list & detail
│   │   │   ├── Profile/        #   User profile
│   │   │   ├── Wishlist/       #   Wishlist page
│   │   │   └── ...             #   Contact, Feedback, Legal, Search, etc.
│   │   ├── routes/             # App routing & protected routes
│   │   ├── store/              # Zustand state management
│   │   └── utils/              # Client utilities
│   ├── FRONTEND_SETUP.md       # Frontend state and API setup notes
│   └── package.json
│
├── server/                     # Express backend
│   ├── ai_agent/               # AI shopping assistant (LangChain + Groq)
│   │   ├── agent.js            #   ReAct agent setup & chat history
│   │   ├── tools.js            #   Agent tools (products, cart, orders, etc.)
│   │   └── systemPrompt.js     #   Agent personality & rules
│   ├── config/                 # DB, Redis, Cloudinary, Passport, Email
│   ├── constants/              # Product categories
│   ├── controllers/
│   │   ├── admin/              #   Admin: products, orders, users
│   │   ├── common/             #   Shared: auth, product search
│   │   └── user/               #   User: cart, orders, reviews, profile, etc.
│   ├── helper/                 # Auth utils, recommendations, slugs
│   ├── middlewares/            # Auth, admin, validation, rate limit, upload, errors
│   ├── models/                 # Mongoose schemas (User, Product, Order, Cart, etc.)
│   ├── routes/                 # Express route definitions
│   ├── utils/                  # Async wrapper, Redis cache helpers
│   └── package.json
│
├── Logistics/                  # Separate Logistics project (integrated, configured independently)
├── docs/                       # Feature and implementation notes
│   └── fulfillment-flow.md     # E-Store and Logistics integration rules
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+
- **MongoDB** (local or Atlas)
- **Redis** (local or cloud)
- **Razorpay** account (for payments)
- **Google Cloud** project (for OAuth)
- **Cloudinary** account (for image uploads)
- **Gmail** App Password (for emails)
- **Groq** API key (for AI agent)

### 1. Clone the repository

```bash
git clone https://github.com/belalraza777/E-Store.git
cd E-Store
```

### 2. Setup the server

```bash
cd server
npm install
```

Create a `.env` file in `/server`:

```env
# Server
PORT=3000

# Database
MONGODB_URL=mongodb://127.0.0.1:27017/E-store

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_USERNAME=
REDIS_PASSWORD=

# JWT (use two different long random strings)
ACCESS_TOKEN_SECRET=your_access_token_secret
REFRESH_TOKEN_SECRET=your_refresh_token_secret

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/auth/google/callback

# Cloudinary
CLOUD_NAME=your_cloud_name
CLOUD_API_KEY=your_cloud_api_key
CLOUD_API_SECRET=your_cloud_api_secret
CLOUDINARY_FOLDER=estore_media

# Email (Gmail)
GMAIL_USER=your_email@gmail.com
GMAIL_APP_PASSWORD=your_app_password

# Razorpay
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret

# AI Agent (Groq)
GROQ_API_KEY=your_groq_api_key

# Frontend URL
FRONTEND_URL=http://localhost:5173

# Flat shipping fee in INR (keep client/.env VITE_SHIPPING_FEE in sync)
SHIPPING_FEE=30

# E-Store to the separate Logistics project
LOGISTICS_URL=https://your-logistics-api
LOGISTICS_CLIENT_KEY=your_logistics_client_api_key
LOGISTICS_WEBHOOK_SECRET=your_logistics_webhook_secret
LOGISTICS_SENDER_NAME=Your Store
LOGISTICS_SENDER_PHONE=your_store_phone
LOGISTICS_SENDER_ADDRESS=your_store_address
LOGISTICS_SENDER_CITY=your_store_city
LOGISTICS_SENDER_POSTAL_CODE=your_store_postal_code
LOGISTICS_SENDER_COUNTRY=India
```

Generate each token secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Start the server:

```bash
node server.js
```

The API listens on `http://localhost:3000` by default. Set `PORT` if a different
port is required. For automatic restarts during development, run
`npx nodemon server.js` if Nodemon is available in your environment.

### 3. Setup the client

```bash
cd client
npm install
```

Create a `.env` file in `/client`:

```env
VITE_API_URL=http://localhost:3000/api/v1
VITE_SHIPPING_FEE=30
VITE_RAZORPAY_KEY_ID=your_razorpay_key_id
VITE_GOOGLE_FORM_URL=your_feedback_form_url
```

Start the dev server:

```bash
npm run dev
```

### 4. Open the app

Visit [http://localhost:5173](http://localhost:5173)

### 5. Connect the separate Logistics project (optional)

Set E-Store's `LOGISTICS_URL` and `LOGISTICS_CLIENT_KEY` to the Logistics API
base URL and the API key assigned to the E-Store client. Configure the sender
address using the `LOGISTICS_SENDER_*` variables above. The Logistics client
record must send shipment webhooks to
`https://<estore-host>/webhooks/courier`; its webhook secret must match
E-Store's `LOGISTICS_WEBHOOK_SECRET`. The webhook URL keeps its existing path
for compatibility, but the sender is the separate Logistics project.

E-Store creates shipments with `POST /shipments` and cancels them with
`POST /shipments/:reference/cancel`. Shipment status is synchronized from
Logistics webhooks; E-Store retains its own order and payment statuses.

For the complete status, cancellation, and COD rules, see
[docs/fulfillment-flow.md](./docs/fulfillment-flow.md).
For standalone Logistics setup and operations, see
[Logistics/README.md](./Logistics/README.md).

## 🐳 Running with Docker

### Prerequisites

- Docker Desktop (Windows/macOS) or Docker Engine (Linux)

### 1. Build the Docker image

From the `server` directory:

```bash
docker build -t estore-server .
```

### 2. Create a `.env` file

Create a `.env` file inside the `server` directory and configure all required environment variables.

Example:

```env
PORT=3000

MONGODB_URL=your_mongodb_connection_string

REDIS_HOST=your_redis_host
REDIS_PORT=6379
REDIS_USERNAME=
REDIS_PASSWORD=

ACCESS_TOKEN_SECRET=your_access_token_secret
REFRESH_TOKEN_SECRET=your_refresh_token_secret

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/auth/google/callback

CLOUD_NAME=your_cloud_name
CLOUD_API_KEY=your_cloud_api_key
CLOUD_API_SECRET=your_cloud_api_secret
CLOUDINARY_FOLDER=estore_media

GMAIL_USER=your_email@gmail.com
GMAIL_APP_PASSWORD=your_gmail_app_password

RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret

GROQ_API_KEY=your_groq_api_key

FRONTEND_URL=http://localhost:5173
```

> **Note:** The `.env` file is **not** included in the Docker image. It must exist on the machine where the container is started.

### 3. Run the container

```bash
docker run --env-file .env -p 3000:3000 estore-server
```

### Run from another directory

If you are not inside the `server` directory, specify the full path to the `.env` file.

Windows:

```powershell
docker run --env-file "C:\path\to\server\.env" -p 3000:3000 estore-server
```

Linux/macOS:

```bash
docker run --env-file /path/to/server/.env -p 3000:3000 estore-server
```

### Stop the container

Press `Ctrl + C` if running in the foreground, or stop it using:

```bash
docker stop <container-id>
```

### Run in detached mode

```bash
docker run -d \
  --name estore-server \
  --restart unless-stopped \
  --env-file .env \
  -p 3000:3000 \
  estore-server
```

### View logs

```bash
docker logs -f estore-server
```

### Remove the container

```bash
docker rm -f estore-server
```

---

## 📡 API Endpoints

### System
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | API welcome response |
| GET | `/health` | Health check |

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | Login |
| GET | `/api/v1/auth/logout` | Logout (revokes current device session) |
| POST | `/api/v1/auth/refresh` | Refresh access token (rotates refresh token) |
| GET | `/api/v1/auth/check` | Check auth status |
| PATCH | `/api/v1/auth/reset` | Reset password |
| GET | `/api/v1/auth/google` | Google OAuth login |
| GET | `/api/v1/auth/google/callback` | Google OAuth callback |

Tokens are set as httpOnly cookies and never returned in the response body:

| Cookie | Lifetime | Path |
|--------|----------|------|
| `accessToken` | 15 minutes | `/` |
| `refreshToken` | 7 days | `/api/v1/auth` |

### Products
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/products` | Get products with pagination and optional category filter |
| GET | `/api/v1/products/:slug` | Get product by slug |
| POST | `/api/v1/products/search` | Search products with pagination |
| GET | `/api/v1/products/categories` | Get categories |
| POST | `/api/v1/products` | Create product (admin) |
| PUT | `/api/v1/products/:id` | Update product (admin) |
| DELETE | `/api/v1/products/:id` | Delete product (admin) |
| PATCH | `/api/v1/products/:id/stock` | Update product stock (admin) |

Product listing query parameters:

```text
GET /api/v1/products?page=1&limit=20&category=electronics
```

- `page` - page number, starting at `1`
- `limit` - products per page (maximum `50`)
- `category` - optional category filter; use `all` or omit it for every category

Paginated product responses include `data` and a `pagination` object:

```json
{
  "data": [],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "pages": 5
  }
}
```

### Cart
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/cart` | Get user's cart |
| POST | `/api/v1/cart/:productId/:quantity` | Add to cart |
| PUT | `/api/v1/cart/:itemId/:quantity` | Update quantity |
| DELETE | `/api/v1/cart/:itemId` | Remove item |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/orders` | Place order |
| GET | `/api/v1/orders/my` | Get my orders |
| GET | `/api/v1/orders/:id` | Get order details |
| PUT | `/api/v1/orders/:id/cancel` | Cancel order |
| POST | `/api/v1/orders/:id/send-to-courier` | Create the order's Logistics shipment (admin) |
| GET | `/api/v1/orders` | Get all orders (admin) |
| GET | `/api/v1/orders/filter` | Filter orders (admin) |
| PUT | `/api/v1/orders/:id/status` | Update status (admin) |

### Fulfillment Webhooks
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/webhooks/courier` | Receive signed shipment status updates from Logistics |

### 💳 Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/payments/create-order` | Create Razorpay order |
| POST | `/api/v1/payments/verify` | Verify payment |
| POST | `/api/v1/payments/failed` | Mark payment as failed |
| POST | `/api/v1/payments/webhook` | Receive Razorpay webhook events |


### Reviews
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/reviews/product/:productId` | Get product reviews with pagination |
| POST | `/api/v1/reviews/:productId` | Add review |
| DELETE | `/api/v1/reviews/:reviewId` | Delete review |

Review pagination uses the same page-based approach:

```text
GET /api/v1/reviews/product/:productId?page=1&limit=5
```

The frontend displays numbered page buttons and loads one page at a time. Product
lists and reviews do not use infinite scrolling.

### Profile
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/profile` | Get profile |
| PATCH | `/api/v1/profile` | Update profile |
| PATCH | `/api/v1/profile/avatar` | Update avatar |
| GET | `/api/v1/profile/users` | List users (admin) |
| PATCH | `/api/v1/profile/:userId/block` | Block user (admin) |
| PATCH | `/api/v1/profile/:userId/unblock` | Unblock user (admin) |

### Wishlist
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/wishlists` | Get wishlist |
| POST | `/api/v1/wishlists` | Add to wishlist |
| DELETE | `/api/v1/wishlists/:productId` | Remove from wishlist |

### AI Agent
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/agents/chat` | Chat with AI assistant |
| DELETE | `/api/v1/agents/clear-session` | Clear chat session |

### Recommendations
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/recommendations/:category` | Get recommendations |

---

## 🔒 Security

- Short-lived access token (15 min) and rotating refresh token (7 days), both in **httpOnly cookies** (no XSS exposure)
- Refresh tokens are stored only as **SHA-256 hashes** in the user document, with one session per device
- Refresh token reuse is rejected, and changing the password revokes all sessions
- **bcrypt** password hashing (salt rounds: 10)
- **HMAC SHA256** payment signature verification
- **HMAC SHA256** signatures and raw-body verification for Logistics shipment webhooks
- **Rate limiting** on all routes:
  - Global: 400 req / 10 min
  - Auth: 5 req / 15 min
  - Search: 30 req / min
  - Reviews: 10 req / 15 min
  - Cart: 80 req / 10 min
- **Joi validation** on all request bodies
- **CORS** restricted to frontend origin
- **Cloudinary** server-side uploads only (no direct client uploads)
- Admin routes double-gated: `verifyAuth` → `verifyAdmin`

---

## 📂 Product Categories

`electronics` · `clothing` · `books` · `groceries` · `sports` · `beauty` · `toys` · `furniture` · `automotive` · `jewelry` · `health`

---

## 📄 License

This project is licensed under the ISC License.