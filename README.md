# Mapstash - Enterprise No-Code Data Integration Platform

<div align="center">

![Mapstash Banner](https://img.shields.io/badge/Mapstash-Enterprise%20Grade-blue?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-green?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-blue?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge)

**Mapstash enables anyone to connect databases, visually map fields, apply transformations, and sync data in real-time - without writing a single line of code.**

[Features](#-enterprise-features) • [Quick Start](#-quick-start) • [Documentation](#-documentation) • [Demo](#-live-demo)

</div>

---

## ✨ Enterprise Features

### 🚀 Production-Ready Pipeline Execution
- **Multiple Write Modes**: INSERT, UPDATE, UPSERT, REPLACE
- **Intelligent Retry Logic**: Exponential backoff with smart error detection
- **Pre-Run Validation**: Comprehensive checks before execution
- **Batch Processing**: Optimized 100-record batches
- **Real-Time Tracking**: Live progress updates via WebSocket

### 🔐 Enterprise Security (Optional for Open-Source)
- **Multi-Method Authentication**: Password, API Keys, Session Tokens
- **Optional Auth**: Can be disabled for personal projects (see [Open Source Auth Guide](./OPEN_SOURCE_AUTH_GUIDE.md))
- **RBAC**: Role-Based Access Control (Admin, User, Read-Only)
- **Rate Limiting**: Configurable per-IP and per-user limits
- **Audit Logging**: Complete audit trail of all operations
- **Encrypted Credentials**: AES-256-GCM encryption

### ⚡ High Performance
- **Redis Caching Layer**: Automatic caching with fallback
- **Connection Pooling**: Optimized database connections
- **Database Indexes**: Comprehensive indexing strategy
- **Batch Operations**: Efficient bulk processing
- **Smart Retry**: Transient error detection and recovery

### 🎨 Interactive UI Components
- **Visual Schema Canvas**: Interactive database schema visualization
- **Drag-and-Drop Pipeline Builder**: Visual field mapping
- **Real-Time Data Preview**: Live data streaming
- **Performance Dashboard**: System metrics and monitoring
- **Animated Transitions**: Smooth UX with Framer Motion

### ⏰ Advanced Scheduling
- **Cron-Based Scheduling**: Full cron expression support
- **Interval Scheduling**: Simple every-X-minutes setup
- **Manual Triggers**: On-demand pipeline execution
- **Auto-Rescheduling**: Automatic next run calculation

### 🔌 Real-Time Updates (WebSocket)
- **Live Pipeline Updates**: Real-time execution progress
- **Schema Change Notifications**: Instant schema updates
- **System Alerts**: Broadcasting of important events
- **Channel-Based Subscriptions**: Selective updates

### 📊 Monitoring & Observability
- **Performance Dashboard**: CPU, Memory, Disk, Network metrics
- **Pipeline Analytics**: Success rates, durations, record counts
- **Error Tracking**: Detailed failed records with samples
- **Health Endpoints**: System status monitoring

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 15, React 18, TypeScript, Framer Motion |
| **UI Library** | shadcn/ui, Tailwind CSS, Radix UI |
| **Backend** | Next.js API Routes, Prisma ORM |
| **Database** | PostgreSQL 16 (with comprehensive indexes) |
| **Cache** | Redis 7 (with in-memory fallback) |
| **Real-Time** | WebSocket (ws) |
| **Security** | PBKDF2, SHA-256, AES-256-GCM |
| **Validation** | Zod schema validation |

## 🚀 Quick Start

### Prerequisites

- **Node.js** 20+ LTS
- **Docker** & Docker Compose
- **PostgreSQL** 16+ (or use the provided Docker setup)
- **Redis** 7+ (optional, falls back to in-memory cache)

### 1. Clone & Install

```bash
git clone https://github.com/SyntaxSamurai/Mapstash.git
cd Mapstash
npm install
```

### 2. Environment Setup

```bash
cp .env.example .env
# Edit .env with your database credentials
```

**Optional**: For personal projects or local development, you can disable authentication:
```bash
# Add to .env for personal use (NEVER use in production!)
DISABLE_AUTHENTICATION="true"
```
> ⚠️ **Warning**: Only disable authentication for personal projects. See [Open Source Auth Guide](./OPEN_SOURCE_AUTH_GUIDE.md) for details.

### 3. Start Services

```bash
# Start PostgreSQL and Redis
docker-compose up -d

# Push database schema
npx prisma db push

# (Optional) Seed sample data
npm run db:seed
```

### 4. Run Development Server

```bash
npm run dev
```

Visit **http://localhost:3000** to access Mapstash.

### 5. Create Your First Pipeline

1. **Add Source Connection** → MySQL/PostgreSQL/SQL Server
2. **Add Target Connection** → Your data warehouse
3. **Select Tables** → Choose source and target tables
4. **Map Fields** → Visual drag-and-drop mapping
5. **Add Transformations** → One-click data cleaning
6. **Run Pipeline** → Real-time data sync!

## 📚 Documentation

| Documentation | Description |
|--------------|-------------|
| [🌟 Enterprise Features](./ENTERPRISE_FEATURES.md) | Complete guide to enterprise features |
| [🔓 Open Source Auth Guide](./OPEN_SOURCE_AUTH_GUIDE.md) | When to use/disable authentication |
| [🔐 Authentication Guide](./AUTHENTICATION_GUIDE.md) | Setting up users and API keys |
| [📖 API Documentation](./docs/API.md) | REST API endpoints and usage |
| [🔧 Configuration](./docs/CONFIGURATION.md) | Environment variables and settings |
| [🚀 Deployment Guide](./docs/DEPLOYMENT.md) | Production deployment |
| [🐳 Docker Guide](./docs/DOCKER.md) | Container deployment |

## 💡 Usage Examples

### Create a Pipeline with UPSERT

```bash
curl -X POST http://localhost:3000/api/pipelines \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer mapstk_your_api_key" \
  -d '{
    "name": "Customer Sync",
    "sourceConnectionId": "conn_123",
    "sourceSchema": "public",
    "sourceTable": "customers",
    "targetConnectionId": "conn_456",
    "targetSchema": "public",
    "targetTable": "customers_dim",
    "writeMode": "UPSERT",
    "schedule": {
      "cron": "0 * * * *",
      "enabled": true
    }
  }'
```

### Real-Time Updates with WebSocket

```javascript
const ws = new WebSocket('ws://localhost:3000/ws?channel=pipeline:123');

ws.onmessage = (event) => {
  const { type, status, progress, recordsProcessed } = JSON.parse(event.data);
  console.log(`Pipeline ${status}: ${progress}% - ${recordsProcessed} records`);
};
```

### Validate Before Running

```bash
curl -X POST http://localhost:3000/api/pipelines/pipeline_123/validate \
  -H "Authorization: Bearer mapstk_your_api_key"

# Response:
# {
#   "valid": true,
#   "summary": "Validation passed with 1 warning",
#   "errors": [],
#   "warnings": [...]
# }
```

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema changes to database
- `npm run db:migrate` - Create and run migrations
- `npm run db:studio` - Open Prisma Studio
- `npm run db:seed` - Seed database with sample data

### Project Structure

```
mapstash/
├── prisma/
│   └── schema.prisma          # Database schema
├── src/
│   ├── app/                   # Next.js app directory
│   ├── components/            # React components
│   │   └── ui/               # shadcn/ui components
│   ├── lib/                  # Utilities
│   └── server/               # Backend logic
│       ├── api/routers/      # tRPC routers
│       ├── services/         # Business logic
│       └── lib/              # Server utilities
├── pipelines/                # Generated Logstash configs
└── logstash/                 # Logstash configuration
```

## Architecture

Mapstash follows a 3-tier architecture:

1. **Frontend Layer** - Next.js with React and shadcn/ui
2. **API Layer** - Next.js API Routes with tRPC
3. **Business Logic** - Modular services for connections, pipelines, and execution

### Key Services

- `ConnectionService` - Database connection management
- `SchemaIntrospectionService` - Fetch database schemas
- `MappingEngine` - Field matching and auto-mapping
- `TransformationEngine` - Data transformation rules
- `LogstashGenerator` - Generate Logstash configurations
- `PipelineExecutor` - Execute and monitor pipelines

## Security

- Credentials encrypted with AES-256-GCM
- Per-credential salts and nonces
- Read-only source database access
- Secure key management via environment variables

## Deployment

Mapstash can be deployed:

- **Self-hosted** - Docker Compose setup included
- **Cloud** - Compatible with Vercel, AWS, GCP, Azure
- **Kubernetes** - Helm charts coming soon

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment guides.

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

## License

MIT License - see [LICENSE](./LICENSE) for details.

## 🗺️ Roadmap

### ✅ Completed (v1.0 Enterprise)

#### Phase 1: Foundation ✅
- [x] Project setup with Next.js 15 + TypeScript
- [x] Complete database schema with Prisma
- [x] Connection management UI
- [x] Schema introspection service

#### Phase 2: Core Pipeline Builder ✅
- [x] Visual field mapping with drag-and-drop
- [x] Multi-table support with JOINs
- [x] Transformation engine
- [x] Real data execution (no simulation)

#### Phase 3: Advanced Pipeline Features ✅
- [x] Multiple write modes (INSERT, UPDATE, UPSERT, REPLACE)
- [x] Intelligent retry logic with exponential backoff
- [x] Pre-run validation service
- [x] Pipeline scheduling (cron + interval)

#### Phase 4: Security & Auth ✅
- [x] Multi-method authentication (Password, API Key, Session)
- [x] Role-based access control (RBAC)
- [x] Rate limiting middleware
- [x] Audit logging

#### Phase 5: Performance & Caching ✅
- [x] Redis caching layer with fallback
- [x] Connection pooling
- [x] Database indexing strategy
- [x] Batch processing optimization

#### Phase 6: Real-Time Features ✅
- [x] WebSocket service for live updates
- [x] Interactive schema canvas
- [x] Visual pipeline builder
- [x] Real-time data preview

#### Phase 7: Monitoring & Observability ✅
- [x] Performance dashboard
- [x] System metrics tracking
- [x] Pipeline execution analytics
- [x] Error tracking and reporting

### 🚧 In Progress (v1.1)

- [ ] Enhanced UI/UX improvements
- [ ] Additional transformation types
- [ ] Pipeline templates
- [ ] Bulk operations

### 🔮 Future (v2.0)

- [ ] **Multi-Tenancy** - Organization-level isolation
- [ ] **Webhook Notifications** - Alerts to Slack, Teams, Discord
- [ ] **Custom SQL Editor** - Monaco integration
- [ ] **Data Quality Rules** - Validation framework
- [ ] **Version Control** - Pipeline Git integration
- [ ] **A/B Testing** - Compare pipeline versions
- [ ] **Advanced Scheduling** - Event-based triggers
- [ ] **Data Lineage** - Complete data flow tracking
- [ ] **Reverse ETL** - Warehouse to source sync
- [ ] **CDC Support** - Change Data Capture

## 🏆 What's New in v1.0 Enterprise

### Game-Changing Features

🎨 **Interactive Schema Canvas**
- Visual database schema with drag-and-drop tables
- Foreign key relationship visualization
- Pan and zoom (50% - 200%)
- Real-time search and filtering

🚀 **Visual Pipeline Builder**
- 5-step guided wizard
- Auto-match fields intelligently
- Drag-and-drop field connections
- Live transformation preview

📊 **Real-Time Data Preview**
- Watch data flow through pipelines
- Live streaming updates
- Side-by-side source/transformed view
- Animated new record highlights

⚡ **Performance Dashboard**
- CPU, Memory, Disk, Network metrics
- Pipeline success rates
- Throughput charts
- Real-time alerts

🔐 **Enterprise Security**
- API key authentication
- Role-based access control
- Rate limiting
- Complete audit trail

📡 **WebSocket Real-Time Updates**
- Live pipeline execution updates
- Schema change notifications
- System-wide alerts

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

**Areas where we'd love help:**
- UI/UX improvements
- Additional database connectors (Snowflake, BigQuery, etc.)
- Transformation rule implementations
- Documentation improvements
- Bug fixes and performance optimizations

## 📄 License

MIT License - see [LICENSE](./LICENSE) for details.

## 🌟 Star History

[![Star History Chart](https://api.star-history.com/svg?repos=SyntaxSamurai/Mapstash&type=Date)](https://star-history.com/#SyntaxSamurai/Mapstash&Date)

## 💬 Community & Support

- 📖 [Documentation](https://github.com/SyntaxSamurai/Mapstash/wiki)
- 💬 [Discussions](https://github.com/SyntaxSamurai/Mapstash/discussions)
- 🐛 [Bug Reports](https://github.com/SyntaxSamurai/Mapstash/issues)
- ✨ [Feature Requests](https://github.com/SyntaxSamurai/Mapstash/issues)
- 📧 Email: support@mapstash.dev

## 🙏 Acknowledgments

Built with amazing open-source tools:
- [Next.js](https://nextjs.org/)
- [Prisma](https://www.prisma.io/)
- [shadcn/ui](https://ui.shadcn.com/)
- [Radix UI](https://www.radix-ui.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)

---

<div align="center">

**Built with ❤️ for the data community**

[⭐ Star us on GitHub](https://github.com/SyntaxSamurai/Mapstash) • [🐛 Report Issues](https://github.com/SyntaxSamurai/Mapstash/issues) • [💡 Request Features](https://github.com/SyntaxSamurai/Mapstash/discussions)

</div>

## Support

- 📖 [Documentation](https://docs.mapstash.dev)
- 💬 [Discord Community](https://discord.gg/mapstash)
- 🐛 [Bug Reports](https://github.com/SyntaxSamurai/Mapstash/issues)
- ✨ [Feature Requests](https://github.com/SyntaxSamurai/Mapstash/discussions)

---

Built with ❤️ by the Mapstash team
