# WiFi Support - Backend Architecture

## 1. Overview

This document describes the complete enterprise-grade backend architecture for the WiFi Support application. The system handles admin authentication, client authentication, support request management, session tracking, and comprehensive audit logging.

## 2. Technology Stack

- **Language:** PHP 8.0+
- **Database:** MySQL 8.0+ (InnoDB)
- **Session Management:** PHP native sessions with cookie hardening
- **Security:** CSRF tokens, rate limiting, IP lockout, prepared statements
- **Architecture Pattern:** Procedural PHP with dependency injection, separation of concerns via core classes

## 3. Directory Structure

```
wifi-app-final/
├── api.php                          # Single entry point (router + controllers)
├── config/
│   ├── app.php                      # Centralized configuration (env, security, rate limits)
│   └── database.php                 # Database singleton factory
├── core/
│   ├── Response.php                 # JSON response abstraction
│   ├── Validator.php                # Input validation engine
│   ├── Session.php                  # Session management wrapper
│   └── Paginator.php                # Pagination helper
├── updates/
│   └── security_hardening.sql       # Performance indexes and procedures
├── database.sql                     # Schema definition
├── js/
│   └── auth.js                      # Frontend authentication helpers
├── admin-login.html
├── client-login.html
├── admin-dashboard.html
├── client-dashboard.html
├── index.html
├── track.html
└── contact.html
```

## 4. Configuration Layer (`config/`)

### 4.1 `config/app.php`

Centralized, environment-aware configuration using PHP arrays.

**Key sections:**
- `app`: Application metadata, environment detection, debug flag
- `db`: Connection parameters, charset, timezone
- `session`: Cookie security flags (httponly, secure, samesite), lifetime
- `rate_limits`: Window duration, max requests, per-action overrides
- `auth`: Lockout window, max failures, password policy, bcrypt cost
- `cors`: Allowed origins (comma-separated env var), methods, headers
- `pagination`: Default and max limits
- `security`: CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy

**Design principle:** Zero hardcoded secrets. All values overrideable via environment variables.

### 4.2 `config/database.php`

Singleton database connection factory ensuring single mysqli instance.

**Responsibilities:**
- Load configuration from `app.php`
- Establish mysqli connection with error handling
- Set charset and timezone
- Provide `getInstance()` and `close()` methods

## 5. Core Components (`core/`)

### 5.1 `core/Response.php`

Standardized JSON response envelope.

**Methods:**
- `json(array $data, int $statusCode)`: Raw JSON response
- `success(array $data, int $statusCode)`: `{ success: true, ... }`
- `error(string $message, int $statusCode, array $extra)`: `{ success: false, message, ... }`
- `unauthorized()`, `forbidden()`, `notFound()`, `validationError()`, `serverError()`, `tooManyRequests()`

**Benefit:** Consistent response structure across all endpoints, semantic HTTP status codes.

### 5.2 `core/Validator.php`

Rule-based input validation engine.

**Usage:**
```php
$validator = Validator::make($input, [
    'email' => 'required|email',
    'password' => 'required|min:8',
    'status' => 'in:pending,scheduled,resolved'
]);
if ($validator->validate()) { ... }
```

**Supported rules:** required, email, min, max, in, numeric, url, regex

### 5.3 `core/Session.php`

Session lifecycle wrapper with config-driven security flags.

**Methods:**
- `start(array $config)`: Initialize session with hardened cookie parameters
- `regenerate()`: Prevent session fixation attacks
- `destroy()`: Clean session termination

**Security:** Enforces `httponly`, `secure` (auto-detected HTTPS), `samesite=Strict`.

### 5.4 `core/Paginator.php`

Cursor-based pagination for list endpoints.

**Usage:**
```php
$paginator = Paginator::fromRequest($items, $total, $_GET, 20);
Response::success($paginator->toArray());
```

**Output includes:** current_page, per_page, total, total_pages, has_next, has_prev.

## 6. Database Schema (`database.sql`)

### 6.1 Core Tables

| Table | Purpose |
|-------|---------|
| `users` | Admin accounts (id, username, password_hash) |
| `clients` | Client accounts (id, full_name, email, phone, password_hash) |
| `requests` | Support requests with status enum, lookup token, schedule links |
| `settings` | Key-value system settings (e.g., `owner_available`) |

### 6.2 Security & Tracking Tables

| Table | Purpose |
|-------|---------|
| `sessions` | DB-backed sessions (planned migration from native PHP) |
| `rate_limits` | IP + action throttling with time window |
| `login_attempts` | Brute-force protection tracking failed logins |
| `admin_login_details` | Admin session tracking (login_time, logout_time, IP, user_agent) |
| `client_login_details` | Client session tracking (mirrors admin table) |

### 6.3 Audit & History Tables

| Table | Purpose |
|-------|---------|
| `audit_log` | Comprehensive audit trail (action, entity, user/client, IP, JSON details) |
| `request_status_history` | Request status transitions with changed_by references |
| `admin_log` | Legacy admin actions (being superseded by audit_log) |
| `password_changes` | Admin password change history |
| `admin_dashboard_views` | Saved request views with notes |

### 6.4 Indexes & Performance

- Primary keys on all `id` columns
- Unique keys on `username`, `email`, `lookup_token`, `setting_key`
- Foreign keys with cascade/set-null policies
- Indexes on `status`, `client_id`, `expires_at`, `user_id`, `client_id`
- `updated_at` auto-refresh via `ON UPDATE CURRENT_TIMESTAMP`

## 7. API Layer (`api.php`)

### 7.1 Architecture

**Single entry point** handling all HTTP requests via `?action=` parameter.

**Flow:**
1. Load config, initialize security headers, start session
2. Router `switch($_GET['action'])` dispatches to handler
3. Handler executes business logic, returns JSON
4. All responses exit immediately via `Response::json()`

### 7.2 Middleware Stack (Inline)

Applied per-route via function calls:

- `requireLogin()` / `requireClientLogin()`: Authentication guard
- `validateCsrfToken()`: CSRF protection for state-changing operations
- `checkRateLimit($action)`: IP-based throttling with per-action limits
- `checkLoginLockout($ip)`: Brute-force prevention

### 7.3 Endpoints

#### Admin Authentication
- `admin_login`: POST { username, password }
- `admin_logout`: POST (requires auth)
- `check_admin_session`: GET (returns CSRF token)

#### Client Authentication
- `client_register`: POST { full_name, email, phone, password }
- `client_login`: POST { email, password }
- `client_logout`: POST (requires client auth)
- `check_client_session`: GET (returns CSRF token)

#### Admin Operations
- `toggle_availability`: POST (requires auth + CSRF)
- `get_requests`: GET (requires auth)
- `update_request`: POST (requires auth + CSRF)
- `delete_request`: POST (requires auth + CSRF)

#### Client Operations
- `create_request`: POST (optional client auth)
- `get_my_requests`: GET (requires client auth)
- `get_request_status`: GET (public, token-based)
- `get_availability`: GET (public)

### 7.4 Response Envelope

Standard JSON structure:
```json
{
  "success": true|false,
  "message": "Human readable message",
  "data": { ... }
}
```

Error responses include appropriate HTTP status codes (400, 401, 403, 404, 422, 429, 500).

## 8. Security Architecture

### 8.1 Defense in Depth

1. **Transport:** HTTPS enforced (cookie_secure auto-detected)
2. **Headers:** CSP, X-Frame-Options=DENY, X-Content-Type-Options=nosniff
3. **CORS:** Origin whitelisting (configurable via `CORS_ORIGINS` env var)
4. **Session:** HttpOnly, SameSite=Strict, regeneration on login
5. **CSRF:** Token generated on login, validated on state-changing requests
6. **Authentication:** bcrypt password hashing, session-based for admin/client
7. **Authorization:** Role checks via `requireLogin()` and `requireClientLogin()`
8. **Rate Limiting:** IP-based per-action throttling (configurable windows/limits)
9. **Brute-Force Protection:** IP lockout after 5 failed logins within 15 minutes
10. **Input Validation:** Ad-hoc validation currently, Validator class ready for adoption
11. **SQL Injection Prevention:** 100% prepared statements with bound parameters
12. **Audit Logging:** All authentication, state changes, and deletions logged with IP + user-agent

### 8.2 Login Tracking

Admin and client logins are fully tracked:

**Tables used:**
- `admin_login_details`: Captures admin_id, session_id, IP, user_agent, login_time
- `client_login_details`: Captures client_id, session_id, IP, user_agent, login_time

**Logout handling:** Both tables updated with `logout_time` on explicit logout.

**Data available:**
- Active sessions per user/client
- Concurrent login detection
- Historical login patterns by IP/user-agent
- Session duration calculation

## 9. Data Flow Examples

### 9.1 Admin Login Flow

```
POST /api.php?action=admin_login
  ↓
checkRateLimit('admin_login')
  ↓
Read username/password from JSON body
  ↓
Query users table (prepared statement)
  ↓
password_verify()
  ↓
session_regenerate_id(true) [prevent fixation]
  ↓
Store: $_SESSION['user_id'], $_SESSION['username'], $_SESSION['admin_session_id']
  ↓
INSERT INTO admin_login_details (admin_id, ip_address, session_id, user_agent)
  ↓
generateCsrfToken()
  ↓
logAudit('login', 'user', id, ...)
  ↓
Response::success(['user'=>..., 'csrf_token'=>...])
```

### 9.2 Client Request Creation Flow

```
POST /api.php?action=create_request
  ↓
checkRateLimit('create_request')
  ↓
Optional client auth (if logged in, bind client_id)
  ↓
Validate: name, phone, issue_description required
  ↓
issue_description length check (max 2000)
  ↓
Generate random 64-char lookup_token
  ↓
INSERT INTO requests
  ↓
logAudit('create', 'request', insert_id, ...)
  ↓
Response::success(['request_id'=>..., 'lookup_token'=>...])
```

## 10. Performance & Scalability

### 10.1 Database Optimizations

- InnoDB with foreign key constraints
- Strategic indexes on frequently queried columns
- `utf8mb4` charset for full Unicode support
- `ON UPDATE CURRENT_TIMESTAMP` for automatic `updated_at`
- Cleanup procedures for rate_limits archival

### 10.2 Rate Limit Cleanup

Redundant rate limit records cleaned via:
- `DELETE FROM rate_limits WHERE request_time < NOW() - INTERVAL 7 DAY`
- Executed manually or via cron job

## 11. Deployment & Operations

### 11.1 Initial Setup

```bash
mysql -u root < database.sql
mysql -u root < updates/security_hardening.sql
```

### 11.2 Environment Variables (Optional)

```env
APP_ENV=production
APP_DEBUG=0
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=
CORS_ORIGINS=https://yourdomain.com,https://admin.yourdomain.com
```

### 11.3 Testing Endpoints

```bash
# Admin login
curl -X POST http://localhost/api.php?action=admin_login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"password"}'

# Client login
curl -X POST http://localhost/api.php?action=client_login \
  -H "Content-Type: application/json" \
  -d '{"email":"client@example.com","password":"secret"}'

# Create request
curl -X POST http://localhost/api.php?action=create_request \
  -H "Content-Type: application/json" \
  -d '{"client_name":"John Doe","client_phone":"1234567890","issue_description":"WiFi not working"}'

# Track request
curl "http://localhost/api.php?action=get_request_status&token=abc123"
```

## 12. Frontend Architecture

### 12.1 Pages & Routing

The application uses a multi-page structure with shared components:

| Page | Purpose | Auth Required |
|------|---------|---------------|
| `index.html` | Landing page with hero, features, testimonials, CTA | No |
| `login.html` | Unified login portal (admin/client toggle) | No |
| `admin-login.html` | Admin authentication entry point | No |
| `client-login.html` | Client authentication entry point | No |
| `admin-dashboard.html` | Admin request management dashboard | Yes |
| `client-dashboard.html` | Client support portal with my requests | Yes (client) |
| `services.html` | Service plans and pricing display | No |
| `track.html` | Public request status lookup by token | No |
| `admin.html` | Admin legacy/alternate view | Yes |
| `about.html` | Company information page | No |
| `contact.html` | Contact form and information | No |

### 12.2 Design System (`css/style.css`)

**Tokens via CSS Custom Properties:**
- Dark-first theme with `[data-theme="light"]` override
- Color system: Deep sapphire background + Electric gold accent
- Typography: Inter font family with fluid sizing via `clamp()`
- Spacing: Standardized padding/margins, consistent glass radius
- Shadows: Multi-tier shadow system (`--shadow-sm` to `--shadow-lg`)
- Transitions: Cubic-bezier easing curves for smooth animations

**Key Components:**
- `.navbar` — Sticky, glassmorphism nav with scroll-aware background
- `.btn` — Primary/outline buttons with shimmer hover effect
- `.glass-card` — Reusable glassmorphism container
- `.auth-box` — Login form container with slide-up animation
- `.request-card` — Support request display with expand/collapse
- `.toast-container` — Fixed-position notification stack
- `.modal-overlay` — Centered modal with scale animation
- `.loading-overlay` — Full-screen spinner with backdrop blur
- `.pagination` — Page navigation controls

**States:**
- `.fade-in` / `.fade-in-visible` — Scroll-triggered entrance animations
- `.skeleton` — Loading placeholder shimmer
- `.status-pending` / `.status-scheduled` / `.status-resolved` — Badge variants with pulse animation

**Layout Patterns:**
- `.dash-layout` — Sidebar + main content admin layout
- `.stats-grid` — Responsive statistics cards
- `.testimonials-grid` — Client testimonial cards
- `.features-grid` — Service feature cards
- `.auth-wrapper` — Split-panel authentication layout

### 12.3 JavaScript Modules

**`js/utils.js`** — Shared utilities
- `apiCall(action, method, data)` — Centralized fetch wrapper with CSRF injection
- `showToast(message, type)` — Toast notification display
- `showLoading(message)` / `hideLoading()` — Loading overlay control
- `setCsrfToken(token)` / `getCsrfToken()` — Token management
- `formatDate(date)` / `timeAgo(date)` — Date formatting
- DOM helpers: `createElement`, `escapeHtml`, `debounce`

**`js/auth.js`** — Authentication helpers
- `login(username, password)` — Admin login via `api.php?action=admin_login`
- `clientLogin(email, password)` — Client login via `client_login`
- `logout()` / `clientLogout()` — Session termination
- `checkAdminSession()` / `checkClientSession()` — Session validation
- Auto-stores CSRF token from successful login responses

**`js/nav.js`** — Navigation behavior
- Mobile menu toggle
- Scroll listener for `.navbar.scrolled` state
- Active page detection for nav highlighting
- Smooth page transitions with `.page-transition` overlay

**`js/animations.js`** — Scroll animations
- `initScrollAnimations()` — IntersectionObserver-based fade-in triggers
- `observeElements` — Generic observer for `.fade-in` class
- `initCountUp()` — Animated number counters for stats

**`js/premium.js`** — Enhanced interactions
- Custom cursor DOM creation (`.cursor-dot`, `.cursor-ring`)
- Cursor hover state binding on interactive elements
- Parallax float icons layer (`#floatIconsLayer`)

**`js/dashboard.js`** — Dashboard-specific logic
- Request card expansion/collapse
- Status update handlers with optimistic UI
- Delete confirmation modal logic
- Availability toggle with button state swap

### 12.4 Component Patterns

**Authentication Flow:**
```
Form Submit
  ↓
Validation (HTML5 + JS)
  ↓
Show Loading Overlay
  ↓
apiCall('action', 'POST', payload)
  ↓
Success → Store CSRF → Redirect to dashboard
Failure → Show error toast
```

**Request Card (Admin Dashboard):**
```
Render request row
  ↓
Expand on click → toggle .full-description
  ↓
Status change button → POST update_request
  ↓
Refresh card or show error toast
```

**Toast Notification System:**
```
showToast(msg, type)
  ↓
Create .toast element
  ↓
Append to .toast-container
  ↓
Animate in .toast-visible after 50ms
  ↓
Auto-dismiss after 4s with .toast-hiding
  ↓
Remove from DOM after transition
```

### 12.5 API Integration

**Request pattern via `js/utils.js`:**
```javascript
async function apiCall(action, method = 'GET', data = {}) {
    const url = `api.php?action=${action}`;
    const headers = { 'Content-Type': 'application/json' };
    const csrf = getCsrfToken();
    if (csrf && method !== 'GET') headers['X-CSRF-Token'] = csrf;

    const opts = { method, headers, credentials: 'include' };
    if (method === 'POST' && data) opts.body = JSON.stringify(data);

    const res = await fetch(url, opts);
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw { message: err.message || `HTTP ${res.status}`, status: res.status };
    }
    return res.json();
}
```

### 12.6 Responsive Breakpoints

- Desktop: > 1024px — Full sidebar + multi-column grids
- Tablet: 768px - 1024px — Collapsed nav, 2-column grids
- Mobile: < 768px — Hidden nav links, single column, auth-left panel hidden
- Small mobile: < 480px — Tightened padding, single column stats/testimonials

### 12.7 Performance Optimizations

- Google Fonts with `display=swap` for minimal FOIT
- Lazy scroll animations via IntersectionObserver
- CSS containment on animated elements
- Backdrop-filter only where needed (glass cards)
- Minimal DOM queries via cached selectors where possible
- Debounced resize/scroll handlers
- SVG icons inline to avoid extra requests

## 13. Future Enhancements

- Migrate from native PHP sessions to DB-backed `sessions` table
- Add concurrent session limits per admin/client
- Implement JWT for stateless API access
- Add request validation layer using `Validator` class across all handlers
- Implement pagination for `get_requests` and `get_my_requests`
- Add API versioning (`/v1/api.php`, `/v2/api.php`)
- Introduce service layer to separate business logic from controllers
- Add unit tests for core classes and API handlers
- Implement request logging middleware (request ID, timing)

## 14. Maintenance Notes

- **Audit logs** grow indefinitely; implement rotation policy (e.g., archive after 1 year)
- **Rate limits** table should be pruned weekly via cron
- **Login details** tables can be purged after 90 days if compliance allows
- **Password policy** currently enforces min 8 characters; consider complexity requirements
- **Default admin password** (`password`) must be changed immediately after first login