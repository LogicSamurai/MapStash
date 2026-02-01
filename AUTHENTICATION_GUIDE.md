# 🔐 Authentication Guide for Mapstash

## Quick Overview

Mapstash now has **complete authentication** with multiple methods:

1. **Password-based** - For UI access (login/register forms)
2. **API Keys** - For programmatic access (curl, Postman, scripts)
3. **Session Tokens** - For browser-based UI

---

## 🎯 How to Create Your Admin Account

### Option 1: Using the Web UI (Recommended)

1. **Visit the login page:**
   ```
   http://localhost:3000/login
   ```

2. **Register a new account:**
   - Click the "Register" tab
   - Enter your name, email, and password (min 8 characters)
   - Click "Create Account"

3. **Login with your credentials:**
   - Your account will have the **ADMIN** role (first user is admin)
   - You'll be redirected to the main app

4. **Generate API keys:**
   - Go to **Settings → API Keys**
   - Enter a name (e.g., "Production Key")
   - Click "Generate Key"
   - **IMPORTANT:** Copy the key immediately - you won't see it again!
   - Format: `mapstk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`

### Option 2: Using the API (For Developers)

```bash
# Register admin user via API
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@mapstash.dev",
    "password": "your_secure_password",
    "name": "Admin User"
  }'

# Response:
# {
#   "success": true,
#   "user": { ... },
#   "message": "User created successfully"
# }
```

---

## 📊 Authentication Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    AUTHENTICATION FLOW                          │
└─────────────────────────────────────────────────────────────────┘

 1. FIRST TIME SETUP
    ┌────────────────┐
    │  REGISTER USER  │ → /login page or /api/auth/register
    │                 │
    │ - Name         │
    │ - Email        │
    │ - Password     │
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  STORED IN DB   │ → User table (PBKDF2 hashed)
    │  Role: ADMIN    │
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  AUTO-LOGIN     │ → Or login with credentials
    └────────────────┘


 2. UI ACCESS (Browser)
    ┌────────────────┐
    │  VISIT /LOGIN   │
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  ENTER CREDENTIALS
    │  Email + Password│
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  VALIDATE      │ → Server checks PBKDF2 hash
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  CREATE SESSION │ → HTTP-only cookie (7 days)
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  REDIRECT TO /  │ → Authenticated access
    └────────────────┘


 3. API ACCESS (Programmatic)
    ┌────────────────┐
    │  GO TO SETTINGS │ → /settings
    │                 │
    │  API Keys Tab   │
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  GENERATE KEY   │ → Click "Generate Key"
    │                 │
    │  Enter name     │
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  COPY KEY       │ → mapstk_xxxxx...
    │  (SAVE NOW!)    │
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  USE IN REQUESTS│ → Authorization: Bearer mapstk_xxxxx...
    └────────────────┘


 4. SUBSEQUENT REQUESTS
    ┌────────────────┐
    │  UI REQUESTS    │ → Cookie sent automatically
    │                 │
    │  Browser → API  │ → session_token cookie
    └────────────────┘

    ┌────────────────┐
    │  API REQUESTS   │ → Include header
    │                 │
    │  curl/Postman   │ → Authorization: Bearer mapstk_xxxxx...
    └────────────────┘
```

---

## 🚀 Quick Start Steps

### Step 1: Start the App
```bash
npm run dev
```

### Step 2: Register Your Account
1. Go to: http://localhost:3000/login
2. Click "Register" tab
3. Fill in:
   - **Name**: Admin User
   - **Email**: admin@mapstash.dev
   - **Password**: your_secure_password (min 8 chars)
4. Click "Create Account"

### Step 3: You're In!
- You'll be automatically logged in
- Your account has **ADMIN** role
- You can now create pipelines, connections, etc.

### Step 4: Generate API Key (Optional)
1. Go to: http://localhost:3000/settings
2. Click "API Keys" tab
3. Enter name: "Production Key"
4. Click "Generate Key"
5. **Copy the key NOW** - you won't see it again!

### Step 5: Use API Key
```bash
# Get all pipelines
curl -X GET http://localhost:3000/api/pipelines \
  -H "Authorization: Bearer mapstk_your_key_here"

# Run a pipeline
curl -X POST http://localhost:3000/api/pipelines/pipeline_id/run \
  -H "Authorization: Bearer mapstk_your_key_here"
```

---

## 📁 Files Created

1. **`/login`** - Login and registration page
   - Beautiful gradient UI
   - Login and Register tabs
   - Error handling
   - Auto-redirect after login

2. **`/settings`** - Settings page (updated)
   - Profile tab: User info and role
   - API Keys tab: Create, list, delete keys
   - General tab: App settings

3. **API Endpoints** - Already created
   - `/api/auth/login` - User login
   - `/api/auth/register` - User registration
   - `/api/auth/logout` - User logout
   - `/api/auth/me` - Get current user
   - `/api/auth/api-keys` - Manage API keys

---

## 🔑 Security Features

### Password Storage
- **Algorithm**: PBKDF2 (Password-Based Key Derivation Function 2)
- **Iterations**: 100,000 rounds
- **Hash**: SHA-256, 64 bytes
- **Salt**: Unique per-user salt
- **Security**: Resistant to brute force and rainbow table attacks

### API Key Storage
- **Format**: `mapstk_` + 32 random characters
- **Hash**: SHA-256 hash stored in database
- **Prefix**: First 15 characters shown in UI
- **Scope**: Read/Write permissions

### Session Tokens
- **Format**: 64 random characters (hex)
- **Storage**: HTTP-only cookie (secure from XSS)
- **Expiry**: 7 days
- **Auto-cleanup**: Expired sessions deleted automatically

---

## 🎨 UI Features

### Login Page
- Gradient background with animated pattern
- Tab-based Login/Register forms
- Real-time validation
- Loading states
- Error messages
- Setup instructions

### Settings Page
- Profile info with role badge
- API key management
- One-click copy to clipboard
- Confirmation dialogs
- Toast notifications
- Usage instructions

---

## 📊 Role-Based Access Control (RBAC)

### Roles
| Role | Permissions |
|------|-------------|
| **ADMIN** | Full access to everything |
| **USER** | Create and manage own pipelines |
| **READ_ONLY** | View-only access to dashboards |

### How It Works
1. First registered user becomes **ADMIN**
2. All subsequent users are **USER** (unless manually changed)
3. API endpoints check permissions automatically
4. Settings page shows your role

---

## 🧪 Testing Authentication

### Test Login
```bash
# Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"password123","name":"Test"}'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"password123"}'
  -c cookies.txt

# Use session cookie
curl http://localhost:3000/api/auth/me \
  -b cookies.txt
```

### Test API Key
```bash
# Create API key (after login)
curl -X POST http://localhost:3000/api/auth/api-keys \
  -H "Content-Type: application/json" \
  -H "Cookie: session_token=xyz" \
  -d '{"name":"Test Key"}'

# Use API key
curl http://localhost:3000/api/pipelines \
  -H "Authorization: Bearer mapstk_your_key_here"
```

---

## 🆘 Troubleshooting

### "Not authenticated" error
- Make sure you're logged in via `/login`
- Check that cookies are enabled in your browser
- Try logging out and back in

### API key not working
- Verify the key format: `mapstk_xxxxx...`
- Make sure you're using the `Authorization: Bearer` header
- Check that the key is active in Settings → API Keys

### Can't access /settings
- Make sure you're logged in
- Try clearing cookies and logging in again

---

## 🎉 You're All Set!

1. ✅ Authentication system is active
2. ✅ Login page is ready
3. ✅ Settings page is updated
4. ✅ API key generation works

**Next:** Create your account and start building pipelines! 🚀
