// Set test environment
process.env['NODE_ENV'] = 'test';
process.env['DATABASE_URL'] = 'postgresql://test:test@localhost:5432/galaxy_test';
process.env['REDIS_URL'] = 'redis://localhost:6379/1';
process.env['JWT_SECRET'] = 'test-secret-key-for-jwt-tokens';

// Global test timeout
jest.setTimeout(10000);

// Mock external services in tests
jest.mock('../lib/redis', () => ({
  connectRedis: jest.fn(),
  disconnectRedis: jest.fn(),
  getRedis: jest.fn(),
  cacheService: {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    exists: jest.fn(),
    flush: jest.fn(),
  },
}));

jest.mock('../lib/rabbitmq', () => ({
  connectRabbitMQ: jest.fn(),
  disconnectRabbitMQ: jest.fn(),
  getChannel: jest.fn(),
  queueService: {
    publish: jest.fn(),
    consume: jest.fn(),
    purge: jest.fn(),
  },
}));
