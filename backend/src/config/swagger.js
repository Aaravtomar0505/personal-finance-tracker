const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Personal Finance Tracker API',
    version: '1.0.0',
    description:
      'REST API for the Full Stack Personal Finance Tracker assignment. Supports JWT authentication, Role-Based Access Control (admin, user, read-only), Redis caching, rate limiting, and SQL-injection/XSS protections.',
  },
  servers: [
    {
      url: '/',
      description: 'Current Server',
    },
    {
      url: 'http://localhost:5000',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          name: { type: 'string', example: 'Aarav Sharma' },
          email: { type: 'string', example: 'user@finance.com' },
          role: { type: 'string', enum: ['admin', 'user', 'read-only'], example: 'user' },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      Transaction: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 12 },
          user_id: { type: 'integer', example: 2 },
          category_id: { type: 'integer', example: 4 },
          category_name: { type: 'string', example: 'Food' },
          title: { type: 'string', example: 'Grocery Run' },
          amount: { type: 'number', example: 145.5 },
          type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
          transaction_date: { type: 'string', format: 'date', example: '2026-12-01' },
          notes: { type: 'string', example: 'Weekly groceries' },
        },
      },
      TransactionInput: {
        type: 'object',
        required: ['title', 'amount', 'type', 'category_id', 'transaction_date'],
        properties: {
          title: { type: 'string', example: 'Grocery Run' },
          amount: { type: 'number', example: 145.5 },
          type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
          category_id: { type: 'integer', example: 4 },
          transaction_date: { type: 'string', format: 'date', example: '2026-12-01' },
          notes: { type: 'string', example: 'Weekly groceries' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Health check (shows active DB and Cache mode)',
        responses: { 200: { description: 'Server is healthy' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new user (Rate limit: 5 req / 15 min)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Priya Verma' },
                  email: { type: 'string', example: 'priya@example.com' },
                  password: { type: 'string', example: 'Password@123' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'User created with JWT token' },
          400: { description: 'Validation error' },
          409: { description: 'Email already exists' },
          429: { description: 'Too many requests' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Log in with email & password (Rate limit: 5 req / 15 min)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'user@finance.com' },
                  password: { type: 'string', example: 'Password@123' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Login successful with JWT token' },
          401: { description: 'Invalid credentials' },
          429: { description: 'Too many requests' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get currently authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Current user profile' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/categories': {
      get: {
        tags: ['Categories'],
        summary: 'List all categories (Cached in Redis for 1 hour)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Categories list with X-Cache header' },
        },
      },
    },
    '/api/transactions': {
      get: {
        tags: ['Transactions'],
        summary: 'List paginated transactions (All roles; rate limit: 100 req / hr)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 15 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['income', 'expense'] } },
          { name: 'categoryId', in: 'query', schema: { type: 'integer' } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['date', 'amount', 'title'] } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'scope', in: 'query', description: 'admin only: pass "all" to view all users', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Paginated transaction list' },
          429: { description: 'Rate limit exceeded' },
        },
      },
      post: {
        tags: ['Transactions'],
        summary: 'Create a transaction (admin & user only; invalidates analytics cache)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TransactionInput' },
            },
          },
        },
        responses: {
          201: { description: 'Transaction created' },
          403: { description: 'Forbidden for read-only role' },
        },
      },
    },
    '/api/transactions/{id}': {
      get: {
        tags: ['Transactions'],
        summary: 'Get a single transaction by ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: { description: 'Transaction details' },
          404: { description: 'Not found' },
        },
      },
      put: {
        tags: ['Transactions'],
        summary: 'Update a transaction (admin & user only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TransactionInput' },
            },
          },
        },
        responses: {
          200: { description: 'Transaction updated' },
          403: { description: 'Forbidden' },
        },
      },
      delete: {
        tags: ['Transactions'],
        summary: 'Delete a transaction (admin & user only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: { description: 'Transaction deleted' },
          403: { description: 'Forbidden' },
        },
      },
    },
    '/api/analytics': {
      get: {
        tags: ['Analytics'],
        summary: 'Get financial analytics (Cached 15 min; rate limit: 50 req / hr)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'period', in: 'query', schema: { type: 'string', enum: ['monthly', 'yearly'], default: 'monthly' } },
          { name: 'year', in: 'query', schema: { type: 'integer', example: 2026 } },
          { name: 'scope', in: 'query', description: 'admin only: pass "all"', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Summary totals, category breakdown, monthly & yearly trends' },
          429: { description: 'Rate limit exceeded' },
        },
      },
    },
    '/api/analytics/metrics': {
      get: {
        tags: ['Analytics'],
        summary: 'Get live cache hit/miss & response time metrics',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Cache performance statistics' },
        },
      },
    },
    '/api/users': {
      get: {
        tags: ['Admin - Users'],
        summary: 'List all users with summary stats (admin only)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'All registered users' },
          403: { description: 'Admin access required' },
        },
      },
    },
    '/api/users/{id}/role': {
      put: {
        tags: ['Admin - Users'],
        summary: 'Update a user role (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['role'],
                properties: {
                  role: { type: 'string', enum: ['admin', 'user', 'read-only'] },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Role updated' },
          403: { description: 'Admin access required' },
        },
      },
    },
    '/api/users/{id}': {
      delete: {
        tags: ['Admin - Users'],
        summary: 'Delete a user account (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: { description: 'User deleted' },
          403: { description: 'Admin access required' },
        },
      },
    },
  },
};

module.exports = swaggerSpec;
