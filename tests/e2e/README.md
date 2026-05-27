# E2E API tests (Vitest + Supertest)

End-to-end tests that drive the running Express server through HTTP.

## Layout

```
tests/e2e/
  setup.ts                       # vitest global setup (loads .env)
  helpers/
    api-client.ts                # supertest wrapper, auto-attaches X-Access-Key-Secret
    workflow-context.ts          # typed bag for state shared across nested steps
  workflows/
    health.test.ts               # framework smoke test
    event-flow.test.ts           # events -> details -> schedules -> seat layout
```

## Running

1. Boot the API locally: `npm run dev`
2. Export a distributor JWT:
   ```bash
   export E2E_BASE_URL=http://localhost:3000
   export E2E_ACCESS_KEY=<distributor-jwt>
   ```
3. Run: `npm run test:e2e`

## Writing nested workflows

Each step lives in its own `describe` block and reads/writes a shared
`WorkflowContext`. Vitest is configured with `sequence.concurrent = false`
and `fileParallel = false`, so steps within a file run top-to-bottom.

```ts
const ctx = createEventWorkflowContext();

describe('step 1', () => {
  it('discovers an event', async () => {
    const res = await api.get('/endpoint/v1/external/products');
    ctx.eventSlug = res.body.data[0].slug;
  });
});

describe('step 2', () => {
  it('uses what step 1 found', async () => {
    const res = await api.get(`/endpoint/v1/external/products/${ctx.eventSlug}`);
    expect(res.status).toBe(200);
  });
});
```
