# 🔓 Authentication Guide for Open-Source Deployments

## Overview

Mapstash includes **optional authentication** to support both:
- **Multi-user/team environments** (authentication enabled)
- **Personal projects and demos** (authentication disabled)

---

## Quick Decision Tree

```
Are you using Mapstash for:
│
├─ Production/Enterprise? → ENABLE authentication (default)
│  ✅ Multiple users need access
│  ✅ Security and audit required
│  ✅ API keys for CI/CD
│
├─ Team collaboration? → ENABLE authentication (default)
│  ✅ Need to track who did what
│  ✅ Different permission levels
│  ✅ Revocable credentials
│
└─ Personal/Demo project? → DISABLE authentication
   ✅ Only you using it
   ✅ Local development
   ✅ Quick demo/prototype
```

---

## When to DISABLE Authentication

### ✅ Good Scenarios:

1. **Local Development**
   - You're the only developer
   - Running on localhost
   - No security concerns

2. **Personal Projects**
   - Home lab setup
   - Personal data pipelines
   - Not exposed to internet

3. **Demos & Prototypes**
   - Quick product demo
   - Proof of concept
   - Temporary testing environment

4. **Internal Tools (Trusted Network)**
   - Small team on VPN
   - Trusted office network
   - When other security layers exist (firewall, VPN)

### ⚠️ When to NEVER Disable:

1. **Production deployments**
2. **Public internet access**
3. **Multi-user environments**
4. **Compliance requirements (GDPR, SOC2, etc.)**
5. **Customer data processing**

---

## How to Disable Authentication

### Step 1: Update Environment Variable

In your `.env` file:

```bash
# DISABLE AUTHENTICATION (only for personal use!)
DISABLE_AUTHENTICATION="true"
```

### Step 2: Restart the Application

```bash
npm run dev
# or
npm run build && npm start
```

### What Happens When Disabled:

✅ **No login required** - Direct access to all features
✅ **No API keys needed** - All endpoints work without authentication
✅ **Default admin user** - System acts as single admin user
✅ **No rate limiting by user** - Only IP-based rate limiting applies

⚠️ **Security implications**:
- Anyone with network access can do everything
- No audit trail of user actions
- No way to revoke access
- All users have full admin permissions

---

## Security Comparison

| Feature | Auth ENABLED | Auth DISABLED |
|---------|--------------|---------------|
| **Login Required** | ✅ Yes | ❌ No |
| **Multiple Users** | ✅ Supported | ❌ Single user only |
| **Role-Based Access** | ✅ Admin, User, ReadOnly | ❌ Admin only |
| **API Keys** | ✅ Supported | ❌ Not needed |
| **Audit Trail** | ✅ Who did what | ❌ No tracking |
| **Rate Limiting** | ✅ Per-user + IP | ⚠️ IP only |
| **Session Management** | ✅ HTTP-only cookies | ❌ N/A |
| **Credential Rotation** | ✅ Supported | ❌ N/A |
| **Best For** | Production, Teams | Personal, Demo |

---

## Production Deployment (Recommended Settings)

```bash
# .env for production
DISABLE_AUTHENTICATION="false"  # Always FALSE in production!

# Use strong unique values
ENCRYPTION_KEY="<generate with: openssl rand -base64 32>"
DATABASE_URL="<secure production database>"
REDIS_URL="<secure redis instance>"

# Enable rate limiting
RATE_LIMIT_ENABLED="true"
RATE_LIMIT_MAX_REQUESTS="100"
RATE_LIMIT_WINDOW_MS="60000"
```

---

## Personal Project/Demo Settings

```bash
# .env for local demo
DISABLE_AUTHENTICATION="true"

# Database (local or Docker)
DATABASE_URL="postgresql://mapstash:mapstash_dev_password@localhost:15432/mapstash"

# Other settings can use defaults
ENCRYPTION_KEY="demo-key-not-for-production-32-chars!"
REDIS_URL="redis://localhost:16379"
```

---

## Re-enabling Authentication

If you disabled authentication and want to re-enable it:

### 1. Update Environment
```bash
DISABLE_AUTHENTICATION="false"
```

### 2. Create Your Admin Account
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@mapstash.dev",
    "password": "your_secure_password",
    "name": "Admin User"
  }'
```

### 3. Login and Generate API Keys
```bash
# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@mapstash.dev","password":"your_secure_password"}' \
  -c cookies.txt

# Create API key
curl -X POST http://localhost:3000/api/auth/api-keys \
  -H "Content-Type: application/json" \
  -b cookies.txt \
  -d '{"name":"Production Key","scopes":["read","write"]}'
```

---

## FAQ

### Q: Is authentication required for open-source projects?
**A:** No, it's optional. Open-source just means the code is public - you can still use it privately without authentication.

### Q: Will disabling authentication make my app faster?
**A:** Negligible difference. Authentication adds ~5-10ms per request.

### Q: Can I disable auth and enable it later?
**A:** Yes! Just set `DISABLE_AUTHENTICATION="false"` and create your admin account.

### Q: What about API access when auth is disabled?
**A:** All API endpoints work without `Authorization` header when auth is disabled.

### Q: Is the default admin user secure when auth is disabled?
**A:** There's no actual user when auth is disabled - it's just a placeholder. The system bypasses all auth checks entirely.

### Q: Should I disable auth for my startup?
**A:** Probably not, unless it's just you testing. Once you have team members or production data, enable auth.

### Q: What if I forget to re-enable auth before production?
**A:** That's dangerous! Always use environment-specific `.env` files:
- `.env.local` for development (can disable auth)
- `.env.production` for production (MUST enable auth)

---

## Best Practices

### For Open-Source Maintainers:

1. **Default to SECURE** - Keep `DISABLE_AUTHENTICATION="false"` in code
2. **Document clearly** - Explain when it's safe to disable
3. **Environment variables** - Use `.env.example` to show the option
4. **Warning messages** - Add console warnings when auth is disabled

### For Users:

1. **Production = Auth ON** - Never disable in production
2. **Use environment variables** - Don't hardcode settings
3. **Secure your secrets** - Use strong `ENCRYPTION_KEY`
4. **Monitor access logs** - Even in "personal" projects

---

## Example Configurations

### Scenario 1: Solo Developer on Localhost
```bash
# .env
DISABLE_AUTHENTICATION="true"
DATABASE_URL="postgresql://localhost:15432/mapstash"
NODE_ENV="development"
```

### Scenario 2: Small Team on VPN
```bash
# .env
DISABLE_AUTHENTICATION="false"  # Enable for team
DATABASE_URL="postgresql://team-db.internal:5432/mapstash"
RATE_LIMIT_MAX_REQUESTS="1000"  # Higher limit for trusted network
```

### Scenario 3: Public SaaS Deployment
```bash
# .env.production
DISABLE_AUTHENTICATION="false"  # ALWAYS false in production
ENCRYPTION_KEY="<strong random key>"
DATABASE_URL="<production database with SSL>"
REDIS_URL="<production redis>"
RATE_LIMIT_ENABLED="true"
RATE_LIMIT_MAX_REQUESTS="100"
```

---

## Conclusion

✅ **Authentication is OPTIONAL** in Mapstash for flexibility
⚠️ **Default is SECURE** - Auth enabled by default
🔓 **Disable only for** - Personal projects, demos, local development
🔒 **Always enable for** - Production, teams, public access

**Remember**: With great power comes great responsibility. Only disable authentication if you fully understand the security implications!

---

## Need Help?

- 📖 [Full Authentication Guide](./AUTHENTICATION_GUIDE.md)
- 🐛 [Issues](https://github.com/SyntaxSamurai/Mapstash/issues)
- 💬 [Discussions](https://github.com/SyntaxSamurai/Mapstash/discussions)
