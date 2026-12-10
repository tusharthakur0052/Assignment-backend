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

3. Install dependencies and run database migrations:
   ```bash
   npm install
   npm run migration:run
   ```

4. Start the server:
   ```bash
   npm run start:dev
   ```

5. Verify health and Swagger docs:
   ```bash
   curl http://localhost:3001/health
   ```

## Swagger / API Documentation

Once the server is running, interactive API documentation is available at:

- **Swagger UI:** [http://localhost:3001/api/docs](http://localhost:3001/api/docs)
- **OpenAPI JSON:** [http://localhost:3001/api/docs-json](http://localhost:3001/api/docs-json)

## Database Migrations

- Run migrations: `npm run migration:run`
- Revert last migration: `npm run migration:revert`
- Show migration status: `npm run migration:show`

## Report API Examples (Phase 2)

### Create a report (`POST /reports`)

Request:
```bash
curl -X POST http://localhost:3001/reports \
  -H "Content-Type: application/json" \
  -d '{"name":"Users Report","format":"CSV","filters":{"startDate":"2026-01-01","endDate":"2026-12-01"}}'
```

Response (`202 Accepted`):
```json
{
  "id": "25b8cd75-d008-4c44-b8af-6ef51dc0942e",
  "name": "Users Report",
  "format": "CSV",
  "status": "PENDING",
  "message": "Report generation has been queued."
}
```

### List reports (`GET /reports`)

Request:
```bash
curl "http://localhost:3001/reports?page=1&limit=20&status=PENDING&format=CSV"
```

Response (`200 OK`):
```json
{
  "data": [
    {
      "id": "25b8cd75-d008-4c44-b8af-6ef51dc0942e",
      "name": "Users Report",
      "format": "CSV",
      "status": "PENDING",
      "storageType": "LOCAL",
      "filePath": null,
      "fileName": null,
      "mimeType": null,
      "errorMessage": null,
      "retryCount": 0,
      "filters": { "startDate": "2026-01-01", "endDate": "2026-12-01" },
      "createdAt": "2026-12-10T10:31:48.067Z",
      "updatedAt": "2026-12-10T10:31:48.067Z",
      "completedAt": null
    }
  ],
  "meta": {
    "total": 1,
    "page": 1,
    "limit": 20,
    "totalPages": 1
  }
}
```

### Get report details (`GET /reports/:id`)

Request:
```bash
curl http://localhost:3001/reports/25b8cd75-d008-4c44-b8af-6ef51dc0942e
```

Returns `200 OK` with the report metadata, or `404 Not Found` if the ID does not exist.

### Download a report (`GET /reports/:id/download`)

Request:
```bash
curl -i http://localhost:3001/reports/25b8cd75-d008-4c44-b8af-6ef51dc0942e/download
```

- Returns `404 Not Found` if the report does not exist.
- Returns `409 Conflict` if the report status is not `COMPLETED`.
- When `COMPLETED`, returns a temporary Phase 2 placeholder text file (`text/plain`) until Phases 3–5 implement CSV/PDF generation and storage providers.
