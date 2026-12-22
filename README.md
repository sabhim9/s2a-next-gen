# S2A Next Gen

**Academic | Research | AI Solutions | Virtual Labs**

Education platform for internships, project-based learning, virtual labs, and QR-verifiable certificates.

---

## Verified Tech Stack Compatibility

Verified live in Python 3.14.8 virtual environment (`backend/.venv`):

| Component | Installed Version | Notes |
| :--- | :--- | :--- |
| Python | 3.14.8 | Officially supported by Django 6.0+ |
| Django | 6.0.11 | |
| `django-mongodb-backend` | 6.0.4 | Official MongoDB Django backend; matches Django 6.0.x |
| PyMongo | 4.20.3 | Native `cp314` wheel |
| Django REST Framework | 3.18.3 | Configured with ObjectId-safe serialization |
| `djangorestframework-simplejwt` | 5.5.1 | With MongoDB-native `RevokedToken` store |
| `django-cors-headers` | 4.9.0 | Explicit origin allow-list |
| React + Vite | 19.1 + 6.4.6 | Tailwind CSS 3.4 + React Router 7 |

> All project and Django contrib models (`admin`, `auth`, `contenttypes`, `accounts`, `platform`) use `django_mongodb_backend.fields.ObjectIdAutoField` as primary key. Custom contrib migration namespaces are configured under `backend/mongo_migrations/`.

---

## Phase 1 Scope (Completed)

- Monorepo project structure (`backend/`, `frontend/`, `docker-compose.yml`)
- Official MongoDB–Django integration verified via automated compatibility tests
- Complete MongoDB domain data models for Phases 1–6:
  - **Accounts & RBAC:** `User`, `UserProfile`, `RevokedToken`, `AuditLog`
  - **Platform Domain:** `InternshipProgram`, `InternshipApplication`, `Task`, `TaskSubmission`, `SubmissionEvaluation`, `Certificate`, `ProjectTeam`, `VirtualLab`, `AIAssistantSession`
- JWT Authentication with refresh-token rotation & MongoDB-native revocation on logout
- Role-Based Access Control (`student`, `mentor`, `administrator`) enforced server-side
- Self-registration strictly locked to `student` role server-side
- Strict file upload validator (size limit, extension whitelist, MIME match, magic-byte check, path-traversal filename sanitization)
- Responsive, accessible React frontend with S2A Next Gen design system (`#071A4A` navy, `#D4A62A` gold, `#06B6D4` cyan accent, `#17213C` ink text)
- Working pages: Home (with live `/api/v1/health/` check), Login, Register, Role-aware Dashboard, Profile & Password Change, Admin Users & RBAC / Audit Logs Console, 403 Unauthorized, 404 Not Found

---

## Quick Start (Local Development)

### 1. Start MongoDB
Using Docker:
```bash
cd s2a-next-gen
docker compose up -d mongodb
```
Or point `MONGODB_URI` in `backend/.env` to your MongoDB Atlas cluster or local `mongod`.

### 2. Configure & Run Backend (Django + DRF)
```powershell
cd s2a-next-gen\backend
Copy-Item .env.example .env
# Edit .env with a strong DJANGO_SECRET_KEY and your MONGODB_URI

.\.venv\Scripts\python.exe manage.py makemigrations accounts platform
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_admin   # uses SEED_ADMIN_EMAIL & SEED_ADMIN_PASSWORD
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8010
```

### 3. Configure & Run Frontend (React + Vite)
```powershell
cd s2a-next-gen\frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173`. Vite proxies `/api` and `/media` to `http://127.0.0.1:8010`.

---

## Running Tests

### Unit, Security, RBAC & Compatibility Tests (no live MongoDB required)
```powershell
cd s2a-next-gen\backend
$env:DJANGO_SETTINGS_MODULE = "config.settings.test"
.\.venv\Scripts\python.exe manage.py test tests.test_config_and_compatibility tests.test_security_and_rbac --verbosity=2
```

### Live MongoDB End-to-End Integration Tests
With MongoDB running:
```powershell
cd s2a-next-gen\backend
$env:DJANGO_SETTINGS_MODULE = "config.settings.test"
.\.venv\Scripts\python.exe manage.py test tests.test_api_mongo_integration --verbosity=2
```

### Frontend Production Build Check
```powershell
cd s2a-next-gen\frontend
npm.cmd run build
```

---

## API Endpoints (Phase 1)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health/` | Public | API + MongoDB readiness & stack versions |
| `POST` | `/api/v1/auth/register/` | Public | Student registration (role locked to `student`) |
| `POST` | `/api/v1/auth/login/` | Public | Obtain JWT access + refresh pair |
| `POST` | `/api/v1/auth/refresh/` | Public | Rotate refresh token via `RevokedToken` |
| `POST` | `/api/v1/auth/logout/` | Authenticated | Revoke own refresh token |
| `GET/PATCH` | `/api/v1/auth/me/` | Authenticated | Retrieve / update own profile |
| `POST` | `/api/v1/auth/change-password/` | Authenticated | Change own password |
| `GET` | `/api/v1/dashboard/summary/` | Authenticated | Role-scoped overview & metrics |
| `GET` | `/api/v1/mentor/students/` | Mentor / Admin | Active student roster |
| `GET` | `/api/v1/admin/users/` | Admin only | Search/filter paginated user directory |
| `GET/PATCH` | `/api/v1/admin/users/<id>/` | Admin only | Update role or active status (self-lockout blocked) |
| `GET` | `/api/v1/admin/audit-logs/` | Admin only | Immutable security & RBAC audit log |
| `GET` | `/api/v1/programs/` | Public | Browse open internship tracks (`?pillar=`, `?q=`) |
| `GET` | `/api/v1/programs/<slug>/` | Public | Program detail page + user application status |
| `GET` | `/api/v1/applications/track/<code>/` | Public | Privacy-safe status tracker (initials + timeline, no PII) |
| `POST` | `/api/v1/applications/` | Student only | Submit application with validated resume upload |
| `GET` | `/api/v1/applications/mine/` | Student only | Student's submitted applications & notes |
| `POST` | `/api/v1/applications/mine/<id>/withdraw/` | Student only | Withdraw submitted/under-review application |
| `GET` | `/api/v1/mentor/applications/` | Mentor / Admin | Approved applications assigned to mentor |
| `GET/POST` | `/api/v1/admin/programs/` | Admin only | List all / create internship programs |
| `GET/PATCH/DELETE` | `/api/v1/admin/programs/<id>/` | Admin only | Update status or delete unused program |
| `GET` | `/api/v1/admin/mentors/` | Admin only | List active mentors for assignment |
| `GET` | `/api/v1/admin/applications/` | Admin only | Filterable review queue |
| `GET/PATCH` | `/api/v1/admin/applications/<id>/` | Admin only | Transition status, notes & mentor assignment |

> Seed 4 flagship programs (Academic, Research, AI Solutions, Virtual Labs) after MongoDB migrations:
> ```powershell
> .\.venv\Scripts\python.exe manage.py seed_programs
> ```
