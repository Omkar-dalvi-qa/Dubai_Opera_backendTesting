import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { email_resend_reason } from '@prisma/client';
import * as cron from 'node-cron';
import { detService } from '@/utils/det.service';

const DET_SYNC_OPERATION = 'syncDetPerformanceData';

function detSyncFields(extra?: Record<string, unknown>) {
  return {
    module: 'cron' as const,
    operation: DET_SYNC_OPERATION,
    ...extra,
  };
}

interface ReservationItem {
  Area: string;
  SectionCode: string;
  Price: number;
  Quantity: number;
}

/** DET API — inventory source reference */
interface DETInventorySource {
  name: string;
  id: string;
}

/** DET API — payment row on order */
interface DETOrderPayment {
  id: string;
  inventorySource: DETInventorySource;
}

/** DET API — fee line inside price.fees */
interface DETPriceFeeLine {
  id: unknown;
  sheetId: number;
  type: unknown;
  code: unknown;
  typeName: unknown;
  name: unknown;
  total: number;
  bucket: unknown;
  inside: boolean;
  financeCode: unknown;
}

/** DET API — ticket line item price */
interface DETOrderLineItemPrice {
  id: number;
  sheetId: number;
  net: number;
  fees: DETPriceFeeLine[];
}

/** DET API — customer snapshot on line item */
interface DETOrderLineCustomer {
  account: number;
  orgCustomerId: number | null;
  id: number;
  aFile: string | null;
}

/** DET API — seat allocation */
interface DETOrderLineSeat {
  section: string;
  row: string | null;
  seats: unknown;
  rzStr: string;
}

/** DET API — single ticket / line under an order line */
interface DETOrderLineItem {
  id: string;
  dateTime: string;
  performanceCode: string;
  priceCategoryId: number;
  priceCategoryCode: number;
  priceCategoryName: string;
  seller: string;
  channel: string;
  priceTypeId: number;
  priceTypeCode: string;
  priceTypeName: string;
  offerCode: string | null;
  qualifierCode: string | null;
  entitlement: string | null;
  concession: boolean;
  barcode: string;
  customer: DETOrderLineCustomer;
  price: DETOrderLineItemPrice;
  seat: DETOrderLineSeat;
}

/** DET API — fee on order line (not per ticket) */
interface DETOrderLineFee {
  id: unknown;
  sheetId: number;
  type: unknown;
  code: unknown;
  total: number;
  bucket: unknown;
  inside: boolean;
  financeCode: unknown;
  name: unknown;
  typeName: unknown;
}

/** DET API — grouped order line (performance / inventory bucket) */
interface DETOrderLine {
  id: string;
  dateTime: string;
  inventorySource: DETInventorySource;
  orderLineItems: DETOrderLineItem[];
  fees: DETOrderLineFee[];
}

/** DET API — full order detail (e.g. viewOrder response) */
interface DETOrderDetail {
  id: string;
  dateTime: string;
  payments: DETOrderPayment[];
  orderLines: DETOrderLine[];
}

/**
 * Release seats from expired reservations
 * This function finds reservations that have expired (expires_at < current time)
 * and updates their status to EXPIRED, which triggers capacity release via database triggers
 */
export async function syncDetPerformanceData(): Promise<void> {
  try {
    const groupedByTxn = await prisma.booking_record.groupBy({
      by: ['transaction_id'],
      where: { det_status: 'DET' },
      _min: { id: true },
    });

    const ids = groupedByTxn
      .map(g => g._min.id)
      .filter((id): id is number => id !== null && id !== undefined);

    const allDETSyncBookingRecords =
      ids.length === 0
        ? []
        : await prisma.booking_record.findMany({
            where: { id: { in: ids } },
          });

    logger.info(
      {
        type: 'det_sync_started',
        ...detSyncFields({ recordCount: allDETSyncBookingRecords.length }),
      },
      'DET sync started',
    );

    for (const bookingRecord of allDETSyncBookingRecords) {
      let detLogs;
      let performanceCode = '';
      try {
        const scheduleId = bookingRecord.schedule_id;

        await prisma.booking_record.updateMany({
          where: { transaction_id: bookingRecord.transaction_id },
          data: {
            det_status: 'DET_PROGRESS',
          },
        });
        const scheduleDetail =
          scheduleId != null
            ? await prisma.schedule.findFirst({
                where: { id: scheduleId, is_deleted: false },
                select: { det_performance_code: true },
              })
            : null;
        performanceCode = String(scheduleDetail?.det_performance_code ?? '').trim();
        logger.info(
          {
            type: 'det_sync_started',
            ...detSyncFields({
              transactionId: bookingRecord.transaction_id,
              bookingRecordId: bookingRecord.id,
              performanceCode,
            }),
          },
          'DET sync started for performance code',
        );
        detLogs = await prisma.det_logs.create({
          data: {
            transaction_id: bookingRecord.transaction_id,
            det_performance_code: performanceCode
              ? `${performanceCode} ${bookingRecord.id}`
              : `${bookingRecord.id}`,
          },
        });

        if (performanceCode) {
          // console.log("product_id", product_id);
          const eventDetails = await prisma.det_event.findFirst({
            where: { performance_code: performanceCode },
          });

          const event_id = eventDetails?.id;
          // console.log('event_id', event_id, bookingRecord.unit_price);

          let unit_price = Number(bookingRecord.unit_price) * 100;

          const detTicketTypeData = await prisma.det_event_ticket_price.findMany({
            where: { event_id: event_id, price: unit_price },
          });

          // console.log(detTicketTypeData,detTicketTypeData);

          if (detTicketTypeData && detTicketTypeData.length > 0) {
            // const ticketTypeData = detTicketTypeData[0];

            // console.log('ticketTypeData', ticketTypeData);

            await detService.createToken();

            await prisma.det_logs.update({
              where: { id: detLogs.id },
              data: {
                create_token: true,
              },
            });

            //check if det customer id exist
            const customerDetails = await prisma.customer.findFirst({
              where: { id: bookingRecord.customer_id ?? undefined },
            });
            let det_customer_id = 0;
            if (customerDetails && customerDetails?.det_customer_id) {
              det_customer_id = Number(customerDetails?.det_customer_id);
            } else {
              const name = bookingRecord.customer_name?.split(' ') ?? [];

              const custPayload = {
                firstName: name[0],
                lastName: name.length > 1 ? name[1] : name[0],
                email: bookingRecord.customer_email,
                dateOfBirth: customerDetails?.dateOfBirth || '',
                nationality: customerDetails?.nationality || '',
                phoneNumber: bookingRecord.customer_phone || '',
                areaCode: customerDetails?.areaCode || '',
                city: customerDetails?.city || '',
                state: customerDetails?.state || '',
                countryCode: customerDetails?.countryCode || '',
              };
              logger.debug(
                {
                  ...detSyncFields({
                    transactionId: bookingRecord.transaction_id,
                    performanceCode,
                  }),
                  custPayload,
                },
                'DET create customer payload',
              );
              const responseData = await detService.createCustomer(custPayload);
              logger.debug(
                {
                  ...detSyncFields({
                    transactionId: bookingRecord.transaction_id,
                    performanceCode,
                  }),
                  customerId: responseData?.['id'],
                },
                'DET create customer response',
              );

              await prisma.det_logs.update({
                where: { id: detLogs.id },
                data: {
                  create_customer: true,
                },
              });

              if (responseData && responseData['id']) {
                await prisma.customer.update({
                  where: { id: bookingRecord.customer_id! },
                  data: {
                    det_customer_id: responseData['id'],
                  },
                });
                det_customer_id = Number(responseData['id']);
              }
            }

            // let categoryData = await prisma.det_event_category.findFirst({
            //   where: { code: ticketTypeData?.category_code?.toString(), event_id: event_id },
            // });

            // // console.log(getCategoryData,"getCategoryData")

            // const sectionData = await prisma.det_event_section.findFirst({
            //   where: { event_id: event_id, det_price_category_id: categoryData?.det_category_id },
            // });

            // get all reservation items for the booking record
            const reservationItemsGroups = await prisma.reservation_item.findMany({
              include: {
                event_pricing: true,
              },
              where: { reservation_id: bookingRecord.reservation_id },
            });

            let reservationItems: ReservationItem[] = [];

            for (const reservationItemsGroup of reservationItemsGroups) {
              const sectionCode =
                (reservationItemsGroup?.event_pricing?.det_section_code as string) ?? '';
              const price = Number(reservationItemsGroup?.event_pricing?.price) ?? 0;
              const quantity = Number(reservationItemsGroup?.quantity) ?? 0;
              const area = reservationItemsGroup?.event_pricing?.det_section ?? '';

              // Check if SectionCode already exists, if so increase the Quantity
              const existingItem = reservationItems.find(item => item.SectionCode === sectionCode);
              if (existingItem) {
                existingItem.Quantity += quantity;
              } else {
                reservationItems.push({
                  Area: area,
                  SectionCode: sectionCode,
                  Price: price,
                  Quantity: quantity,
                });
              }
            }

            logger.debug(
              {
                ...detSyncFields({
                  transactionId: bookingRecord.transaction_id,
                  performanceCode,
                }),
                reservationItems,
              },
              'DET reservation items',
            );

            if (reservationItems.length > 0) {
              const reservationItem = reservationItems[0];

              let finalAmount = Number(reservationItem?.Price) * Number(reservationItem?.Quantity);
              const createCart = {
                Channel: '5',
                Seller: 'AOPRA1',
                Performancecode: performanceCode,
                Area: reservationItem?.Area ?? '',
                autoReduce: false,
                holdcode: '',
                Demand: [
                  {
                    PriceTypeCode: reservationItem?.SectionCode ?? '',
                    Quantity: Number(reservationItem?.Quantity) ?? 0,
                    Admits: 1,
                    offerCode: '',
                    qualifierCode: '',
                    entitlement: '',
                    Customer: {},
                  },
                ],
              };
              logger.debug(
                {
                  ...detSyncFields({
                    transactionId: bookingRecord.transaction_id,
                    performanceCode,
                    finalAmount,
                  }),
                  createCart,
                },
                'DET create cart payload',
              );

              const createCartResponse = await detService.createBasket(createCart);
              const basketId = String((createCartResponse as Record<string, unknown>)['id'] ?? '');
              logger.debug(
                {
                  ...detSyncFields({
                    transactionId: bookingRecord.transaction_id,
                    performanceCode,
                    basketId,
                  }),
                },
                'DET create cart response',
              );

              await prisma.det_logs.update({
                where: { id: detLogs.id },
                data: {
                  create_cart: true,
                  cart_id: basketId,
                },
              });

              for (var i = 1; i < reservationItems.length; i++) {
                const reservationItem1 = reservationItems[i];
                finalAmount += Number(reservationItem1?.Price) * Number(reservationItem1?.Quantity);
                const createCartUpdate = {
                  Channel: '5',
                  Seller: 'AOPRA1',
                  Performancecode: performanceCode,
                  Area: reservationItem1?.Area ?? '',
                  autoReduce: false,
                  holdcode: '',
                  Demand: [
                    {
                      PriceTypeCode: reservationItem1?.SectionCode ?? '',
                      Quantity: Number(reservationItem1?.Quantity) ?? 0,
                      Admits: 1,
                      offerCode: '',
                      qualifierCode: '',
                      entitlement: '',
                      Customer: {},
                    },
                  ],
                };

                await detService.addBasketItem(basketId, createCartUpdate);
              }
              if (!basketId) {
                continue;
              }
              await prisma.det_logs.update({
                where: { id: detLogs.id },
                data: {
                  cart_id: basketId,
                },
              });

              const purchaseCart = {
                Seller: 'AOPRA1',
                customer: {
                  ID: det_customer_id,
                  Account: 0,
                  AFile: 'tel',
                },
                Payments: [
                  {
                    Amount: Number(finalAmount) * 100,
                    MeansOfPayment: 'EXTERNAL',
                  },
                ],
              };
              logger.debug(
                {
                  ...detSyncFields({
                    transactionId: bookingRecord.transaction_id,
                    performanceCode,
                    basketId,
                  }),
                  purchaseCart,
                },
                'DET purchase cart payload',
              );
              const responseData = await detService.purchaseBasket(basketId, purchaseCart);

              const orderId = responseData['orderId'] as string;
              logger.info(
                {
                  type: 'det_sync_completed',
                  ...detSyncFields({
                    transactionId: bookingRecord.transaction_id,
                    performanceCode,
                    orderId,
                    basketId,
                  }),
                },
                'DET sync completed for performance code',
              );

              await prisma.det_logs.update({
                where: { id: detLogs.id },
                data: {
                  purchase_cart: true,
                  order_id: orderId,
                },
              });

              await prisma.booking_record.updateMany({
                where: { transaction_id: bookingRecord.transaction_id },
                data: {
                  det_order_id: orderId,
                  det_status: 'DET_COMPLETED',
                },
              });

              const orderDetails = await detService.viewOrder(orderId);

              const orderDetail: DETOrderDetail = orderDetails as unknown as DETOrderDetail;
              logger.debug(
                {
                  ...detSyncFields({
                    transactionId: bookingRecord.transaction_id,
                    performanceCode,
                    orderId,
                    orderLineCount: orderDetail.orderLines?.length ?? 0,
                  }),
                },
                'DET order snapshot',
              );

              for (const orderLine of orderDetail.orderLines) {
                for (const orderLineItem of orderLine.orderLineItems) {
                  // console.log('orderLineItem', orderLineItem);
                  const bookingRecordsSectionCode = await prisma.booking_record.findMany({
                    where: {
                      transaction_id: bookingRecord.transaction_id,
                      det_section_code: orderLineItem.priceTypeCode,
                      det_barcode: null,
                    },
                  });

                  const bookingRecordSectionCode = bookingRecordsSectionCode[0] ?? null;
                  if (bookingRecordSectionCode) {
                    await prisma.booking_record.update({
                      where: { id: bookingRecordSectionCode.id },
                      data: {
                        det_barcode: orderLineItem.barcode,
                      },
                    });
                  }
                }
              }

              if (bookingRecord.reservation_id) {
                await prisma.reservation.update({
                  where: { id: bookingRecord.reservation_id },
                  data: {
                    email_sent: false,
                    pdf_generated: false,
                    email_resend_reason: email_resend_reason.DET_COMPLETED,
                  },
                });
              }
            }
          }
        }
      } catch (error) {
        logger.error(
          {
            type: 'det_sync_failed',
            ...detSyncFields({
              transactionId: bookingRecord.transaction_id,
              bookingRecordId: bookingRecord.id,
              performanceCode: performanceCode || undefined,
            }),
            err: error,
          },
          'DET sync failed',
        );
        void capturePosthogException(error, {
          ...detSyncFields({
            transactionId: bookingRecord.transaction_id,
            bookingRecordId: bookingRecord.id,
            performanceCode: performanceCode || undefined,
          }),
          source: 'detSyncBooking',
        });

        if (detLogs) {
          await prisma.det_logs.update({
            where: { id: detLogs.id },
            data: {
              error_message: JSON.stringify(error),
            },
          });
        }

        await prisma.booking_record.updateMany({
          where: { transaction_id: bookingRecord.transaction_id },
          data: { det_status: 'DET' },
        });
      }
    }

    logger.info(
      {
        type: 'det_sync_completed',
        ...detSyncFields({ recordCount: allDETSyncBookingRecords.length }),
      },
      'DET sync completed',
    );
  } catch (error) {
    logger.error(
      {
        type: 'det_sync_failed',
        ...detSyncFields(),
        err: error,
      },
      'DET sync failed',
    );
    void capturePosthogException(error, {
      ...detSyncFields(),
      source: 'detSyncBooking',
    });
  }
}

/**
 * Start the cron job to release expired reservations
 * Runs every 30 seconds using cron syntax
 * Cron format: second minute hour day month day-of-week
 */
export function startDetSyncBookingCron(): cron.ScheduledTask | null {
  logger.info('Starting release seats cron job (runs every 30 seconds)');

  // Run immediately on startup
  syncDetPerformanceData();

  // Schedule cron job to run every 30 seconds
  // Cron syntax: */30 * * * * * means every 30 seconds
  const cronExpression = '*/30 * * * * *';
  const task = cron.schedule(
    cronExpression,
    () => {
      syncDetPerformanceData();
    },
    {
      timezone: 'UTC',
    },
  );

  logger.info('Release seats cron job scheduled successfully');

  // Store task reference for potential cleanup
  (global as any).releaseSeatsCronTask = task;

  // Cleanup on process termination
  process.on('SIGTERM', () => {
    task.stop();
    logger.info('Release seats cron job stopped');
  });

  process.on('SIGINT', () => {
    task.stop();
    logger.info('Release seats cron job stopped');
  });

  return task;
}
