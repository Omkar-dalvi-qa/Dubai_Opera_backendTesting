import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
// import { booking_record } from '@prisma/client';
import * as cron from 'node-cron';
import { detService } from '@/utils/det.service';

/**
 * Release seats from expired reservations
 * This function finds reservations that have expired (expires_at < current time)
 * and updates their status to EXPIRED, which triggers capacity release via database triggers
 */
export async function syncDetPerformanceData(): Promise<void> {
  logger.info('Syncing DET performance data');

  const allDETSyncBookingRecords = await prisma.booking_record.findMany({
    where: { det_status: '1' },
  });

  for (const bookingRecord of allDETSyncBookingRecords) {
    let detLogs;
    try {
      const scheduleId = bookingRecord.schedule_id;

      await prisma.booking_record.update({
        where: { id: bookingRecord.id },
        data: {
          det_status: '2'
        }
      });
      const scheduleDetail =
        scheduleId != null
          ? await prisma.schedule.findFirst({
              where: { id: scheduleId, is_deleted: false },
              select: { det_performance_code: true },
            })
          : null;
      const performanceCode = String(scheduleDetail?.det_performance_code ?? '').trim();

      detLogs = await prisma.det_logs.create({
        data: {
          transaction_id: bookingRecord.transaction_id,
          det_performance_code: performanceCode ? `${performanceCode} ${bookingRecord.id}` : `${bookingRecord.id}`
        }
      })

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
          const ticketTypeData = detTicketTypeData[0];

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
            where: { id: Number(bookingRecord.customer_id) },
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
            console.log("customer payload", custPayload);
            const responseData = await detService.createCustomer(custPayload);
            console.log("customer responseData", responseData);

            await prisma.det_logs.update({
              where: { id: detLogs.id },
              data: {
                create_customer: true,
              },
            });

            if (responseData && responseData['id']) {
              await prisma.customer.update({
                where: { id: Number(bookingRecord.customer_id) },
                data: {
                  det_customer_id: responseData['id'],
                },
              });
              det_customer_id = Number(responseData['id']);
            }
          }

          let categoryData = await prisma.det_event_category.findFirst({
            where: { code: ticketTypeData?.category_code?.toString(), event_id: event_id },
          });

          // console.log(getCategoryData,"getCategoryData")

          const sectionData = await prisma.det_event_section.findFirst({
            where: { event_id: event_id, det_price_category_id: categoryData?.det_category_id },
          });

          // console.log(sectionData, 'sectionData', categoryData?.det_category_id);

          if (sectionData) {
            const createCart = {
              Channel: '5',
              Seller: 'AOPRA1',
              Performancecode: performanceCode,
              Area: sectionData?.code,
              autoReduce: false,
              holdcode: '',
              Demand: [
                {
                  PriceTypeCode: ticketTypeData?.type_code ?? '',
                  Quantity: 1,
                  Admits: 1,
                  offerCode: '',
                  qualifierCode: '',
                  entitlement: '',
                  Customer: {},
                },
              ],
            };
            console.log('createCart', createCart);

            // const createCartResponse = await detService.createBasket(createCart);
            // console.log('createCartResponse', createCartResponse);

            // await prisma.det_logs.update({
            //   where: { id: detLogs.id },
            //   data: {
            //     create_cart: true,
            //   },
            // });

            // const basketId = String((createCartResponse as Record<string, unknown>)['id'] ?? '');
            // if (!basketId) {
            //   continue;
            // }

            // await prisma.det_logs.update({
            //   where: { id: detLogs.id },
            //   data: {
            //     cart_id: basketId,
            //   },
            // });

            // const purchaseCart = {
            //   Seller: 'AOPRA1',
            //   customer: {
            //     ID: det_customer_id,
            //     Account: 0,
            //     AFile: 'tel',
            //   },
            //   Payments: [
            //     {
            //       Amount: unit_price,
            //       MeansOfPayment: 'EXTERNAL',
            //     },
            //   ],
            // };
            // console.log(purchaseCart, 'purchaseCart');
            // const responseData = await detService.purchaseBasket(basketId, purchaseCart);

            // console.log('orderId', responseData);

            // await prisma.det_logs.update({
            //   where: { id: detLogs.id },
            //   data: {
            //     purchase_cart: true,
            //     order_id: responseData['orderId'] as string,
            //   },
            // });

            // await prisma.booking_record.update({
            //   where: { id: bookingRecord.id },
            //   data: { det_status: responseData['orderId'] as string },
            // });
          }
        }
      }
    }
    catch (error) {
      logger.error('Error syncing DET performance data:', error);

      if (detLogs) {
        await prisma.det_logs.update({
          where: { id: detLogs.id },
          data: {
            error_message: JSON.stringify(error),
          },
        });
      }

      await prisma.booking_record.update({
        where: { id: bookingRecord.id },
        data: { det_status: "1" },
      });
    }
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
