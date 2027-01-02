# Tandem

**A full-stack, real-time messaging application built with React, TypeScript, Node.js, PostgreSQL, Socket.IO and Redis.**

Tandem brings direct and group conversations into one responsive workspace, with persistent message history and real-time collaboration features.

## Screenshots

### Sign in

![Tandem sign-in screen](docs/screenshots/login.webp)

### Messaging workspace

![Tandem messaging workspace](docs/screenshots/chat.webp)

## Features

- User registration, sign-in and session-based authentication
- Direct and group conversations
- Real-time messaging with Socket.IO
- Persistent message history with cursor-based pagination
- Typing indicators and online presence
- Message delivery and read receipts
- Message editing, deletion and replies
- Emoji reactions
- File attachments with upload progress and previews
- Message forwarding and saved messages
- Emoji picker
- Light, dark and system themes
- Profile and avatar management
- Email verification flow
- Responsive messaging interface

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| API | Node.js, Express |
| Database | PostgreSQL |
| ORM | Prisma |
| Real-time communication | Socket.IO |
| Cross-instance coordination | Redis and Socket.IO Redis adapter |
| Validation | Zod |
| File storage | S3-compatible storage / MinIO for local development |
| Testing | Vitest and integration tests |
| Development environment | Docker Compose |

## Architecture overview

- The React frontend communicates with the Express API for authenticated application operations.
- PostgreSQL stores durable application data, including users, conversations and messages.
- Prisma provides database access and schema migrations.
- Socket.IO delivers real-time events such as messages, typing updates and read-state changes.
- Redis coordinates real-time events across multiple backend instances.
- Attachment uploads use an S3-compatible storage flow; MinIO can be used for local development.
- Docker Compose runs the local application and supporting services.

## Getting started

### Prerequisites

- Node.js 24 or later
- Docker Desktop
- Git

### Clone the repository

```bash
git clone https://github.com/zoya245/Tandem.git
cd Tandem
```

### Start with Docker Compose

```bash
docker compose up --build
```

When the services are ready, open:

```text
http://localhost:8080
```

Docker Compose starts the frontend and backend along with the required local infrastructure.

### Host-based development

For host-based development, copy the example environment file and configure the values for your local setup:

```bash
cp .env.example backend/.env
npm install
npm run prisma:migrate -w backend
npm run dev
```

The Vite development server runs on port `5173` and proxies API requests to the backend on port `3000`.

On Windows PowerShell, the copy command is:

```powershell
Copy-Item .env.example backend/.env
```

Never commit real `.env` files, passwords, tokens or other credentials. Use `.env.example` only for safe example values.

## Testing and quality checks

Run the project checks from the repository root:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Backend integration and WebSocket tests require PostgreSQL and Redis. Follow the testing documentation in `docs/` for the required test database setup.

## Project structure

```text
Tandem/
├── backend/          # Express API, Prisma, Socket.IO and tests
├── frontend/         # React and TypeScript application
├── infrastructure/   # Infrastructure and deployment configuration
├── docs/             # Architecture, API, testing and operations docs
├── load-tests/       # Load-testing scenarios
├── scripts/          # Utility scripts
├── .github/          # GitHub Actions workflows
├── docker-compose.yml
└── README.md
```

## Security

Tandem includes server-side validation, authenticated access, authorization checks, rate limiting and structured logging with sensitive-field redaction. Attachment access is controlled through the backend.

Review the environment configuration and deployment settings before exposing an instance publicly. Do not use development credentials or local-only storage settings in production.

## Deployment
## 🚀 Live Demo

**Tandem is deployed and live!**

- **Frontend:** https://tandem-cyan-five.vercel.app
- **Backend API:** https://tandem-zijj.onrender.com
- **Backend Health Check:** https://tandem-zijj.onrender.com/api/health

### Deployment Architecture

| Component | Deployment |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | PostgreSQL |
| Real-time messaging | Socket.IO |
| Redis adapter | Render Key Value |

### Deployment Notes

- Frontend and backend are deployed separately.
- Cross-origin requests use credential-enabled CORS.
- Authentication uses secure, HttpOnly session cookies.
- Database migrations are applied during backend startup.
- Environment variables are configured through deployment platform settings.

**Note:** The free backend hosting tier may take a little time to wake up after inactivity.
