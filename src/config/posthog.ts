// import { NodeSDK } from '@opentelemetry/sdk-node';
// import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
// import { SimpleLogRecordProcessor } from '@opentelemetry/sdk-logs';
// import { resourceFromAttributes } from '@opentelemetry/resources';
// import { logs, SeverityNumber } from '@opentelemetry/api-logs';

// const POSTHOG_TOKEN = process.env['POSTHOG_TOKEN'] ?? '';
// const POSTHOG_HOST  = process.env['POSTHOG_HOST']  ?? 'https://us.i.posthog.com';
// const url = `${POSTHOG_HOST}/i/v1/logs`;

// let _sdk: NodeSDK | null = null;

// export function initPostHog(): void {
//   if (_sdk) return;

//   _sdk = new NodeSDK({
//     resource: resourceFromAttributes({ 'service.name': 'dubai-opera-backend' }),
//     logRecordProcessors: [
//       new SimpleLogRecordProcessor(
//         new OTLPLogExporter({
//           url,
//           headers: { Authorization: `Bearer ${POSTHOG_TOKEN}` },
//         }),
//       ),
//     ],
//   });

//   _sdk.start();
// }

// export async function shutdownPostHog(): Promise<void> {
//   if (_sdk) {
//     await _sdk.shutdown();
//     _sdk = null;
//   }
// }

// const _logger = logs.getLogger('posthog');

// export const posthogLogger = {
//   info(body: string, attributes: Record<string, unknown> = {}): void {
//     _logger.emit({ severityNumber: SeverityNumber.INFO, severityText: 'info', body, attributes });
//   },
//   error(body: string, attributes: Record<string, unknown> = {}): void {
//     _logger.emit({ severityNumber: SeverityNumber.ERROR, severityText: 'error', body, attributes });
//   },
//   emit(record: Parameters<typeof _logger.emit>[0]): void {
//     _logger.emit(record);
//   },
// };
