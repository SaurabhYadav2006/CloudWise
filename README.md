# CloudWise

## 1. Project overview
CloudWise, by YOUR_NAME (YOUR_ROLL_NO). Problem 2.
Summary: Advises cloud service model, deployment model and monthly cost.

## 2. System parameters
Target utilisation 70%, minimum 1 instance, scale-up delay 1 hour. Set in `config.js` with the rate card.

## 3. Technical architecture
![Architecture](architecture.png)

| Layer | Runs on | Model and why |
|---|---|---|
| Frontend | Vercel CDN | PaaS: we push code, Vercel runs the servers |
| Backend | Vercel Functions | PaaS (serverless): scales with requests, keeps no state |
| Database | Neon Postgres | PaaS (database as a service): managed, scales to zero |
| Object storage | Not used | Not needed for this problem |

Assumptions: traffic is req/s and repeats for 30 days; an SLA breach is serving fewer instances than the formula needs; instances are billed from the hour they start; PaaS adds one per hour; reserved and on-premise are sized for peak; SaaS and on-premise have no separate storage or transfer charge; traffic templates are sample data.

## 4. Proof of zero cost
Vercel Hobby, Neon Free, GitHub. Confirm before submitting: no card entered, no paid plan started.

## 5. Scaling to 800 users
Static files come from the CDN. Vercel adds function capacity for parallel API calls. The likely first limit is Neon free compute (saved scenarios, compare), or Vercel monthly usage limits. The first request after idle is slower. Estimates need no database. This has not been load tested.

## 6. Setup and API
`npm install`, copy `.env.example` to `.env` (`DATABASE_URL`, `ROLL_NO`), `npm run dev`, `npm test`.

| Endpoint | Purpose |
|---|---|
| GET /health | roll_no, problem, commit |
| GET /api/db-check | database reachability |
| POST /api/estimate | costs, elasticity, recommendation |
| GET /api/rules | decision rules |
| POST /api/scenarios | save (needs name) |
| GET /api/scenarios | list |
| GET /api/scenarios/:id | one scenario with results |

Example body: `{"users":500,"template":"college-erp","storageGb":50,"dataOutGb":100,"osControl":false,"dataOnCampus":false,"shared":false}`
Use `traffic` (24 numbers) instead of `template` for a custom curve.

## 7. Important links
Live demo: / Health: / GitHub: / Video:

## 8. Declaration
This is my individual work. AI tool used: Claude (code, tests, diagram, documentation).
