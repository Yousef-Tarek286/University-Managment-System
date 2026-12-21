# 3. Sequence Diagram — Rate-Limited Login & Audit Logging

Illustrates brute-force protection (`loginLimiter`), `bcrypt` password verification, `AuditLog` tracking, and JWT issuance.

```mermaid
sequenceDiagram
  actor User
  participant FE as React Frontend
  participant RL as Rate Limiter
  participant API as Express Auth Route
  participant DB as PostgreSQL (Prisma)

  User->>FE: Submit email & password
  FE->>RL: POST /api/auth/login
  alt Limit exceeded (>10 requests)
    RL-->>FE: 429 Too many login attempts
  else Within limit
    RL->>API: Forward request
    API->>DB: Find user by email
    alt Invalid credentials or inactive user
      API->>DB: Insert AuditLog (LOGIN_FAILED)
      API-->>FE: 401 / 403 Error
    else Valid credentials
      API->>API: Verify bcrypt hash & sign JWT
      API->>DB: Insert AuditLog (LOGIN)
      API-->>FE: 200 OK (JWT token + user profile)
    end
  end
```

← [Back to Diagram Index](README.md)
