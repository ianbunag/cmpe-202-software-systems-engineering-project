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