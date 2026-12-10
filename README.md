# Assignment-backend

NestJS + TypeScript backend for the Background Report Generation System.

## Prerequisites

- Node.js 20+
- npm 10+
- Docker & Docker Compose

## Local Setup

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL and Redis:
   ```bash
   docker compose up -d
   ```

3. Install dependencies and start the server:
   ```bash
   npm install
   npm run start:dev
   ```

4. Verify health:
   ```bash
   curl http://localhost:3001/health
   ```
