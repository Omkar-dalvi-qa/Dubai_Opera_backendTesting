# Galaxy Backend

A large-scale API-only backend system built with TypeScript, Express.js, Prisma, Redis, and RabbitMQ.

## 🚀 Tech Stack

- **Language**: TypeScript (strict mode)
- **Framework**: Express.js
- **ORM**: Prisma (with PostgreSQL/MySQL support)
- **Caching**: Redis (ioredis)
- **Queue**: RabbitMQ (amqplib)
- **Logger**: Pino + pino-pretty
- **Config**: dotenv + Joi for type-safe environment variables
- **Security**: Helmet, Rate Limiter, CORS
- **Request Validation**: Joi + express-validator
- **Linting**: ESLint + Prettier
- **Testing**: Jest

## 📁 Project Structure

```
src/
├── config/           # Configuration and environment validation
├── lib/              # Database, Redis, RabbitMQ connections
├── middleware/       # Express middleware (auth, validation, error handling)
├── modules/          # Feature modules (auth, user, health)
│   ├── auth/         # Authentication module
│   ├── user/         # User management module
│   └── health/       # Health check endpoints
├── utils/            # Utility functions and logger
├── types/            # TypeScript type definitions
├── __tests__/        # Test files
└── index.ts          # Application entry point
```

## 🛠️ Getting Started

### Prerequisites

- Node.js >= 18.0.0
- PostgreSQL or MySQL
- Redis
- RabbitMQ

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy environment variables:
   ```bash
   cp env.example .env
   ```

4. Update `.env` with your configuration:
   ```env
   DATABASE_URL="postgresql://username:password@localhost:5432/galaxy_db"
   REDIS_URL="redis://localhost:6379"
   RABBITMQ_URL="amqp://localhost:5672"
   JWT_SECRET="your-super-secret-jwt-key"
   ```

5. Generate Prisma client:
   ```bash
   npm run db:generate
   ```

6. Run database migrations:
   ```bash
   npm run db:migrate
   ```

### Development

```bash
# Start development server
npm run dev

# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Lint code
npm run lint

# Format code
npm run format
```

### Production

```bash
# Build the application
npm run build

# Start production server
npm start
```

## 📚 API Documentation

### Authentication Endpoints

- `POST /api/v1/auth/register` - Register a new user
- `POST /api/v1/auth/login` - Login user
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/logout` - Logout user

### EmaarPASS SSO (Authorization Code Flow)

Backend routes are mounted under `POST/GET /endpoint/v1/emaar-paas-auth/*`.

#### Required environment variables (backend only)

- `EMAAR_PASS_DOMAIN` (example: `https://dev-accounts-emaar-com.azurewebsites.net`)
- `EMAAR_PASS_CLIENT_ID`
- `EMAAR_PASS_CLIENT_SECRET` (never expose to frontend)

#### Curl examples

Set a base URL first (adjust host/port as needed):

```bash
BASE_URL="http://localhost:3000/endpoint/v1"
REDIRECT_URI="https://dev-test/redirect" # must be whitelisted in EmaarPASS
STATE="some-csrf-or-return-state"
```

##### 1) Get EmaarPASS Sign-In URL (redirect user to this)

```bash
curl -G "${BASE_URL}/emaar-paas-auth/sign-in-url" \
  --data-urlencode "redirect_uri=${REDIRECT_URI}" \
  --data-urlencode "state=${STATE}" \
  --data-urlencode "lang=en"
```

##### 2) Get EmaarPASS Sign-Up URL (redirect user to this)

```bash
curl -G "${BASE_URL}/emaar-paas-auth/sign-up-url" \
  --data-urlencode "redirect_uri=${REDIRECT_URI}" \
  --data-urlencode "state=${STATE}" \
  --data-urlencode "lang=en"
```

##### 3) Exchange `code` for EmaarPASS tokens (server-side)

Use this when you only want Emaar tokens.

```bash
CODE="paste-code-from-callback"

curl -X POST "${BASE_URL}/emaar-paas-auth/token" \
  -H "Content-Type: application/json" \
  -d "{ \"code\": \"${CODE}\", \"redirect_uri\": \"${REDIRECT_URI}\", \"state\": \"${STATE}\" }"
```

##### 4) Exchange `code` and create an app session (recommended for login)

This maps EmaarPASS → local user by **email** (from `id_token` or `/api/v1/user/me`) and returns the same app JWT/session shape as password login, plus `emaar.*` tokens.

```bash
CODE="paste-code-from-callback"

curl -X POST "${BASE_URL}/emaar-paas-auth/login" \
  -H "Content-Type: application/json" \
  -d "{ \"code\": \"${CODE}\", \"redirect_uri\": \"${REDIRECT_URI}\", \"state\": \"${STATE}\" }"
```

If the local user is a POS user, include `terminal_code` (same as normal login):

```bash
TERMINAL_CODE="T123"

curl -X POST "${BASE_URL}/emaar-paas-auth/login" \
  -H "Content-Type: application/json" \
  -d \"{ \\\"code\\\": \\\"${CODE}\\\", \\\"redirect_uri\\\": \\\"${REDIRECT_URI}\\\", \\\"state\\\": \\\"${STATE}\\\", \\\"terminal_code\\\": \\\"${TERMINAL_CODE}\\\" }\"
```

##### 5) Refresh EmaarPASS access token (server-side)

```bash
REFRESH_TOKEN="paste-refresh-token"

curl -X POST "${BASE_URL}/emaar-paas-auth/refresh" \
  -H "Content-Type: application/json" \
  -d "{ \"refresh_token\": \"${REFRESH_TOKEN}\" }"
```

##### 6) Retrieve EmaarPASS profile via backend proxy

```bash
ACCESS_TOKEN="paste-access-token"

curl -X POST "${BASE_URL}/emaar-paas-auth/profile" \
  -H "Content-Type: application/json" \
  -d "{ \"access_token\": \"${ACCESS_TOKEN}\" }"
```

### User Management Endpoints

- `GET /api/v1/users` - Get users (with pagination and search)
- `GET /api/v1/users/:id` - Get user by ID
- `PUT /api/v1/users/:id` - Update user
- `DELETE /api/v1/users/:id` - Delete user

### Health Check Endpoints

- `GET /health` - Basic health check
- `GET /health/ready` - Readiness probe
- `GET /health/live` - Liveness probe

## 🔧 Configuration

The application uses environment variables for configuration. All variables are validated using Joi schemas for type safety.

### Required Environment Variables

- `DATABASE_URL` - Database connection string
- `JWT_SECRET` - Secret key for JWT tokens

### Optional Environment Variables

- `NODE_ENV` - Environment (development, production, test)
- `PORT` - Server port (default: 3000)
- `REDIS_URL` - Redis connection string
- `RABBITMQ_URL` - RabbitMQ connection string
- `CORS_ORIGINS` - Comma-separated list of allowed origins
- `RATE_LIMIT_MAX_REQUESTS` - Rate limit per window (default: 100)

## 🧪 Testing

The project includes comprehensive testing setup with Jest:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## 📦 Scripts

- `npm run build` - Build the application
- `npm run start` - Start production server
- `npm run dev` - Start development server with hot reload
- `npm test` - Run tests
- `npm run lint` - Lint code
- `npm run format` - Format code
- `npm run db:generate` - Generate Prisma client
- `npm run db:migrate` - Run database migrations
- `npm run db:studio` - Open Prisma Studio

## 🔒 Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Rate limiting
- CORS protection
- Helmet security headers
- Input validation with Joi
- SQL injection protection with Prisma

## 📈 Performance Features

- Redis caching
- RabbitMQ message queuing
- Database connection pooling
- Request logging
- Error tracking

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

MIT License
