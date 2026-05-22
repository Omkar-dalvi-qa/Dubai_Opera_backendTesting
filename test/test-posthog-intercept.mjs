/**
 * Calls the exporter's export() directly so we can read its result.
 */

import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { LoggerProvider, SimpleLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { logs, SeverityNumber } from '@opentelemetry/api-logs';
import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api';

diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.ALL);

const POSTHOG_TOKEN = 'phc_AJ9Vas5qSW6nasEn8VCFQF3yVkUHjF9GfdWgVyuegRic';
const POSTHOG_HOST = 'https://us.i.posthog.com';

const exporter = new OTLPLogExporter({
  url: `${POSTHOG_HOST}/i/v1/logs`,
  headers: { Authorization: `Bearer ${POSTHOG_TOKEN}` },
});

const processor = new SimpleLogRecordProcessor(exporter);
const provider = new LoggerProvider({
  resource: resourceFromAttributes({ 'service.name': 'dubai-opera-backend' }),
  processors: [processor],
});

logs.setGlobalLoggerProvider(provider);
const logger = logs.getLogger('posthog-test');

// Wrap exporter.export to capture the result
const originalExport = exporter.export.bind(exporter);
exporter.export = (logRecords, callback) => {
  console.log('\n[INTERCEPT] exporter.export called with', logRecords.length, 'records');
  return originalExport(logRecords, (result) => {
    console.log('[INTERCEPT] export result:', JSON.stringify(result, null, 2));
    callback?.(result);
  });
};

logger.emit({
  severityNumber: SeverityNumber.INFO,
  severityText: 'info',
  body: 'Direct exporter test',
  attributes: { test: true },
});

await new Promise((r) => setTimeout(r, 1000));
await provider.shutdown();
await new Promise((r) => setTimeout(r, 500));
console.log('[INTERCEPT] done');
