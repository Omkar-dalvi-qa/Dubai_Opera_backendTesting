import 'dotenv/config';

import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  // Loads all `*.prisma` files under prisma/ (e.g. schema.prisma + fnd.prisma)
  schema: 'prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
// const url = process.env.DATABASE_URL;