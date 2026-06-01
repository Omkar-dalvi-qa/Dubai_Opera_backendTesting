/**
 * Standalone diagnostic script to send a test log to PostHog via OpenTelemetry.
 * Run with: node test-posthog-log.mjs
 */

import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { SimpleLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { logs, SeverityNumber } from '@opentelemetry/api-logs';
import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api';

const POSTHOG_TOKEN = process.env.POSTHOG_TOKEN ?? 'phc_AJ9Vas5qSW6nasEn8VCFQF3yVkUHjF9GfdWRic';
const POSTHOG_HOST  = process.env.POSTHOG_HOST  ?? 'https://us.i.posthog.com';
const url = `${POSTHOG_HOST}/i/v1/logs`;

let _sdk = null;

export function initPosthog({ debug = false } = {}) {
  if (_sdk) return;

  if (debug) diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.DEBUG);

  _sdk = new NodeSDK({
    resource: resourceFromAttributes({ 'service.name': 'dubai-opera-backend' }),
    logRecordProcessors: [
      new SimpleLogRecordProcessor(
        new OTLPLogExporter({
          url,
          headers: { Authorization: `Bearer ${POSTHOG_TOKEN}` },
        }),
      ),
    ],
  });

  _sdk.start();
}

export async function shutdownPosthog() {
  if (_sdk) {
    await _sdk.shutdown();
    _sdk = null;
  }
}

const _logger = logs.getLogger('posthog');

export const posthogLogger = {
  info(body, attributes = {}) {
    _logger.emit({ severityNumber: SeverityNumber.INFO, severityText: 'info', body, attributes });
  },
  error(body, attributes = {}) {
    _logger.emit({ severityNumber: SeverityNumber.ERROR, severityText: 'error', body, attributes });
  },
  emit(record) {
    _logger.emit(record);
  },
};

export async function testPosthogLogger() {
  diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.DEBUG);

  console.log('[diag] POST URL:', url);
  console.log('[diag] Token prefix:', POSTHOG_TOKEN.slice(0, 8) + '...');

  initPosthog({ debug: true });

  posthogLogger.info('Test info log from standalone script', { test: true, script: 'test-posthog-log.mjs' });
  posthogLogger.error('Test error log from standalone script', { test: true });

  console.log('[diag] Logs emitted, flushing via shutdown...');
  await shutdownPosthog();
  console.log('[diag] Shutdown complete.');

  // Direct HTTP test as a sanity check, bypassing OTel completely
  console.log('\n[diag] Now sending a raw HTTP POST to verify endpoint accepts our token...');
  const rawBody = JSON.stringify({
    resourceLogs: [{
      resource: { attributes: [{ key: 'service.name', value: { stringValue: 'dubai-opera-backend' } }] },
      scopeLogs: [{
        scope: { name: 'posthog-test-raw' },
        logRecords: [{
          timeUnixNano: String(Date.now() * 1_000_000),
          severityNumber: 9,
          severityText: 'INFO',
          body: { stringValue: 'Raw HTTP test log' },
          attributes: [{ key: 'test', value: { boolValue: true } }],
        }],
      }],
    }],
  });

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${POSTHOG_TOKEN}`,
    },
    body: rawBody,
  });

  console.log('[diag] Raw HTTP status:', res.status, res.statusText);
  console.log('[diag] Raw HTTP response body:', await res.text());
}

