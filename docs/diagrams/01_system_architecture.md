# 1. System Architecture Diagram

Shows how the live deployed **UniPortal** application connects in production on Microsoft Azure via GitHub Actions CI/CD.

```mermaid
flowchart LR
  subgraph Client["Client Browser"]
    UI["React 19 + TypeScript + Vite SPA"]
  end

  subgraph CI["GitHub Actions CI/CD"]
    GHA["Build, Typecheck, Test & Deploy"]
  end

  subgraph Azure["Microsoft Azure Cloud"]
    APP["Azure App Service\n(Node.js 22 / Express 5 API + Static SPA)"]
    DB[("Azure Database for PostgreSQL\nFlexible Server (Prisma 7)")]
    BLOB[("Azure Blob Storage\n(Course Materials)")]
  end

  UI -- "HTTPS / REST JSON (JWT Bearer)" --> APP
  APP -- "Parameterized SQL (@prisma/adapter-pg)" --> DB
  APP -- "Upload / Download Stream" --> BLOB
  GHA -- "Deploy bundle (ci-cd.yml)" --> APP
```

← [Back to Diagram Index](README.md)
