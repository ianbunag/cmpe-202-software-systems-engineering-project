# Contributing Guide

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) (with Docker Compose)

## Local Development

### 1. Build the container

```bash
docker compose build
```

### 2. Start the container

```bash
docker compose up -d
```

### 3. Enter the container

```bash
docker exec -it app sh
```

### 4. Stop the container

```bash
docker compose down
```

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

## Installing JavaScript Packages

Search for packages on [npm](https://www.npmjs.com/).

Inside the container, run:

```bash
npm install <package-name>
```

> **Note:** Always commit both `package.json` and `package-lock.json` when adding or updating packages.