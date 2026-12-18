# Carbon Emission Tracker

A full-stack web application that helps users log daily activities (such as car travel, biking, and electricity usage), calculate their carbon footprint in real time, and track cumulative CO₂ emissions.

---

## The Idea

In today's world the pollution is increasing a lot causes sever damage to the human kind and the environment. The major thing in the pollution is **carbon**. **The carbon footprint tracker** website is designed just to help the users create the awareness regarding emission of carbon through daily used sources in which main 3 are taken(car, bike and electricity). In this website the users will update their daily travelled data like giving how many km travelled through the bike or car and how many units are used to the website it will calculate the percent of carbon got emitted.  

---

## Technologies used

### Frontend
- **React** — Component-based UI with external tailwind CSS stylesheets
- **vite** — a modern, high-speed frontend build tool and development server and translating the jsx/tsx to the browser (npm create @vitelatest my-React-app -- --template react)
- **Axios** — HTTP client with timeout handling and environment-configured API endpoints

### Backend
- **Node.js & Express 5** — RESTful API server with graceful shutdown handling (`SIGINT` / `SIGTERM`)
- **SQLite (`better-sqlite3`)** — Embedded relational database configured with **WAL (Write-Ahead Logging)** mode, prepared statements, and atomic transactions for concurrent read/write safety
- **Zod** — Strict runtime schema validation for request bodies, query pagination, and route parameters
- **Helmet & CORS** — HTTP security headers and strict origin allowlisting
- **Express Rate Limit** — Separate read/write rate limiters to protect against traffic spikes and abuse
- **Pino** — Structured JSON logging for production observability

---

## Project Structure

```text
carbon-emission/
├── backend/
│   ├── data/                   # SQLite database files (gitignored)
│   ├── database.js             # SQLite connection, WAL pragmas & schema setup
│   ├── server.js               # Express API, Zod validation, rate limiting & routes
│   ├── .env.example            # Environment variable template
│   └── package.json
├── react-basics/               # React frontend application
│   ├── public/
│   ├── src/
│   │   ├── components/         # Reusable UI components
│   │   │   ├── ActivityList.js
│   │   │   ├── ActivityList.css
│   │   │   ├── AddActivity.js
│   │   │   ├── EmissionChart.js
│   │   │   └── Loader.js
│   │   ├── layout/             # App shell & navigation
│   │   │   ├── Layout.js
│   │   │   ├── Sidebar.js
│   │   │   └── layout.css
│   │   ├── pages/              # Route & dashboard views
│   │   ├── styles/             # Global & shared stylesheets
│   │   ├── App.js
│   │   ├── App.css
│   │   └── index.js
│   └── package.json
├── .gitignore
└── README.md
```
---

### features
1.badges for less emitted user(green hero 🤴🦸‍♂️,enironmental star🤩 etc).
2.leaderboard - first place will be least carbon emitted user😁
3.charts - user can see their weekly and montly progress visualization graphs.

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Checks server and SQLite database connectivity |
| `POST` | `/add` | Validates input, calculates `kg CO₂` emission, and stores a new activity |
| `GET` | `/activities` | Returns paginated activities (`?limit=50&offset=0`) with `total_count` |
| `GET` | `/total` | Returns cumulative carbon emissions across all logged activities |
| `DELETE` | `/delete/:id` | Deletes a specific activity record by ID |

---

## Getting Started Locally

### 1. Clone the Repository
```bash
git clone https://github.com
cd carbon-emission
```

### 2. Setup & Run the Backend
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
The API server starts on `http://localhost:5000`.

### 3. Setup & Run the Frontend
```bash
cd ../frontend
npm install
npm run dev
```
The React app starts on `http://localhost:5173`.
