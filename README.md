# Bug Report System — MERN Stack

A full-stack bug reporting application built with MongoDB, Express, React, and Node.js with ImageKit integration for screenshot uploads.

---

## Project Structure

```
Bug_Report/
├── server/          # Express + MongoDB backend
│   ├── index.js
│   ├── .env
│   ├── models/
│   │   └── BugReport.js
│   └── routes/
│       └── bugs.js
└── client/          # React (Vite) frontend
    ├── src/
    │   ├── App.jsx
    │   ├── main.jsx
    │   ├── index.css
    │   └── components/
    │       ├── Navbar.jsx
    │       ├── BugForm.jsx
    │       ├── BugList.jsx
    │       └── BugDetail.jsx
    └── .env
```

---

## Setup & Running

### 1. Prerequisites
- Node.js v18+
- MongoDB (local or MongoDB Atlas)
- [ImageKit account](https://imagekit.io) (free tier works)

### 2. Backend Setup

```bash
cd server
```

Edit `.env` and fill in your credentials:
```env
MONGO_URI=mongodb://localhost:27017/bugreports
PORT=5000
IMAGEKIT_PUBLIC_KEY=your_public_key
IMAGEKIT_PRIVATE_KEY=your_private_key
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_id
```

```bash
npm install
npm run dev
```

Server runs on **http://localhost:5000**

### 3. Frontend Setup

```bash
cd client
npm install
npm run dev
```

Frontend runs on **http://localhost:5173**

---

## Features

- **Create Bug Reports** with full template:
  - Title, Status, Severity, Priority
  - Environment (Platform, OS, Browser, Build)
  - Module, Reporter, Date
  - Summary, Expected Result, Actual Result
  - Pre-conditions (dynamic list)
  - Steps to Reproduce (dynamic numbered steps)
  - Image attachments (uploaded to ImageKit)
- **Bug List** — sortable table with badges
- **Bug Detail** — full formatted view
- **Auto Bug ID** generation (BUG-0001, BUG-0002…)
- **Delete** reports
- Dark theme UI

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/bugs` | Create bug report (multipart/form-data) |
| GET | `/api/bugs` | List all bugs |
| GET | `/api/bugs/:id` | Get single bug |
| DELETE | `/api/bugs/:id` | Delete bug |

---

## ImageKit Setup

1. Sign up at [imagekit.io](https://imagekit.io)
2. Go to **Developer Options** → copy Public Key, Private Key, URL Endpoint
3. Paste into `server/.env`
