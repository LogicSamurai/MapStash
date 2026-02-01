# Mapstash Enterprise - Features Guide

## 🚀 Enterprise-Grade Data Integration Platform

Mapstash is now a production-ready, enterprise-grade data integration platform with advanced features for scalability, security, and real-time monitoring.

---

## ⚡ Performance Features

### 1. Redis Caching Layer
**Location:** `src/server/services/cache.service.ts`

**Features:**
- Automatic Redis connection with exponential backoff retry
- Fallback to local in-memory cache if Redis is unavailable
- Cache-aside pattern for optimal performance
- Pattern-based cache invalidation
- TTL support with automatic expiration

**Usage:**
```typescript
import { getCacheService } from '@/server/services/cache.service';

const cache = getCacheService();

// Get or set with factory function
const data = await cache.getOrSet(
  'pipeline:123:schema',
  async () => await fetchSchema(),
  3600 // 1 hour TTL
);

// Invalidate by pattern
await cache.invalidatePattern('pipeline:123:*');
```

### 2. Database Optimization
**Features:**
- Comprehensive indexing on all foreign keys and frequently queried fields
- Connection pooling via Prisma
- Batch processing (100 records per batch)
- Prepared statements with parameter binding

**Indexes Added:**
- `pipeline_runs` on `pipeline_id`, `status`, `started_at`
- `field_mappings` on `pipeline_id`, `sourceTable`
- `sessions` on `token`, `user_id`, `expires_at`
- `audit_logs` on `user_id`, `timestamp`

---

## 🔐 Security & Authentication

### 1. Multi-Method Authentication
**Location:** `src/server/services/authentication.service.ts`

**Supported Methods:**
- **Password-based:** PBKDF2 with 100,000 iterations, 64-byte hash
- **API Keys:** SHA-256 hashed keys with prefix identification
- **Session Tokens:** HTTP-only cookies with 7-day expiry

**API Endpoints:**
```bash
# Register user
POST /api/auth/register
{ "email": "user@example.com", "password": "securepass", "name": "John Doe" }

# Login
POST /api/auth/login
{ "email": "user@example.com", "password": "securepass" }

# Get current user
GET /api/auth/me
Header: Cookie: session_token=<token>

# Create API key
POST /api/auth/api-keys
{ "name": "Production Key", "scopes": ["read", "write"] }
# Returns: mapstk_xxxxx... (save this!)

# List API keys
GET /api/auth/api-keys

# Delete API key
DELETE /api/auth/api-keys/:id
```

### 2. Rate Limiting
**Location:** `src/server/middleware/auth.middleware.ts`

**Features:**
- In-memory rate limiting (100 requests/minute default)
- Per-user and per-IP tracking
- Proper 429 responses with `Retry-After` header
- Configurable limits per endpoint

**Usage:**
```typescript
import { RateLimitMiddleware } from '@/server/middleware/auth.middleware';

// In your route handler
const rateLimitResponse = await RateLimitMiddleware.rateLimit(
  request,
  100,  // limit
  60000 // window in ms
);
if (rateLimitResponse) return rateLimitResponse;
```

### 3. Role-Based Access Control (RBAC)
**Roles:**
- **ADMIN:** Full access to all resources
- **USER:** Can create and manage own pipelines
- **READ_ONLY:** Read-only access to dashboards

**Usage:**
```typescript
import { AuthMiddleware } from '@/server/middleware/auth.middleware';

// Require authentication
const authResponse = await AuthMiddleware.requireAuth(request);
if (authResponse) return authResponse;

// Require specific role
const roleResponse = await AuthMiddleware.requireRole(request, ['ADMIN']);
if (roleResponse) return roleResponse;
```

---

## 📊 Pipeline Execution Features

### 1. Multiple Write Modes
**Location:** `src/app/api/pipelines/[pipelineId]/run/route.ts`

**Supported Modes:**
- **INSERT:** Insert new records only (fail on duplicates)
- **UPDATE:** Update existing records based on key column
- **UPSERT:** Insert new or update existing (PostgreSQL: `ON CONFLICT`, MySQL: `ON DUPLICATE KEY`)
- **REPLACE:** Truncate table and insert fresh data

**Usage:**
```bash
PUT /api/pipelines/:id
{ "writeMode": "UPSERT" }
```

### 2. Intelligent Retry Logic
**Features:**
- Configurable max retries (default: 3)
- Exponential backoff with configurable multiplier
- Smart error detection:
  - ✅ Retryable: timeouts, deadlocks, connection errors
  - ❌ Non-retryable: constraint violations, syntax errors
- Per-record retry with detailed tracking

**Configuration:**
```json
{
  "batchConfig": {
    "maxRetries": 3,
    "retryDelayMs": 1000,
    "retryBackoffMultiplier": 2
  }
}
```

### 3. Pre-Run Validation
**Location:** `src/server/services/pipeline-validation.service.ts`

**Validations:**
- ✅ Source/target connection health
- ✅ Table existence and accessibility
- ✅ Field mapping completeness
- ✅ Transformation rule validity
- ✅ Write mode requirements
- ✅ Related table configurations

**Usage:**
```bash
POST /api/pipelines/:id/validate
```

**Response:**
```json
{
  "success": true,
  "valid": true,
  "summary": "Validation passed with 2 warnings",
  "errors": [],
  "warnings": [
    {
      "code": "SOURCE_TABLE_EMPTY",
      "message": "Source table is empty",
      "suggestion": "Verify data exists"
    }
  ]
}
```

---

## ⏰ Pipeline Scheduling

**Location:** `src/server/services/pipeline-scheduler.service.ts`

**Features:**
- Cron-based scheduling
- Interval-based scheduling
- Automatic rescheduling after execution
- Manual trigger support

**API Endpoints:**
```bash
# Get schedule
GET /api/pipelines/:id/schedule

# Set schedule (cron)
PUT /api/pipelines/:id/schedule
{
  "cron": "0 * * * *",  # Every hour
  "enabled": true
}

# Set schedule (interval)
PUT /api/pipelines/:id/schedule
{
  "intervalMinutes": 30,
  "enabled": true
}

# Remove schedule
DELETE /api/pipelines/:id/schedule

# Manual trigger
POST /api/pipelines/:id/trigger

# Get scheduler status
GET /api/scheduler/status
```

**Cron Examples:**
- `"0 * * * *"` - Every hour
- `"0 0 * * *"` - Every day at midnight
- `"*/30 * * * *"` - Every 30 minutes
- `"0 12 * * *"` - Every day at noon

---

## 🔌 Real-Time Updates (WebSocket)

**Location:** `src/server/services/websocket.service.ts`

**Features:**
- Real-time pipeline execution updates
- Live schema change notifications
- System-wide alerts broadcasting
- Channel-based subscriptions
- Automatic heartbeat & connection cleanup

**Channels:**
- `pipeline:{pipelineId}` - Pipeline execution updates
- `schema:{connectionId}` - Schema change notifications
- `alerts` - System-wide alerts

**Client Usage:**
```javascript
const ws = new WebSocket('ws://localhost:3000/ws?channel=pipeline:123');

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Update:', data);
};

// Subscribe to additional channels
ws.send(JSON.stringify({
  type: 'subscribe',
  channels: ['alerts', 'schema:456']
}));
```

**Server Broadcasting:**
```typescript
import { getWebSocketService } from '@/server/services/websocket.service';

const ws = getWebSocketService();

// Broadcast pipeline update
ws.broadcastPipelineUpdate(pipelineId, {
  status: 'RUNNING',
  progress: 45,
  recordsProcessed: 4500,
  recordsFailed: 2
});

// Broadcast alert
ws.broadcastAlert({
  level: 'warning',
  title: 'High CPU Usage',
  message: 'CPU usage exceeded 80%'
});
```

---

## 🎨 Interactive UI Components

### 1. Interactive Schema Canvas
**Location:** `src/components/schema/interactive-schema-canvas.tsx`

**Features:**
- Visual table layouts with drag-and-drop
- Foreign key relationship visualization
- Pan and zoom (50% - 200%)
- Search tables and columns
- Export schema as image/JSON
- Real-time updates via WebSocket

**Usage:**
```tsx
<InteractiveSchemaCanvas
  tables={tables}
  relationships={relationships}
  onTableClick={(tableName) => console.log('Selected:', tableName)}
  onColumnClick={(table, column) => console.log('Selected:', table, column)}
  refreshable
  onRefresh={async () => await fetchSchema()}
/>
```

### 2. Visual Pipeline Builder
**Location:** `src/components/pipelines/visual-pipeline-builder.tsx`

**Features:**
- Multi-step wizard with progress indicator
- Visual field mapping canvas
- Auto-match with intelligent field name matching
- Drag-and-drop field connections
- Transformation builder dialog
- Live preview of mappings

**Steps:**
1. Select Source → 2. Select Target → 3. Map Fields → 4. Transform → 5. Review

### 3. Real-Time Data Preview
**Location:** `src/components/pipelines/real-time-data-preview.tsx`

**Features:**
- Live data stream with auto-refresh
- Source vs Transformed view
- Real-time filtering and sorting
- Failed records tracking
- Export to JSON
- Highlight new records with animation

**Usage:**
```tsx
<RealTimeDataPreview
  pipelineId="pipeline-123"
  sourceData={sourceData}
  transformedData={transformedData}
  isRunning={true}
  recordsProcessed={4500}
  recordsFailed={2}
  onRefresh={() => fetchPreview()}
/>
```

### 4. Performance Dashboard
**Location:** `src/components/monitoring/performance-dashboard.tsx`

**Metrics Displayed:**
- Active pipelines count
- Success rate with trend
- Average execution duration
- Total records processed
- CPU/Memory/Disk usage
- Network throughput
- Pipeline status distribution
- Real-time alerts

**Features:**
- Live mode with real-time updates
- Historical time range selection (1h, 24h, 7d, 30d)
- Animated charts and progress bars
- Color-coded status indicators
- Responsive grid layout

---

## 📈 Monitoring & Observability

### 1. Audit Logging
Automatic tracking of:
- User authentication events
- Pipeline creation/modification
- Configuration changes
- Failed operations

**Schema:**
```prisma
model AuditLog {
  userId        String?
  action        String
  entityType    String
  entityId      String
  changes       Json?
  ipAddress     String?
  userAgent     String?
  timestamp     DateTime @default(now())
}
```

### 2. Pipeline Execution Tracking
**Tracked Metrics:**
- `recordsRead` - Total records fetched
- `recordsWritten` - Successfully written
- `recordsFailed` - Failed insertions
- `durationMs` - Execution time
- `failedRecords` - Sample of failed records (max 50)
- `errorMessage` - Error details

### 3. System Health Endpoints
```bash
GET /api/health        # Basic health check
GET /api/scheduler/status  # Scheduler status
GET /api/metrics       # System metrics
```

---

## 🔧 Configuration

### Environment Variables
```bash
# Database
DATABASE_URL="postgresql://user:pass@localhost:5432/mapstash"

# Redis (optional, falls back to local cache)
REDIS_URL="redis://localhost:6379"

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NODE_ENV="production"

# Encryption (generated automatically if not set)
ENCRYPTION_KEY="your-256-bit-hex-key"
```

### Database Migration
```bash
# Push schema to database (development)
npx prisma db push

# Deploy migrations (production)
npx prisma migrate deploy

# Create migration
npx prisma migrate dev --name migration_name
```

---

## 🚀 Deployment

### Docker Deployment
```bash
# Build and start all services
docker-compose up -d

# Services included:
# - mapstash-app (Next.js app)
# - db (PostgreSQL)
# - redis (Redis cache)
# - logstash (optional, for advanced pipelines)
```

### Production Checklist
- [ ] Set `NODE_ENV=production`
- [ ] Configure strong `ENCRYPTION_KEY`
- [ ] Enable HTTPS with SSL certificates
- [ ] Set up PostgreSQL backups
- [ ] Configure Redis persistence
- [ ] Enable audit logging
- [ ] Set up monitoring alerts
- [ ] Configure rate limits
- [ ] Review and update CORS settings
- [ ] Create admin user account

---

## 📚 API Examples

### Create a Pipeline with UPSERT
```bash
POST /api/pipelines
{
  "name": "Customer Sync",
  "sourceConnectionId": "conn-123",
  "sourceSchema": "public",
  "sourceTable": "customers",
  "targetConnectionId": "conn-456",
  "targetSchema": "public",
  "targetTable": "customers_dim",
  "writeMode": "UPSERT",
  "schedule": {
    "cron": "0 * * * *",
    "enabled": true
  },
  "batchConfig": {
    "maxRetries": 3,
    "retryDelayMs": 1000,
    "retryBackoffMultiplier": 2
  }
}
```

### Run Pipeline with Validation
```bash
# First validate
POST /api/pipelines/pipeline-123/validate

# Then run if valid
POST /api/pipelines/pipeline-123/run
```

### Get Real-Time Updates
```javascript
const ws = new WebSocket('ws://localhost:3000/ws?channel=pipeline:123');

ws.onmessage = (event) => {
  const { type, status, progress, recordsProcessed } = JSON.parse(event.data);

  if (type === 'pipeline_update') {
    console.log(`Pipeline ${status}: ${progress}% complete, ${recordsProcessed} records`);
  }
};
```

---

## 🎯 Best Practices

### Performance
1. **Enable Redis caching** for schema introspection
2. **Use batch processing** (default: 100 records)
3. **Schedule large pipelines** during off-peak hours
4. **Monitor resource usage** via dashboard
5. **Use UPSERT instead of REPLACE** when possible

### Security
1. **Use API keys** for programmatic access
2. **Rotate credentials** regularly
3. **Enable rate limiting** on public endpoints
4. **Audit logs** for compliance
5. **Use HTTPS** in production

### Reliability
1. **Enable retry logic** for transient errors
2. **Validate before running** pipelines
3. **Monitor failed records** regularly
4. **Set up alerts** for pipeline failures
5. **Test with dry run** first

---

## 🆘 Troubleshooting

### Pipeline Failing
1. Check validation: `POST /api/pipelines/:id/validate`
2. Review failed records: `GET /api/pipelines/:id/runs/:runId/failed-records`
3. Check connection health: `POST /api/connections/:id/test`
4. Verify write mode requirements

### Performance Issues
1. Check dashboard for resource usage
2. Enable Redis caching
3. Reduce batch size if memory constrained
4. Use indexes on target tables

### Authentication Issues
1. Verify API key format: `mapstk_...`
2. Check session token expiration
3. Ensure user account is `isActive: true`
4. Review rate limit headers

---

## 📞 Support

For enterprise support, custom features, or consulting:
- GitHub Issues: https://github.com/SyntaxSamurai/Mapstash/issues
- Documentation: https://github.com/SyntaxSamurai/Mapstash/wiki

---

**Built with enterprise-grade technologies:**
- Next.js 15 + React 18
- Prisma ORM
- PostgreSQL + Redis
- WebSocket (real-time)
- Framer Motion (animations)
- TypeScript (strict mode)

**License:** MIT (Open Source)
