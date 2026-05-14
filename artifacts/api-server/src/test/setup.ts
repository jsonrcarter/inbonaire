const schemaName = process.env.TEST_SCHEMA_NAME;
if (!schemaName || !schemaName.startsWith('testrun_')) {
  throw new Error(
    `Safety guard: TEST_SCHEMA_NAME="${schemaName ?? ''}" is not an isolated test schema. ` +
    'Run tests via "pnpm --filter @workspace/api-server run test" which provisions a dedicated schema via globalSetup.',
  );
}

process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret-for-integration-tests';
process.env.NODE_ENV = 'test';
process.env.PORT = process.env.PORT || '0';
process.env.CXPAY_WEBHOOK_SECRET = 'test-cxpay-webhook-secret';
process.env.SENTOO_WEBHOOK_SECRET = 'test-sentoo-webhook-secret';
