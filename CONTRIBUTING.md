# Contributing Guide

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) (with Docker Compose), **or**
- [Node.js v26+](https://nodejs.org/) if developing without Docker

## Local Development

The Docker setup provisions both the development container (`app`) and the local MySQL database service (`mysql`).

### 1. Build the container

```bash
docker compose build
```

### 2. Start the containers

```bash
docker compose up -d
```

### 3. Enter the development container

```bash
docker exec -it app sh
```

### 4. Stop the containers

```bash
docker compose down
```

### 5. Reset the database volume (Optional)

To completely wipe the local MySQL database volume and start fresh:

```bash
docker compose down -v
```

## Alternative: Running Locally (Without Docker)

If you prefer not to use Docker, install [Node.js](https://nodejs.org/) (which includes `npm`) locally.

You can then run commands directly in your terminal instead of entering the container.

## Running Frontend

Inside the container:

### 1. Navigate to the frontend directory

```bash
cd frontend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

App will be available at `http://localhost:3000`.

### 4. Lint code

```bash
npm run lint
```

## Running Backend

Inside the container:

### 1. Navigate to the backend directory

```bash
cd backend
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and populate the values:

```bash
cp .env.example .env
```

### 3. Install dependencies

```bash
npm install
```

### 4. Database migrations

When running against the local database container:
```bash
# Apply all pending migrations
npm run db:migrate:all

# Or apply a single migration at a time
npm run db:migrate

# Rollback a single migration
npm run db:rollback

# Scaffold a new migration file
npm run db:new-migration -- <migration_name>
```

### 5. Start the development server

```bash
npm run dev
```

API will be available at `http://localhost:3001`.

### 6. Lint code

```bash
npm run lint
```

## Installing JavaScript Packages

Search for packages on [npm](https://www.npmjs.com/).

Inside the container, run:

```bash
npm install <package-name>
```

> **Note:** Always commit both `package.json` and `package-lock.json` when adding or updating packages.