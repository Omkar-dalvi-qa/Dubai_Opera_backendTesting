import { prisma } from '@/config/prisma';
import { course_schedule_transaction_status, payment_status, product_type, reservation_status, schedule_Status, schedule_type, TaxType, VenueType } from '@prisma/client';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { CreateTransactionPayload, UpsertReservationPayload } from './booking.types';
import { getPaginationOptions } from '@/utils/pagination';
import { checkUserDataScope, formatDate } from '@/utils/commonFunctions';
import bcrypt from 'bcryptjs';
import { UserDataScope } from '@/types';
import moment from "moment";

const DAY_MAP: Record<string, number> = {
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
  SUN: 7,
};

const normalizeDays = (days: (string | number)[] = []) =>
  days.map(d => (typeof d === "string" ? DAY_MAP[d.toUpperCase()] : d)).filter(d => d !== undefined) as number[];

const format = (m: moment.Moment) => m.format("DD-MM-YYYY");

const generateFixedDates = (
  start_date: string,
  end_date: string,
  allowedDays: number[]
) => {
  const dates: string[] = [];
  const current = moment(start_date).startOf("day");
  const end = moment(end_date).startOf("day");

  while (current.isSameOrBefore(end)) {
    if (allowedDays.includes(current.isoWeekday())) {
      dates.push(format(current));
    }
    current.add(1, "day");
  }

  return dates;
};

const generateFlexibleDates = (
  start_date: string,
  total_days: number,
  allowedDays: number[]
) => {
  const dates: string[] = [];
  const current = moment(start_date).startOf("day");
  let sessionCount = 0;

  while (sessionCount < total_days) {
    if (allowedDays.includes(current.isoWeekday())) {
      dates.push(format(current));
      sessionCount++;
    }
    current.add(1, "day");
  }

  return dates;
};


const getLeafVenue = (
  businessUnitId: number | null,
  locationId: number | null,
  subLocationId: number | null,
): { id: number | null; type: VenueType | null } => {
  if (!businessUnitId)
    return {
      id: null,
      type: null,
    };

  if (subLocationId)
    return {
      id: subLocationId,
      type: VenueType.SUB_LOCATION,
    };
  if (locationId)
    return {
      id: locationId,
      type: VenueType.LOCATION,
    };

  return {
    id: businessUnitId,
    type: VenueType.BUSINESS_UNIT,
  };
};

const getPrice = async (scheduleId: number, ticketClassId: number, ticketTypeId: number) => {
  const schedule = await prisma.schedule.findFirst({
    where: {
      id: scheduleId,
      is_active: true,
    },
    select: {
      product: {
        select: {
          is_tax_inclusive: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
        },
      },
      price_card: {
        select: {
          priceCardClasses: {
            select: {
              ticket_class_id: true,
              priceCardTicketTypes: {
                select: {
                  ticket_type_id: true,
                  price: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const unitPrice = Number(
    schedule?.price_card?.priceCardClasses
      .find(card => card.ticket_class_id === ticketClassId)
      ?.priceCardTicketTypes.find(tt => tt.ticket_type_id === ticketTypeId)?.price ?? 0,
  );

  const leafVenue = getLeafVenue(
    schedule?.product?.business_unit_id ?? null,
    schedule?.product?.location_id ?? null,
    schedule?.product?.sub_location_id ?? null,
  );

  if (!leafVenue.id || !leafVenue.type) {
    return {
      unit_rice: null,
      venue_type: null,
      is_tax_inclusive: null,
    };
  }

  return {
    unit_price: unitPrice,
    venue: leafVenue,
    is_tax_inclusive: schedule?.product?.is_tax_inclusive,
  };
};

export class BookingService {
  //DON'T REMOVE THIS COMMENTED CODE - FOR REFERENCE ONLY
  // async upsertReservation(
  //   user: AuthenticatedRequest['user'] | null,
  //   data: UpsertReservationPayload,
  // ): Promise<any> {
  //   const currentDate = new Date();
  //   const organization = user?.data_scope?.organization;
  //   const terminal_id = user?.token_record?.terminal_id;
  //   // if (!terminal_id) {
  //   //   throw new Error('Terminal not assigned to the user');
  //   // }

  //   const transaction = await prisma.$transaction(async tx => {
  //     let final_reservation_id = null;
  //     let expire_date = null;

  //     let sub_total = 0;
  //     let tax_amount = 0;
  //     let discount_amount = 0;
  //     let grand_total = 0;

  //     if (data.reservation_id) {
  //       // if reservation id is provided, update the reservation
  //       const existingReservation = await tx.reservation.findFirst({
  //         where: {
  //           id: Number(data.reservation_id),
  //           is_deleted: false,
  //           is_active: true,
  //           expires_at: {
  //             gt: currentDate,
  //           },
  //         },
  //       });

  //       if (!existingReservation) {
  //         throw new Error('Reservation not found or expired');
  //       }

  //       final_reservation_id = existingReservation.id;
  //       expire_date = existingReservation.expires_at;
  //     } else {
  //       // if reservation id is not provided, create a new reservation
  //       // For external distributors, organization may come from business unit
  //       let orgRecord = null;
  //       if (organization) {
  //         orgRecord = await tx.organization.findFirst({
  //           where: {
  //             id: organization,
  //             is_deleted: false,
  //             is_active: true,
  //           },
  //           select: {
  //             reservation_expire_duration_mins: true,
  //           },
  //         });

  //         if (!orgRecord) {
  //           throw new Error('Organization not found');
  //         }
  //       } else if (data.source === 'EXTERNAL' && data.external_distributor_id) {
  //         // For external distributors, get organization from distributor's business unit
  //         const distributor = await tx.distributor.findFirst({
  //           where: {
  //             id: data.external_distributor_id,
  //             is_deleted: false,
  //           },
  //           include: {
  //             settings: {
  //               take: 1,
  //               where: { is_deleted: false },
  //             },
  //           },
  //         });

  //         if (distributor?.settings?.[0]?.business_unit_id) {
  //           const businessUnit = await tx.business_unit.findFirst({
  //             where: {
  //               id: distributor.settings[0].business_unit_id,
  //               is_deleted: false,
  //             },
  //             select: {
  //               organization_id: true,
  //             },
  //           });

  //           if (businessUnit?.organization_id) {
  //             orgRecord = await tx.organization.findFirst({
  //               where: {
  //                 id: businessUnit.organization_id,
  //                 is_deleted: false,
  //                 is_active: true,
  //               },
  //               select: {
  //                 reservation_expire_duration_mins: true,
  //               },
  //             });
  //           }
  //         }
  //       }

  //       if (!orgRecord) {
  //         throw new Error('Organization not found');
  //       }

  //       const newReservation = await tx.reservation.create({
  //         data: {
  //           terminal_id: terminal_id,
  //           customer_name: data.customer_name,
  //           email: data.email,
  //           phone: data.phone,
  //           expires_at: new Date(
  //             currentDate.getTime() + (orgRecord.reservation_expire_duration_mins ?? 0) * 60000,
  //           ),
  //           user_id: user?.id ?? null,
  //           source: data.source ?? 'DIRECT',
  //           external_distributor_id: data.external_distributor_id ?? null,
  //         },
  //       });

  //       final_reservation_id = newReservation.id;
  //       expire_date = newReservation.expires_at;
  //     }

  //     const taxesSummary: {
  //       reservation_item_tax_id: number;
  //       tax_name: string;
  //       tax_amount: number;
  //     }[] = [];

  //     if (data.reservation_items && data.reservation_items.length > 0) {
  //       for (const item of data.reservation_items) {
  //         const { unit_price, venue, is_tax_inclusive } = await getPrice(
  //           item.schedule_id ?? 0,
  //           item.ticket_class.id,
  //           item.ticket_type.id,
  //         );

  //         item.price = unit_price ?? 0;

  //         // console.log('unit_price', unit_price);
  //         // console.log('venue', venue);
  //         // console.log('is_tax_inclusive', is_tax_inclusive);

  //         // Fetch schedule with date and time_slot_range (start_time, end_time)
  //         let scheduleDate: Date | null = null;
  //         let scheduleStartTime: Date | null = null;
  //         let scheduleEndTime: Date | null = null;

  //         if (item.schedule_id) {
  //           const schedule = await tx.schedule.findFirst({
  //             where: {
  //               id: item.schedule_id,
  //               is_active: true,
  //             },
  //             select: {
  //               date: true,
  //               product_time_slot: {
  //                 select: {
  //                   time_slot_range: {
  //                     select: {
  //                       start_time: true,
  //                       end_time: true,
  //                     },
  //                   },
  //                 },
  //               },
  //             },
  //           });

  //           if (schedule) {
  //             scheduleDate = schedule.date;
  //             scheduleStartTime = schedule.product_time_slot?.time_slot_range?.start_time;
  //             scheduleEndTime = schedule.product_time_slot?.time_slot_range?.end_time;
  //           }
  //         }

  //         let taxesArr: {
  //           tax_type_id: number;
  //           tax_type: string;
  //           tax_value: number;
  //           tax_name: string;
  //           tax_amount?: number;
  //         }[] = [];

  //         // if the product is not tax inclusive, get the taxes for the venue
  //         if (!is_tax_inclusive) {
  //           if (!venue?.id || !venue?.type) {
  //             throw new Error('Product venue not found');
  //           }
  //           switch (venue?.type) {
  //             case VenueType.BUSINESS_UNIT: {
  //               const businessUnitTaxes = await tx.business_unit_tax_type.findMany({
  //                 where: {
  //                   business_unit_id: venue.id,
  //                   is_deleted: false,
  //                   is_active: true,
  //                 },
  //                 select: {
  //                   tax_type_id: true,
  //                   tax_type: {
  //                     select: {
  //                       type: true,
  //                       value: true,
  //                       name: true,
  //                     },
  //                   },
  //                 },
  //               });

  //               const taxes = businessUnitTaxes.map((tax: any) => ({
  //                 tax_type_id: tax.tax_type_id,
  //                 tax_type: tax.tax_type.type,
  //                 tax_value: tax.tax_type.value,
  //                 tax_name: tax.tax_type.name,
  //               }));

  //               console.log('businessUnitTaxes', taxes);

  //               taxesArr = taxes;

  //               break;
  //             }
  //             case VenueType.LOCATION: {
  //               const locationTaxes = await tx.location_tax_type.findMany({
  //                 where: {
  //                   location_id: venue.id,
  //                   is_deleted: false,
  //                   is_active: true,
  //                 },
  //                 select: {
  //                   tax_type_id: true,
  //                   tax_type: {
  //                     select: {
  //                       type: true,
  //                       value: true,
  //                       name: true,
  //                     },
  //                   },
  //                 },
  //               });

  //               const taxes = locationTaxes.map((tax: any) => ({
  //                 tax_type_id: tax.tax_type_id,
  //                 tax_type: tax.tax_type.type,
  //                 tax_value: tax.tax_type.value,
  //                 tax_name: tax.tax_type.name,
  //               }));

  //               console.log('locationTaxes', taxes);

  //               taxesArr = taxes;

  //               break;
  //             }
  //             case VenueType.SUB_LOCATION: {
  //               const subLocationTaxes = await tx.sub_location_tax_type.findMany({
  //                 where: {
  //                   sub_location_id: venue.id,
  //                   is_deleted: false,
  //                   is_active: true,
  //                 },
  //                 select: {
  //                   tax_type_id: true,
  //                   tax_type: {
  //                     select: {
  //                       type: true,
  //                       value: true,
  //                       name: true,
  //                     },
  //                   },
  //                 },
  //               });

  //               const taxes = subLocationTaxes.map((tax: any) => ({
  //                 tax_type_id: tax.tax_type_id,
  //                 tax_type: tax.tax_type.type,
  //                 tax_value: tax.tax_type.value,
  //                 tax_name: tax.tax_type.name,
  //               }));

  //               console.log('subLocationTaxes', taxes);

  //               taxesArr = taxes;

  //               break;
  //             }
  //           }
  //         }

  //         let addonPrices: {
  //           addon_id: number;
  //           price: number;
  //           quantity: number;
  //         }[] = [];

  //         if (item.selected_addons && item.selected_addons.length > 0) {
  //           const addonIds = item.selected_addons.map(addon => addon.id);
  //           const addons = await tx.addon.findMany({
  //             where: {
  //               id: {
  //                 in: addonIds.map(Number),
  //               },
  //             },
  //           });

  //           addonPrices = addons.map(addon => ({
  //             addon_id: addon.id,
  //             price: Number(addon.price),
  //             quantity: item.selected_addons.find(a => a.id === addon.id)?.quantity ?? 0,
  //           }));

  //           console.log('addonPrices', addonPrices);
  //         }

  //         const totalAddonsPrice = addonPrices.reduce(
  //           (acc, addon) => acc + addon.price * addon.quantity,
  //           0,
  //         );

  //         console.log('totalAddonsPrice', totalAddonsPrice, typeof totalAddonsPrice);

  //         const taxableAmount = unit_price * item.quantity + totalAddonsPrice;

  //         // calculate the tax amount for each tax
  //         if (taxesArr.length > 0) {
  //           for (const tax of taxesArr) {
  //             const taxAmount =
  //               tax.tax_type === TaxType.PERCENTAGE
  //                 ? (tax.tax_value / 100) * taxableAmount
  //                 : tax.tax_value;

  //             tax.tax_amount = taxAmount;
  //           }
  //         }

  //         console.log('taxesArr after calculation', taxesArr);

  //         const totalTaxAmount = taxesArr.reduce((acc, tax) => acc + (tax.tax_amount ?? 0), 0);

  //         // calculate the total price of the item
  //         const totalPrice = unit_price ? taxableAmount + totalTaxAmount : 0;

  //         console.log('totalPrice', totalPrice, typeof totalPrice);

  //         // upsert the reservation item
  //         const reservationItem = await tx.reservation_item.upsert({
  //           where: {
  //             reservation_item_unique: {
  //               reservation_id: final_reservation_id,
  //               schedule_id: item.schedule_id ?? 0,
  //               product_id: item.product_id,
  //               ticket_class_id: item.ticket_class.id,
  //               ticket_type_id: item.ticket_type.id,
  //             },
  //           },
  //           update: {
  //             quantity: item.quantity,
  //             unit_price: unit_price,
  //             total_price: totalPrice,
  //             tax_amount: totalTaxAmount,
  //             is_deleted: item.is_deleted,
  //             addon_amount: totalAddonsPrice,
  //             date: scheduleDate,
  //             start_time: scheduleStartTime,
  //             end_time: scheduleEndTime,
  //           },
  //           create: {
  //             reservation_id: final_reservation_id,
  //             schedule_id: item.schedule_id ?? 0,
  //             product_id: item.product_id,
  //             ticket_class_id: item.ticket_class.id,
  //             ticket_type_id: item.ticket_type.id,
  //             quantity: item.quantity,
  //             unit_price: unit_price,
  //             total_price: totalPrice,
  //             tax_amount: totalTaxAmount,
  //             is_deleted: item.is_deleted,
  //             addon_amount: totalAddonsPrice,
  //             date: scheduleDate,
  //             start_time: scheduleStartTime,
  //             end_time: scheduleEndTime,
  //           },
  //           select: {
  //             id: true,
  //           },
  //         });

  //         // if there are taxes, upsert the taxes for the reservation item
  //         if (taxesArr.length > 0 && !is_tax_inclusive) {
  //           for (const tax of taxesArr) {
  //             // update tax amount in reservation item
  //             const updatedTax = await tx.reservation_item_tax.upsert({
  //               where: {
  //                 reservation_item_tax_unique: {
  //                   reservation_item_id: reservationItem.id,
  //                   tax_type_id: tax.tax_type_id,
  //                 },
  //               },
  //               create: {
  //                 reservation_id: final_reservation_id,
  //                 reservation_item_id: reservationItem.id,
  //                 tax_type_id: tax.tax_type_id,
  //                 tax_nature: tax.tax_type as TaxType,
  //                 tax_value: tax.tax_value,
  //                 tax_amount: tax.tax_amount,
  //               },
  //               update: {
  //                 reservation_id: final_reservation_id,
  //                 tax_nature: tax.tax_type as TaxType,
  //                 tax_value: tax.tax_value,
  //                 is_active: true,
  //                 is_deleted: false,
  //                 tax_amount: tax.tax_amount,
  //               },
  //               select: {
  //                 id: true,
  //                 tax_type_id: true,
  //                 tax_value: true,
  //                 tax_amount: true,
  //               },
  //             });

  //             taxesSummary.push({
  //               reservation_item_tax_id: updatedTax.id,
  //               tax_name:
  //                 tax.tax_name + ' - ' + tax.tax_value + (tax.tax_type === 'PERCENTAGE' ? '%' : ''),
  //               tax_amount: Number(updatedTax.tax_amount ?? 0),
  //             });

  //             // remove other taxes for this reservation item
  //             await tx.reservation_item_tax.updateMany({
  //               where: {
  //                 reservation_item_id: reservationItem.id,
  //                 tax_type_id: {
  //                   not: tax.tax_type_id,
  //                 },
  //               },
  //               data: {
  //                 is_active: false,
  //                 is_deleted: true,
  //               },
  //             });
  //           }
  //         }

  //         // if there are addons, upsert the addons for the reservation item
  //         if (addonPrices.length > 0) {
  //           for (const addon of addonPrices) {
  //             await tx.reservation_item_addons.upsert({
  //               where: {
  //                 reservation_item_addons_unique: {
  //                   reservation_item_id: reservationItem.id,
  //                   addon_id: addon.addon_id,
  //                 },
  //               },
  //               create: {
  //                 product_id: item.product_id,
  //                 reservation_id: final_reservation_id,
  //                 reservation_item_id: reservationItem.id,
  //                 addon_id: addon.addon_id,
  //                 unit_price: addon.price,
  //                 quantity: addon.quantity,
  //                 total_price: addon.price * addon.quantity,
  //               },
  //               update: {
  //                 reservation_id: final_reservation_id,
  //                 addon_id: addon.addon_id,
  //                 unit_price: addon.price,
  //                 quantity: addon.quantity,
  //                 total_price: addon.price * addon.quantity,
  //               },
  //             });
  //           }
  //         }
  //       }

  //       // get the reservation items
  //       const finalReservationItems = await tx.reservation_item.findMany({
  //         where: {
  //           reservation_id: final_reservation_id,
  //           is_deleted: false,
  //           is_active: true,
  //         },
  //         select: {
  //           quantity: true,
  //           unit_price: true,
  //           tax_amount: true,
  //           total_price: true,
  //           addon_amount: true,
  //         },
  //       });

  //       // calculate the sub total of the reservation
  //       sub_total = finalReservationItems.reduce(
  //         (acc, item) =>
  //           acc +
  //           (item.unit_price
  //             ? Number(item.unit_price) * Number(item.quantity) + Number(item.addon_amount)
  //             : 0),
  //         0,
  //       );

  //       // calculate the tax amount of the reservation
  //       tax_amount = finalReservationItems.reduce(
  //         (acc, item) => acc + (item.tax_amount ? Number(item.tax_amount) : 0),
  //         0,
  //       );

  //       // calculate the discount amount of the reservation
  //       discount_amount = 0;

  //       // calculate the grand total of the reservation
  //       grand_total = sub_total + tax_amount - discount_amount;

  //       // Update reservation with calculated totals
  //       await tx.reservation.update({
  //         where: {
  //           id: final_reservation_id,
  //         },
  //         data: {
  //           customer_name: data.customer_name,
  //           email: data.email,
  //           phone: data.phone,
  //           user_id: user?.id ?? null,
  //           source: data.source ?? 'DIRECT',
  //           external_distributor_id: data.external_distributor_id ?? null,
  //           sub_total: sub_total,
  //           tax_amount: tax_amount,
  //           discount_amount: discount_amount,
  //           grand_total: grand_total,
  //         },
  //       });
  //     }

  //     return {
  //       reservation_id: final_reservation_id,
  //       expiry_time: expire_date,
  //       reservation_items: data.reservation_items?.filter(item => !item.is_deleted),
  //       summary: {
  //         sub_total: sub_total,
  //         taxes: taxesSummary,
  //         discounts: [],
  //         grand_total: grand_total,
  //       },
  //     };
  //   });

  //   return transaction;
  // }

  async upsertReservation(
    user: AuthenticatedRequest['user'] | null,
    data: UpsertReservationPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const organization = user?.data_scope?.organization;
    const terminal_id = user?.token_record?.terminal_id;

    return prisma.$transaction(async tx => {
      let final_reservation_id: number;
      let expire_date: Date | null = null;

      let sub_total = 0;
      let tax_amount = 0;
      let discount_amount = 0;
      let grand_total = 0;

      /* ------------------------------------------------------------------ */
      /* RESERVATION CREATE / FETCH                                          */
      /* ------------------------------------------------------------------ */

      if (data.reservation_id) {
        const existingReservation = await tx.reservation.findFirst({
          where: {
            id: Number(data.reservation_id),
            is_deleted: false,
            is_active: true,
            expires_at: { gt: currentDate },
          },
        });

        if (!existingReservation) {
          throw new Error('Reservation not found or expired');
        }

        final_reservation_id = existingReservation.id;
        expire_date = existingReservation.expires_at;
      } else {
        let orgRecord = null;

        if (organization) {
          orgRecord = await tx.organization.findFirst({
            where: { id: organization, is_deleted: false, is_active: true },
            select: { reservation_expire_duration_mins: true },
          });
        } else if (data.source === 'EXTERNAL' && data.external_distributor_id) {
          const distributor = await tx.distributor.findFirst({
            where: { id: data.external_distributor_id, is_deleted: false },
            include: {
              settings: {
                take: 1,
                where: { is_deleted: false },
              },
            },
          });

          const buId = distributor?.settings?.[0]?.business_unit_id;
          if (buId) {
            const bu = await tx.business_unit.findFirst({
              where: { id: buId, is_deleted: false },
              select: { organization_id: true },
            });

            if (bu?.organization_id) {
              orgRecord = await tx.organization.findFirst({
                where: {
                  id: bu.organization_id,
                  is_deleted: false,
                  is_active: true,
                },
                select: { reservation_expire_duration_mins: true },
              });
            }
          }
        }

        if (!orgRecord) throw new Error('Organization not found');

        const newReservation = await tx.reservation.create({
          data: {
            terminal_id,
            customer_name: data.customer_name,
            email: data.email,
            phone: data.phone,
            expires_at: new Date(
              currentDate.getTime() + (orgRecord.reservation_expire_duration_mins ?? 0) * 60000,
            ),
            user_id: user?.id ?? null,
            source: data.source ?? 'DIRECT',
            external_distributor_id: data.external_distributor_id ?? null,
          },
        });

        final_reservation_id = newReservation.id;
        expire_date = newReservation.expires_at;
      }

      /* ------------------------------------------------------------------ */
      /* ITEMS PROCESSING                                                    */
      /* ------------------------------------------------------------------ */

      const taxesSummary: {
        reservation_item_tax_id: number;
        tax_name: string;
        tax_amount: number;
      }[] = [];

      if (data.reservation_items?.length) {
        for (const item of data.reservation_items) {
          const { unit_price, venue, is_tax_inclusive } = await getPrice(
            item.schedule_id ?? 0,
            item.ticket_class.id,
            item.ticket_type.id,
          );

          const baseItemPrice = (unit_price ?? 0) * item.quantity;

          /* ------------------- Schedule Info ------------------- */

          let scheduleDate = null;
          let scheduleStartTime = null;
          let scheduleEndTime = null;

          if (item.schedule_id) {
            const schedule = await tx.schedule.findFirst({
              where: { id: item.schedule_id, is_active: true },
              select: {
                date: true,
                product_time_slot: {
                  select: {
                    time_slot_range: {
                      select: { start_time: true, end_time: true },
                    },
                  },
                },
              },
            });

            if (schedule) {
              scheduleDate = schedule.date;
              scheduleStartTime = schedule.product_time_slot?.time_slot_range?.start_time;
              scheduleEndTime = schedule.product_time_slot?.time_slot_range?.end_time;
            }
          }

          /* ------------------- Taxes ------------------- */

          if (!venue?.id || !venue?.type) {
            throw new Error('Product venue not found');
          }

          let taxesArr: {
            tax_type_id: number;
            tax_type: TaxType;
            tax_value: number;
            tax_name: string;
            tax_amount?: number;
          }[] = [];

          switch (venue?.type) {
            case VenueType.BUSINESS_UNIT: {
              const businessUnitTaxes = await tx.business_unit_tax_type.findMany({
                where: {
                  business_unit_id: venue.id,
                  is_deleted: false,
                  is_active: true,
                },
                select: {
                  tax_type_id: true,
                  tax_type: {
                    select: {
                      type: true,
                      value: true,
                      name: true,
                    },
                  },
                },
              });

              const taxes = businessUnitTaxes.map((tax: any) => ({
                tax_type_id: tax.tax_type_id,
                tax_type: tax.tax_type.type,
                tax_value: tax.tax_type.value,
                tax_name: tax.tax_type.name,
              }));

              console.log('businessUnitTaxes', taxes);

              taxesArr = taxes;

              break;
            }
            case VenueType.LOCATION: {
              const locationTaxes = await tx.location_tax_type.findMany({
                where: {
                  location_id: venue.id,
                  is_deleted: false,
                  is_active: true,
                },
                select: {
                  tax_type_id: true,
                  tax_type: {
                    select: {
                      type: true,
                      value: true,
                      name: true,
                    },
                  },
                },
              });

              const taxes = locationTaxes.map((tax: any) => ({
                tax_type_id: tax.tax_type_id,
                tax_type: tax.tax_type.type,
                tax_value: tax.tax_type.value,
                tax_name: tax.tax_type.name,
              }));

              console.log('locationTaxes', taxes);

              taxesArr = taxes;

              break;
            }
            case VenueType.SUB_LOCATION: {
              const subLocationTaxes = await tx.sub_location_tax_type.findMany({
                where: {
                  sub_location_id: venue.id,
                  is_deleted: false,
                  is_active: true,
                },
                select: {
                  tax_type_id: true,
                  tax_type: {
                    select: {
                      type: true,
                      value: true,
                      name: true,
                    },
                  },
                },
              });

              const taxes = subLocationTaxes.map((tax: any) => ({
                tax_type_id: tax.tax_type_id,
                tax_type: tax.tax_type.type,
                tax_value: tax.tax_type.value,
                tax_name: tax.tax_type.name,
              }));

              console.log('subLocationTaxes', taxes);

              taxesArr = taxes;

              break;
            }
          }

          /* ------------------- Addons ------------------- */

          let addonAmount = 0;

          if (item.selected_addons?.length) {
            const addons = await tx.addon.findMany({
              where: { id: { in: item.selected_addons.map(a => a.id) } },
            });

            addonAmount = addons.reduce((sum, addon) => {
              const qty = item.selected_addons.find(a => a.id === addon.id)?.quantity ?? 0;
              return sum + Number(addon.price) * qty;
            }, 0);
          }

          /* ------------------- TAX CALCULATION ------------------- */

          let taxableAmount = baseItemPrice + addonAmount;
          let totalTaxAmount = 0;
          let totalPrice = 0;

          if (is_tax_inclusive) {
            const percentageTaxes = taxesArr.filter(t => t.tax_type === TaxType.PERCENTAGE);
            const fixedTaxes = taxesArr.filter(t => t.tax_type === TaxType.FIXED);

            const totalPercent = percentageTaxes.reduce((a, t) => a + t.tax_value, 0);
            const totalFixed = fixedTaxes.reduce((a, t) => a + t.tax_value, 0);

            const baseAmount =
              totalPercent > 0
                ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
                : taxableAmount - totalFixed;

            taxableAmount = baseAmount;

            for (const tax of taxesArr) {
              tax.tax_amount =
                tax.tax_type === TaxType.PERCENTAGE
                  ? (tax.tax_value / 100) * baseAmount
                  : tax.tax_value;
            }

            totalTaxAmount = taxesArr.reduce((a, t) => a + (t.tax_amount ?? 0), 0);
            totalPrice = baseAmount + totalTaxAmount;
          } else {
            for (const tax of taxesArr) {
              tax.tax_amount =
                tax.tax_type === TaxType.PERCENTAGE
                  ? (tax.tax_value / 100) * taxableAmount
                  : tax.tax_value;
            }

            totalTaxAmount = taxesArr.reduce((a, t) => a + (t.tax_amount ?? 0), 0);
            totalPrice = taxableAmount + totalTaxAmount;
          }

          /* ------------------- UPSERT ITEM ------------------- */

          const reservationItem = await tx.reservation_item.upsert({
            where: {
              reservation_item_unique: {
                reservation_id: final_reservation_id,
                schedule_id: item.schedule_id ?? 0,
                product_id: item.product_id,
                ticket_class_id: item.ticket_class.id,
                ticket_type_id: item.ticket_type.id,
              },
            },
            update: {
              quantity: item.quantity,
              unit_price,
              total_price: totalPrice,
              tax_amount: totalTaxAmount,
              addon_amount: addonAmount,
              date: scheduleDate,
              start_time: scheduleStartTime,
              end_time: scheduleEndTime,
              is_deleted: item.is_deleted,
              is_tax_exclusive: !is_tax_inclusive,
            },
            create: {
              reservation_id: final_reservation_id,
              schedule_id: item.schedule_id ?? 0,
              product_id: item.product_id,
              ticket_class_id: item.ticket_class.id,
              ticket_type_id: item.ticket_type.id,
              quantity: item.quantity,
              unit_price,
              total_price: totalPrice,
              tax_amount: totalTaxAmount,
              addon_amount: addonAmount,
              date: scheduleDate,
              start_time: scheduleStartTime,
              end_time: scheduleEndTime,
              is_deleted: item.is_deleted,
              is_tax_exclusive: !is_tax_inclusive,
            },
            select: { id: true },
          });

          /* ------------------- ITEM TAX UPSERT ------------------- */

          for (const tax of taxesArr) {
            const savedTax = await tx.reservation_item_tax.upsert({
              where: {
                reservation_item_tax_unique: {
                  reservation_item_id: reservationItem.id,
                  tax_type_id: tax.tax_type_id,
                },
              },
              create: {
                reservation_id: final_reservation_id,
                reservation_item_id: reservationItem.id,
                tax_type_id: tax.tax_type_id,
                tax_nature: tax.tax_type,
                tax_value: tax.tax_value,
                tax_amount: tax.tax_amount,
              },
              update: {
                tax_value: tax.tax_value,
                tax_amount: tax.tax_amount,
                is_active: true,
                is_deleted: false,
              },
            });

            taxesSummary.push({
              reservation_item_tax_id: savedTax.id,
              tax_name:
                tax.tax_name +
                ' ' +
                tax.tax_value +
                (tax.tax_type === TaxType.PERCENTAGE ? '%' : ''),
              tax_amount: Number(savedTax.tax_amount ?? 0),
            });
          }

          /* ------------------- Addons ------------------- */

          if (item.selected_addons?.length > 0) {
            for (const addon of item.selected_addons) {
              await tx.reservation_item_addons.upsert({
                where: {
                  reservation_item_addons_unique: {
                    reservation_item_id: reservationItem.id,
                    addon_id: addon.id,
                  },
                },
                update: {
                  reservation_id: final_reservation_id,
                  reservation_item_id: reservationItem.id,
                  addon_id: addon.id,
                  unit_price: addon.price,
                  quantity: addon.quantity,
                  total_price: addon.price * addon.quantity,
                },
                create: {
                  reservation_id: final_reservation_id,
                  reservation_item_id: reservationItem.id,
                  addon_id: addon.id,
                  unit_price: addon.price,
                  quantity: addon.quantity,
                  total_price: addon.price * addon.quantity,
                  product_id: item.product_id,
                },
              });
            }
          }
        }
      }

      /* ------------------------------------------------------------------ */
      /* FINAL TOTALS                                                        */
      /* ------------------------------------------------------------------ */

      const finalItems = await tx.reservation_item.findMany({
        where: { reservation_id: final_reservation_id, is_deleted: false },
        select: {
          quantity: true,
          unit_price: true,
          addon_amount: true,
          tax_amount: true,
          is_tax_exclusive: true,
        },
      });

      sub_total = finalItems.reduce((acc, item) => {
        const base =
          Number(item.unit_price) * Number(item.quantity) + Number(item.addon_amount || 0);

        return item.is_tax_exclusive ? acc + base : acc + (base - Number(item.tax_amount || 0));
      }, 0);

      tax_amount = finalItems.reduce((acc, item) => acc + Number(item.tax_amount || 0), 0);

      discount_amount = 0;
      grand_total = sub_total + tax_amount - discount_amount;

      await tx.reservation.update({
        where: { id: final_reservation_id },
        data: {
          sub_total,
          tax_amount,
          discount_amount,
          grand_total,
        },
      });

      return {
        reservation_id: final_reservation_id,
        expiry_time: expire_date,
        reservation_items: data.reservation_items?.filter(item => !item.is_deleted),
        summary: {
          sub_total,
          taxes: taxesSummary,
          discounts: [],
          grand_total,
        },
      };
    });
  }

  async holdReservation(user: AuthenticatedRequest['user'], reservationId: number): Promise<any> {
    const currentDate = new Date();
    const { organization } = user.data_scope;
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
        hold_count: true,
        expires_at: true,
        created_at: true,
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation not found or expired');
    }

    const orgRecord = await prisma.organization.findFirst({
      where: {
        id: organization,
        is_deleted: false,
        is_active: true,
      },
      select: {
        reservation_hold_duration_mins: true,
      },
    });

    if (!orgRecord) {
      throw new Error('Organization not found');
    }

    const updatedReservation = await prisma.reservation.update({
      where: { id: existingReservation.id },
      data: {
        status: reservation_status.ON_HOLD,
        hold_count: {
          increment: 1,
        },
        expires_at: {
          set: new Date(
            existingReservation.created_at.getTime() +
            (orgRecord.reservation_hold_duration_mins ?? 0) * 60000,
          ),
        },
      },
    });

    return {
      reservation_id: updatedReservation.id,
      expire_date: updatedReservation.expires_at,
    };
  }

  async cancelReservation(reservationId: number): Promise<any> {
    // const currentDate = new Date();
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        // expires_at: {
        //   gte: currentDate,
        // },
      },
      select: {
        id: true,
        hold_count: true,
        expires_at: true,
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation not found or expired or already cancelled');
    }

    await prisma.$transaction(async tx => {
      await tx.reservation_item.updateMany({
        where: {
          reservation_id: existingReservation.id,
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });

      await tx.reservation.update({
        where: { id: existingReservation.id },
        data: {
          status: reservation_status.CANCELLED,
          is_active: false,
        },
      });
    });
  }

  async createTransaction(
    user: AuthenticatedRequest['user'],
    reservationId: number,
    payload: CreateTransactionPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const { currency_id, terminal_id } = user.token_record;
    // if (!terminal_id) {
    //   throw new Error('Terminal not assigned to the user');
    // }
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,

        status: reservation_status.ACTIVE,
        expires_at: {
          gte: currentDate,
        },
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation not found or expired or already cancelled');
    }

    // Validate capacity for reservation items
    const reservationItems = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        schedule_id: true,
        product_id: true,
        ticket_class_id: true,
        quantity: true,
      },
    });

    if (reservationItems.length === 0) {
      throw new Error('Reservation has no items');
    }

    // Fetch capacity records for all reservation items
    const scheduleIds = reservationItems.map(item => item.schedule_id);
    const productIds = [...new Set(reservationItems.map(item => item.product_id))];
    const ticketClassIds = [...new Set(reservationItems.map(item => item.ticket_class_id))];

    const capacityRecords = await prisma.schedule_capacity_record.findMany({
      where: {
        schedule_id: { in: scheduleIds },
        product_id: { in: productIds },
        ticket_class_id: { in: ticketClassIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        schedule_id: true,
        product_id: true,
        ticket_class_id: true,
        remaining_capacity: true,
        is_flexible: true,
      },
    });

    // Create a map for quick lookup: key = `${schedule_id}_${product_id}_${ticket_class_id}`
    const capacityMap = new Map<string, any>();
    for (const record of capacityRecords) {
      const key = `${record.schedule_id}_${record.product_id}_${record.ticket_class_id}`;
      capacityMap.set(key, record);
    }

    // Validate capacity for each reservation item
    for (const item of reservationItems) {
      const key = `${item.schedule_id}_${item.product_id}_${item.ticket_class_id}`;
      const capacityRecord = capacityMap.get(key);

      if (!capacityRecord) {
        throw new Error(
          `Capacity record not found for schedule ${item.schedule_id}, product ${item.product_id}, ticket class ${item.ticket_class_id}`,
        );
      }

      // Check if flexible capacity - if so, we need to check all ticket classes for this schedule/product
      if (capacityRecord.is_flexible) {
        // For flexible capacity, get all capacity records for this schedule and product
        const flexibleCapacityRecords = capacityRecords.filter(
          r => r.schedule_id === item.schedule_id && r.product_id === item.product_id,
        );

        // Sum up remaining capacity across all ticket classes
        const totalRemainingCapacity = flexibleCapacityRecords.reduce(
          (sum, record) => sum + (record.remaining_capacity ?? 0),
          0,
        );

        if (totalRemainingCapacity < item.quantity) {
          throw new Error(
            `Insufficient capacity. Required: ${item.quantity}, Available: ${totalRemainingCapacity}`,
          );
        }
      } else {
        // Fixed capacity - check only this ticket class
        if (capacityRecord.remaining_capacity < item.quantity) {
          throw new Error(
            `Insufficient capacity for ticket class ${item.ticket_class_id}. Required: ${item.quantity}, Available: ${capacityRecord.remaining_capacity}`,
          );
        }
      }
    }

    let customerId = null;
    let customerData: any = null;
    const existingCustomer = await prisma.customer.findFirst({
      where: {
        email: payload.email,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!existingCustomer) {
      const newCustomer = await prisma.customer.create({
        data: {
          email: payload.email,
          phone: payload.phone,
          name: payload.customer_name ?? '',
        },
      });
      customerId = newCustomer.id;
      customerData = newCustomer;
    } else {
      customerId = existingCustomer.id;
      customerData = existingCustomer;
    }

    const transaction = await prisma.transaction_master.create({
      data: {
        reservation_id: reservationId,
        user_id: user.id,
        customer_id: customerId,
        payment_mode_id: payload.payment_mode_id,
        terminal_id: terminal_id,
        currency_id: currency_id,
        sub_total: existingReservation.sub_total,
        tax_amount: existingReservation.tax_amount,
        discount_amount: existingReservation.discount_amount,
        grand_total: existingReservation.grand_total,
        payment_date: currentDate,
        payment_notes: payload.payment_notes,
        payment_status: payment_status.PAID,
      },
    });

    await prisma.reservation.update({
      where: { id: reservationId },
      data: {
        status: reservation_status.CONVERTED,
        customer_name: customerData.name,
        email: customerData.email,
        phone: customerData.phone,
      },
    });

    // Create booking record
    await this.createBookingRecord(transaction.id, reservationId);
    await this.createCourseEnrollment(reservationId);

    return transaction;
  }

  // async createCourseEnrollment(transactionId: number): Promise<void> {
  //   // get all reservation items with product type as COURSE from transaction
  //   const transaction = await prisma.transaction_master.findFirst({
  //     where: { id: transactionId, is_active: true, is_deleted: false, payment_status: payment_status.PAID },
  //     select: {
  //       reservation: {
  //         select: {
  //           reservation_items: {
  //             select: {
  //               course_flexible_start_date: true,
  //               quantity: true,
  //               schedule: {
  //                 select: {
  //                   time_slots: true
  //                 }
  //               },
  //               product: {
  //                 select: {
  //                   id: true,
  //                   product_type: true,
  //                   course_type: true,
  //                   start_date: true,
  //                   end_date: true,
  //                   total_days: true,
  //                   days_of_week: true,
  //                   business_unit_id: true,
  //                   max_capacity: true,
  //                   courseInstructors: {
  //                     select: {
  //                       instructor: {
  //                         select: {
  //                           id: true,
  //                         }
  //                       }
  //                     }
  //                   }
  //                 }
  //               }
  //             }
  //           }
  //         }
  //       }
  //     }
  //   })

  //   if (!transaction || !transaction.reservation) {
  //     console.error('Transaction or reservation not found');
  //     return;
  //   }

  //   const reservation = transaction.reservation;
  //   const reservationItems = reservation.reservation_items || [];

  //   if (reservationItems.length === 0) {
  //     console.error('Reservation has no items');
  //     return;
  //   }

  //   const courseReservationItems = reservationItems.filter(item => item.product?.product_type === product_type.COURSE);

  //   if (courseReservationItems.length === 0) {
  //     console.error('Reservation has no course items');
  //     return;
  //   }

  //   for (const item of courseReservationItems) {
  //     // variables declaration and assignment
  //     const product = item.product;
  //     if (!product) continue;

  //     const {
  //       course_type,
  //       start_date,
  //       end_date,
  //       total_days,
  //       days_of_week,
  //       business_unit_id,
  //     } = product;

  //     if (!business_unit_id) {
  //       console.error('Business unit not found');
  //       continue;
  //     }

  //     const productTimeSlotId = item.schedule?.time_slots;

  //     const instructorIds = product.courseInstructors.map(instructor => instructor.instructor.id);

  //     // get time slot range id from product time slot id
  //     const productTimeSlotData = await prisma.product_time_slot.findFirst({
  //       where: {
  //         id: productTimeSlotId,
  //         is_deleted: false,
  //         is_active: true,
  //       },
  //       select: {
  //         time_slot_range_id: true
  //       }
  //     })

  //     if (!productTimeSlotData) {
  //       console.error('Product time slot not found');
  //       continue;
  //     }

  //     const timeSlotRangeId = productTimeSlotData.time_slot_range_id;

  //     const allowedDays = normalizeDays(days_of_week);
  //     let dates: string[] = [];

  //     // generate dates based on course type
  //     if (course_type === "FIXED" && start_date && end_date && allowedDays.length) {
  //       dates = generateFixedDates(moment(start_date).format("YYYY-MM-DD"), moment(end_date).format("YYYY-MM-DD"), allowedDays);
  //     }

  //     if (
  //       course_type === "FLEXIBLE" &&
  //       item.course_flexible_start_date &&
  //       total_days &&
  //       allowedDays.length
  //     ) {
  //       dates = generateFlexibleDates(
  //         moment(item.course_flexible_start_date).format("YYYY-MM-DD"),
  //         total_days,
  //         allowedDays
  //       );
  //     }

  //     if (dates.length === 0) {
  //       console.error('No dates found');
  //       continue;
  //     }

  //     console.log('dates ====>', JSON.stringify(dates));

  //     for (const date of dates) {
  //       const existingSchedule = await prisma.course_schedule.findFirst({
  //         where: {
  //           course_id: product.id,
  //           business_unit_id: business_unit_id,
  //           time_slot_id: timeSlotRangeId,
  //           date: {
  //             gte: moment(date, "DD-MM-YYYY").startOf("day").toDate(),
  //             lt: moment(date, "DD-MM-YYYY").endOf("day").toDate(),
  //           },
  //           is_deleted: false,
  //           is_active: true,
  //           schedule_type: schedule_type.COURSE,
  //         }
  //       })

  //       if (existingSchedule) {
  //         await prisma.course_schedule_customer_mapper.create({
  //           data: {
  //             course_schedule_id: existingSchedule.id,
  //             transaction_id: transactionId,
  //             status: course_schedule_transaction_status.PENDING,
  //           }
  //         })

  //         if (existingSchedule.schedule_Status !== schedule_Status.BOOKED) {
  //           await prisma.course_schedule.update({
  //             where: { id: existingSchedule.id },
  //             data: { schedule_Status: schedule_Status.BOOKED }
  //           })
  //         }
  //       } else {
  //         const instructors = await prisma.users.findMany({
  //           where: {
  //             id: { in: instructorIds },
  //             is_active: true,
  //             is_deleted: false,
  //             is_instructor: true,
  //           },
  //           select: {
  //             id: true,
  //             shift_start_time: true,
  //             shift_end_time: true,
  //           }
  //         });

  //         const slot = await prisma.time_slot_range.findUnique({
  //           where: { id: timeSlotRangeId },
  //           select: { start_time: true, end_time: true }
  //         });





  //         const newSchedule = await prisma.course_schedule.create({
  //           data: {
  //             course_id: product.id,
  //             business_unit_id: business_unit_id,
  //             time_slot_id: timeSlotRangeId,
  //             date: moment(date, "DD-MM-YYYY").startOf("day").toDate(),
  //             schedule_type: schedule_type.COURSE,
  //             schedule_Status: schedule_Status.BOOKED,
  //           }
  //         })

  //         await prisma.course_schedule_customer_mapper.create({
  //           data: {
  //             course_schedule_id: newSchedule.id,
  //             transaction_id: transactionId,
  //             status: course_schedule_transaction_status.PENDING,
  //           }
  //         })
  //       }
  //     }
  //   }

  // }

  async createCourseEnrollment(transactionId: number): Promise<void> {
    await prisma.$transaction(async (tx) => {

      const transaction = await tx.transaction_master.findFirst({
        where: { id: transactionId, is_active: true, is_deleted: false, payment_status: payment_status.PAID },
        select: {
          reservation: {
            select: {
              reservation_items: {
                select: {
                  course_flexible_start_date: true,
                  quantity: true,
                  schedule: { select: { time_slots: true } },
                  product: {
                    select: {
                      id: true,
                      product_type: true,
                      course_type: true,
                      start_date: true,
                      end_date: true,
                      total_days: true,
                      days_of_week: true,
                      business_unit_id: true,
                      max_capacity: true,
                      courseInstructors: { select: { instructor: { select: { id: true } } } }
                    }
                  }
                }
              }
            }
          }
        }
      });

      if (!transaction?.reservation) return;

      const courseItems = transaction.reservation.reservation_items
        .filter(i => i.product?.product_type === product_type.COURSE);

      for (const item of courseItems) {

        const product = item.product!;
        const instructorIds = product.courseInstructors.map(i => i.instructor.id);

        console.log('hit===>0.1', instructorIds);

        const slot = await tx.product_time_slot.findFirst({
          where: { id: item.schedule?.time_slots, is_deleted: false, is_active: true },
          select: { time_slot_range_id: true }
        });
        if (!slot) continue;

        const timeSlotRangeId = slot.time_slot_range_id;

        const allowedDays = normalizeDays(product.days_of_week);
        let dates: string[] = [];

        if (product.course_type === "FIXED" && product.start_date && product.end_date) {
          dates = generateFixedDates(moment(product.start_date).format("YYYY-MM-DD"), moment(product.end_date).format("YYYY-MM-DD"), allowedDays);
        }

        if (product.course_type === "FLEXIBLE" && item.course_flexible_start_date) {
          dates = generateFlexibleDates(moment(item.course_flexible_start_date).format("YYYY-MM-DD"), product.total_days!, allowedDays);
        }

        const instructors = await tx.users.findMany({
          where: { id: { in: instructorIds }, is_active: true, is_deleted: false, is_instructor: true },
          select: { id: true, shift_start_time: true, shift_end_time: true }
        });
        console.log('hit===>0.2', instructors);

        const slotRange = await tx.time_slot_range.findUnique({
          where: { id: timeSlotRangeId },
          select: { start_time: true, end_time: true }
        });

        for (const date of dates) {

          const dayStart = moment(date, "DD-MM-YYYY").startOf("day");
          const scheduleStart = dayStart.clone().set({
            hour: moment(slotRange!.start_time).hour(),
            minute: moment(slotRange!.start_time).minute(),
          });
          const scheduleEnd = dayStart.clone().set({
            hour: moment(slotRange!.end_time).hour(),
            minute: moment(slotRange!.end_time).minute(),
          });
          console.log('hit===>0.3', scheduleStart, scheduleEnd);

          let schedule = await tx.course_schedule.findFirst({
            where: {
              course_id: product.id,
              business_unit_id: product.business_unit_id!,
              time_slot_id: timeSlotRangeId,
              date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
              schedule_type: schedule_type.COURSE,
              is_deleted: false,
              is_active: true
            }
          });

          if (!schedule) {
            console.log('hit===>1', instructors);

            const toMinutes = (m: moment.Moment) => m.hours() * 60 + m.minutes();

            // SHIFT FILTER
            // const shiftValid = instructors.filter(inst => {
            //   if (!inst.shift_start_time || !inst.shift_end_time) return true;
            //   return scheduleStart.isSameOrAfter(moment(inst.shift_start_time)) &&
            //     scheduleEnd.isSameOrBefore(moment(inst.shift_end_time));
            // });
            const shiftValid = instructors.filter(inst => {
              if (!inst.shift_start_time || !inst.shift_end_time) return true;
            
              const shiftStart = moment(inst.shift_start_time);
              const shiftEnd = moment(inst.shift_end_time);
            
              const scheduleStartMin = toMinutes(scheduleStart);
              const scheduleEndMin = toMinutes(scheduleEnd);
            
              const shiftStartMin = toMinutes(shiftStart);
              const shiftEndMin = toMinutes(shiftEnd);
            
              // Normal shift (e.g., 08:00 → 18:00)
              if (shiftStartMin <= shiftEndMin) {
                return scheduleStartMin >= shiftStartMin && scheduleEndMin <= shiftEndMin;
              }
            
              // Overnight shift (e.g., 22:00 → 06:00)
              return (
                scheduleStartMin >= shiftStartMin || scheduleEndMin <= shiftEndMin
              );
            });

            console.log('hit===>2', shiftValid);

            // CLASH FILTER
            const busy = await tx.course_schedule.findMany({
              where: {
                instructor_id: { in: shiftValid.map(i => i.id) },
                date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
                is_deleted: false,
                is_active: true,
                time_slot_id: timeSlotRangeId
              },
              select: { instructor_id: true }
            });

            console.log('hit===>3',busy);

            const busySet = new Set(busy.map(b => b.instructor_id));
            console.log('hit===>3.1', busySet);
            const available = shiftValid.filter(i => !busySet.has(i.id));
            console.log('hit===>3.2', available);

            console.log('hit===>4');

            // ROUND ROBIN
            let chosenInstructor: number | null = null;

            if (available && available.length) {
              console.log('hit===>4.1');
              const rotation = await tx.instructor_rotation.findUnique({ where: { course_id: product.id } });

              if (!rotation) {
                console.log('hit===>4.2');
                chosenInstructor = available[0]?.id ?? null;
              } else {
                console.log('hit===>4.3');
                const idx = available.findIndex(i => i.id === rotation.last_instructor_id);
                chosenInstructor = available[(idx + 1) % available.length]?.id ?? null;
              }

              if (chosenInstructor) {
                console.log('hit===>4.4');
                await tx.instructor_rotation.upsert({
                  where: { course_id: product.id },
                  update: { last_instructor_id: chosenInstructor },
                  create: { course_id: product.id, last_instructor_id: chosenInstructor }
                });
              }
            }

            console.log('hit===>5');

            schedule = await tx.course_schedule.create({
              data: {
                course_id: product.id,
                business_unit_id: product.business_unit_id!,
                time_slot_id: timeSlotRangeId,
                date: dayStart.toDate(),
                schedule_type: schedule_type.COURSE,
                schedule_Status: schedule_Status.BOOKED,
                instructor_id: chosenInstructor ?? null
              }
            });
          }
          console.log('hit===>6');

          await tx.course_schedule_customer_mapper.create({
            data: {
              course_schedule_id: schedule.id,
              transaction_id: transactionId,
              status: course_schedule_transaction_status.PENDING,
            }
          });
        }
      }
    });
  }


  /**
   * Create a denormalized booking record for reporting purposes
   * This function aggregates all reservation and transaction data into a single table
   * to avoid joins when generating reports
   */
  async createBookingRecord(transactionId: number, reservationId: number): Promise<void> {
    try {
      // Fetch transaction with all related data
      const transaction = await prisma.transaction_master.findFirst({
        where: { id: transactionId, is_deleted: false },
        include: {
          reservation: {
            include: {
              reservation_items: {
                where: { is_deleted: false, is_active: true },
                include: {
                  product: {
                    include: {
                      category: true,
                    },
                  },
                  schedule: {
                    include: {
                      product_time_slot: {
                        include: {
                          time_slot_range: true,
                        },
                      },
                      price_card: true,
                      sale_channel: true,
                    },
                  },
                  ticket_class: true,
                  ticket_type: true,
                  reservationItemTaxes: {
                    where: { is_deleted: false },
                    include: {
                      tax_type: true,
                    },
                  },
                  reservationItemAddons: {
                    where: { is_deleted: false },
                    include: {
                      addon: true,
                      product: true,
                    },
                  },
                },
              },
              external_distributor: true,
              offers_logs: {
                where: { is_deleted: false },
                include: {
                  voucher: true,
                },
              },
            },
          },
          customer: true,
          user: true,
          terminal: true,
          payment_mode: true,
          currency: true,
          payments: {
            where: { is_deleted: false },
          },
        },
      });

      if (!transaction || !transaction.reservation) {
        throw new Error('Transaction or reservation not found');
      }

      const reservation = transaction.reservation;
      const reservationItems = reservation.reservation_items || [];

      // Get organization from user
      const organizationId = transaction.user?.organization_id || 0;
      const organization = await prisma.organization.findFirst({
        where: { id: organizationId, is_deleted: false },
        select: { name: true },
      });
      const organizationName = organization?.name || null;

      // Get business unit, location, and sub location from terminal or fetch separately
      let businessUnitId: number | null = null;
      let locationId: number | null = null;
      let subLocationId: number | null = null;
      let businessUnitName: string | null = null;
      let locationName: string | null = null;
      let subLocationName: string | null = null;

      // Try to get from terminal first
      if (transaction.terminal_id) {
        const terminal = await prisma.terminal.findFirst({
          where: { id: transaction.terminal_id, is_deleted: false },
          include: {
            business_unit: true,
            location: true,
            sub_location: true,
          },
        });
        if (terminal) {
          businessUnitId = terminal.business_unit_id || null;
          locationId = terminal.location_id || null;
          subLocationId = terminal.sub_location_id || null;
          businessUnitName = terminal.business_unit?.name || null;
          locationName = terminal.location?.name || null;
          subLocationName = terminal.sub_location?.name || null;
        }
      }

      // If not found from terminal, try to get from reservation items' product distribution
      if (!businessUnitId && reservationItems.length > 0) {
        const firstProduct = reservationItems[0]?.product ?? null;
        if (firstProduct) {
          businessUnitId = firstProduct.business_unit_id || null;
          locationId = firstProduct.location_id || null;
          subLocationId = firstProduct.sub_location_id || null;

          if (businessUnitId) {
            const bu = await prisma.business_unit.findFirst({
              where: { id: businessUnitId, is_deleted: false },
              select: { name: true },
            });
            businessUnitName = bu?.name || null;
          }
          if (locationId) {
            const loc = await prisma.location.findFirst({
              where: { id: locationId, is_deleted: false },
              select: { name: true },
            });
            locationName = loc?.name || null;
          }
          if (subLocationId) {
            const subLoc = await prisma.sub_location.findFirst({
              where: { id: subLocationId, is_deleted: false },
              select: { name: true },
            });
            subLocationName = subLoc?.name || null;
          }
        }
      }

      // Extract arrays for products
      const productIds: number[] = [];
      const productNames: string[] = [];
      const productSkus: string[] = [];
      const productTypes: string[] = [];
      const productCategories: string[] = [];

      // Extract arrays for schedules
      const scheduleIds: number[] = [];
      const scheduleDates: Date[] = [];
      const scheduleDaysOfWeek: string[] = [];
      const scheduleStartTimes: Date[] = [];
      const scheduleEndTimes: Date[] = [];

      // Extract arrays for ticket classes and types
      const ticketClassIds: number[] = [];
      const ticketClassNames: string[] = [];
      const ticketTypeIds: number[] = [];
      const ticketTypeNames: string[] = [];

      // Extract arrays for item-level data
      const itemQuantities: number[] = [];
      const itemUnitPrices: any[] = [];
      const itemTotalPrices: any[] = [];
      const itemAddonAmounts: any[] = [];
      const itemTaxAmounts: any[] = [];

      // Extract arrays for addons
      const addonIds: number[] = [];
      const addonNames: string[] = [];
      const addonQuantities: number[] = [];
      const addonUnitPrices: any[] = [];
      const addonTotalPrices: any[] = [];

      // Extract arrays for taxes
      const taxTypeIds: number[] = [];
      const taxTypeNames: string[] = [];
      const taxNatures: string[] = [];
      const taxValues: any[] = [];
      const taxAmounts: any[] = [];

      // Process reservation items
      for (const item of reservationItems) {
        // Product data
        if (item.product) {
          productIds.push(item.product.id);
          productNames.push(item.product.name);
          productSkus.push(item.product.sku);
          productTypes.push(item.product.product_type);
          productCategories.push(item.product.category?.name || '');
        }

        // Schedule data
        if (item.schedule) {
          scheduleIds.push(item.schedule.id);
          scheduleDates.push(item.schedule.date);
          scheduleDaysOfWeek.push(item.schedule.days_of_week || '');
          if (item.date) scheduleStartTimes.push(item.date);
          if (item.end_time) scheduleEndTimes.push(item.end_time);
        }

        // Ticket class and type
        if (item.ticket_class) {
          ticketClassIds.push(item.ticket_class.id);
          ticketClassNames.push(item.ticket_class.name);
        }
        if (item.ticket_type) {
          ticketTypeIds.push(item.ticket_type.id);
          ticketTypeNames.push(item.ticket_type.name);
        }

        // Item-level pricing
        itemQuantities.push(item.quantity);
        itemUnitPrices.push(item.unit_price);
        itemTotalPrices.push(item.total_price || 0);
        itemAddonAmounts.push(item.addon_amount || 0);
        itemTaxAmounts.push(item.tax_amount || 0);

        // Addons
        for (const addonItem of item.reservationItemAddons || []) {
          if (addonItem.addon) {
            addonIds.push(addonItem.addon.id);
            addonNames.push(addonItem.addon.name);
            addonQuantities.push(addonItem.quantity);
            addonUnitPrices.push(addonItem.unit_price || addonItem.addon.price || 0);
            addonTotalPrices.push(addonItem.total_price || 0);
          }
        }

        // Taxes
        for (const taxItem of item.reservationItemTaxes || []) {
          if (taxItem.tax_type) {
            taxTypeIds.push(taxItem.tax_type.id);
            taxTypeNames.push(taxItem.tax_type.name);
            taxNatures.push(taxItem.tax_nature || '');
            taxValues.push(taxItem.tax_value || 0);
            taxAmounts.push(taxItem.tax_amount || 0);
          }
        }
      }

      // Payment information
      const paymentReferenceNumbers: string[] = [];
      const paymentAmounts: any[] = [];
      const paymentGatewayNames: string[] = [];
      const paymentGatewayTransactionIds: string[] = [];

      for (const payment of transaction.payments || []) {
        if (payment.reference_number) {
          paymentReferenceNumbers.push(payment.reference_number);
        }
        paymentAmounts.push(payment.amount || 0);
        if (payment.gateway_name) {
          paymentGatewayNames.push(payment.gateway_name);
        }
        if (payment.gateway_transaction_id) {
          paymentGatewayTransactionIds.push(payment.gateway_transaction_id);
        }
      }

      // Voucher/Offer information
      const offerLog = reservation.offers_logs?.[0];
      const voucher = offerLog?.voucher;

      // Calculate total quantity
      const totalQuantity = itemQuantities.reduce((sum, qty) => sum + qty, 0);
      const totalTickets = totalQuantity; // Assuming 1 ticket per quantity

      // Create booking record
      await prisma.booking_record.create({
        data: {
          reservation_id: reservationId,
          transaction_id: transactionId,
          organization_id: organizationId,
          organization_name: organizationName,
          business_unit_id: businessUnitId,
          business_unit_name: businessUnitName,
          location_id: locationId,
          location_name: locationName,
          sub_location_id: subLocationId,
          sub_location_name: subLocationName,
          customer_id: transaction.customer_id,
          customer_name: transaction.customer?.name || reservation.customer_name || null,
          customer_email: transaction.customer?.email || reservation.email || null,
          customer_phone: transaction.customer?.phone || reservation.phone || null,
          user_id: transaction.user_id,
          user_name: transaction.user?.first_name
            ? `${transaction.user.first_name} ${transaction.user.last_name || ''}`.trim()
            : transaction.user?.username || null,
          user_email: transaction.user?.email || null,
          user_username: transaction.user?.username || null,
          terminal_id: transaction.terminal_id,
          terminal_name: transaction.terminal?.name || null,
          terminal_code: transaction.terminal?.code || null,
          terminal_type: transaction.terminal?.terminal_type || null,
          product_ids: productIds,
          product_names: productNames,
          product_skus: productSkus,
          product_types: productTypes,
          product_categories: productCategories,
          schedule_ids: scheduleIds,
          schedule_dates: scheduleDates,
          schedule_days_of_week: scheduleDaysOfWeek,
          schedule_start_times: scheduleStartTimes,
          schedule_end_times: scheduleEndTimes,
          ticket_class_ids: ticketClassIds,
          ticket_class_names: ticketClassNames,
          ticket_type_ids: ticketTypeIds,
          ticket_type_names: ticketTypeNames,
          seat_ids: [], // TODO: Add seat information if applicable
          seat_names: [],
          seat_numbers: [],
          sub_total: transaction.sub_total,
          tax_amount: transaction.tax_amount,
          discount_amount: transaction.discount_amount,
          addon_amount: reservation.addon_amount || 0,
          grand_total: transaction.grand_total,
          item_quantities: itemQuantities,
          item_unit_prices: itemUnitPrices,
          item_total_prices: itemTotalPrices,
          item_addon_amounts: itemAddonAmounts,
          item_tax_amounts: itemTaxAmounts,
          addon_ids: addonIds,
          addon_names: addonNames,
          addon_quantities: addonQuantities,
          addon_unit_prices: addonUnitPrices,
          addon_total_prices: addonTotalPrices,
          tax_type_ids: taxTypeIds,
          tax_type_names: taxTypeNames,
          tax_natures: taxNatures,
          tax_values: taxValues,
          tax_amounts: taxAmounts,
          payment_mode_id: transaction.payment_mode_id,
          payment_mode_name: transaction.payment_mode?.name || null,
          payment_mode_code: transaction.payment_mode?.code || null,
          payment_status: transaction.payment_status || null,
          payment_date: transaction.payment_date,
          payment_reference_numbers: paymentReferenceNumbers,
          payment_amounts: paymentAmounts,
          payment_gateway_names: paymentGatewayNames,
          payment_gateway_transaction_ids: paymentGatewayTransactionIds,
          currency_id: transaction.currency_id,
          currency_name: transaction.currency?.name || null,
          currency_code: transaction.currency?.code || null,
          currency_symbol: transaction.currency?.symbol || null,
          voucher_id: voucher?.id || null,
          voucher_code: voucher?.code || null,
          voucher_name: voucher?.name || null,
          voucher_type: voucher?.voucher_type || null,
          offer_applied: !!offerLog,
          offer_discount_amount: offerLog?.discount_amount || null,
          source: reservation.source || null,
          external_distributor_id: reservation.external_distributor_id,
          external_distributor_name: reservation.external_distributor?.name || null,
          sale_channel_id: reservationItems[0]?.schedule?.sale_channel_id || null,
          sale_channel_name: reservationItems[0]?.schedule?.sale_channel?.name || null,
          sale_channel_code: reservationItems[0]?.schedule?.sale_channel?.code || null,
          price_card_id: reservationItems[0]?.schedule?.price_card_id || null,
          price_card_name: reservationItems[0]?.schedule?.price_card?.name || null,
          booking_date: new Date(),
          booking_created_at: new Date(),
          reservation_expires_at: reservation.expires_at,
          reservation_hold_count: reservation.hold_count || 0,
          reservation_status: reservation.status || null,
          booking_status: 'CONVERTED',
          is_tax_exclusive: reservationItems[0]?.is_tax_exclusive || false,
          total_quantity: totalQuantity,
          total_tickets: totalTickets,
          meta: (transaction.meta as any) || null,
        },
      });
    } catch (error) {
      // Log error but don't fail the transaction creation
      console.error('Error creating booking record:', error);
      // Optionally, you might want to throw or handle this differently
      // For now, we'll just log it so it doesn't break the booking flow
    }
  }

  async getBookingDetails(transaction_id: number): Promise<any> {
    const existingTransaction = await prisma.transaction_master.findFirst({
      where: {
        id: transaction_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        sub_total: true,
        tax_amount: true,
        discount_amount: true,
        grand_total: true,
        payment_status: true,
        customer: {
          select: {
            name: true,
            email: true,
            phone: true,
          },
        },
        payment_mode: {
          select: {
            name: true,
          },
        },
        reservation: {
          select: {
            reservation_items: {
              select: {
                product: {
                  select: {
                    name: true,
                  },
                },
                ticket_class: {
                  select: {
                    name: true,
                  },
                },
                ticket_type: {
                  select: {
                    name: true,
                  },
                },
                quantity: true,
                unit_price: true,
                tax_amount: true,
                total_price: true,
                reservationItemAddons: {
                  select: {
                    addon: {
                      select: {
                        id: true,
                        price: true,
                        name: true,
                      },
                    },
                    quantity: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!existingTransaction) {
      throw new Error('Transaction not found');
    }

    const transformedTransaction = {
      customer: existingTransaction.customer,
      payment_mode: existingTransaction.payment_mode?.name,
      payment_status: existingTransaction.payment_status,
      sub_total: existingTransaction.sub_total,
      tax_amount: existingTransaction.tax_amount,
      discount_amount: existingTransaction.discount_amount,
      grand_total: existingTransaction.grand_total,
      reservation_items: existingTransaction.reservation?.reservation_items.map(item => ({
        product: item.product.name,
        ticket_class: item.ticket_class.name,
        ticket_type: item.ticket_type.name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.total_price,
        selected_addons: item.reservationItemAddons.map(addon => ({
          id: addon.addon.id,
          name: addon.addon.name,
          price: Number(addon.addon.price),
          quantity: Number(addon.quantity),
        })),
      })),
    };

    return transformedTransaction;
  }

  async getAddons(reservation_id: number): Promise<any> {
    const currentDate = new Date();
    const existingReservationItems = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservation_id,
        is_deleted: false,
        is_active: true,
        reservation: {
          is_deleted: false,
          is_active: true,
          expires_at: {
            gte: currentDate,
          },
        },
      },
      select: {
        schedule_id: true,
        schedule: {
          select: {
            product_time_slot: {
              select: {
                time_slot_range: {
                  select: {
                    id: true,
                    start_time: true,
                    end_time: true,
                  },
                },
              },
            },
          },
        },

        product_id: true,
        ticket_class_id: true,
        ticket_type_id: true,
        product: {
          select: {
            product_addon: {
              select: {
                addon: {
                  select: {
                    id: true,
                    name: true,
                    image_url: true,
                    price: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const transformedAddons = existingReservationItems.map(item => ({
      schedule_id: item.schedule_id,
      time_slot_label:
        item.schedule?.product_time_slot?.time_slot_range?.start_time +
        ' - ' +
        item.schedule?.product_time_slot?.time_slot_range?.end_time,
      product_id: item.product_id,
      ticket_class_id: item.ticket_class_id,
      ticket_type_id: item.ticket_type_id,
      addons: item.product.product_addon.map(addon => ({
        id: addon.addon.id,
        name: addon.addon.name,
        image_url: addon.addon.image_url,
        price: addon.addon.price,
      })),
    }));

    return transformedAddons;
  }

  // to get hold reservations or any other status
  async getAllReservationDetails(user: AuthenticatedRequest['user'], query: any): Promise<any> {
    const user_id = user.id;

    const { search, status } = query;

    const { skip, take } = getPaginationOptions(query, 10);

    const allowedStatuses = ['ON_HOLD', 'EXPIRED'] as const;

    const whereClause = {
      user_id: user_id,
      is_deleted: false,
      is_active: true,
      ...(search && {
        OR: [
          { customer_name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    if (status === 'ALL') {
      whereClause.status = { in: allowedStatuses };
    } else if (allowedStatuses.includes(status as any)) {
      whereClause.status = status;
    } else {
      whereClause.status = { in: allowedStatuses };
    }

    const [reservations, total] = await Promise.all([
      prisma.reservation.findMany({
        where: whereClause,
        skip,
        take,
        orderBy: {
          created_at: 'desc',
        },
        select: {
          id: true,
          user: {
            select: {
              first_name: true,
              last_name: true,
            },
          },
          customer_name: true,
          email: true,
          phone: true,
          status: true,
          expires_at: true,
          grand_total: true,
        },
      }),

      prisma.reservation.count({
        where: whereClause,
      }),
    ]);

    const transformedReservations = reservations.map(reservation => ({
      id: reservation.id,
      user_name: reservation.user
        ? reservation.user.first_name + ' ' + reservation.user.last_name
        : '',
      customer_name: reservation.customer_name,
      customer_email: reservation.email,
      customer_phone: reservation.phone,
      grand_total: reservation.grand_total,
      expires_at: formatDate(reservation.expires_at, 'dd-MM-yyyy hh:mm a'),
      status: reservation.status,
    }));

    return {
      reservations: transformedReservations,
      meta: {
        total: total,
        page: query.page,
        limit: query.limit,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  }

  // to get all transactions
  async getAllTransactionsDetails(user: AuthenticatedRequest['user'], query: any): Promise<any> {
    const user_id = user.id;

    const { search, status } = query;

    const { skip, take } = getPaginationOptions(query, 10);

    const allowedStatuses = ['INITIATED', 'PAID', 'REFUNDED', 'VOID'] as const;

    const whereClause = {
      user_id: user_id,
      is_deleted: false,
      is_active: true,
      ...(search && {
        OR: [
          { customer: { name: { contains: search, mode: 'insensitive' } } },
          { customer: { email: { contains: search, mode: 'insensitive' } } },
          { customer: { phone: { contains: search, mode: 'insensitive' } } },
        ],
      }),
    };

    if (status === 'ALL') {
      whereClause.payment_status = { in: allowedStatuses };
    } else if (allowedStatuses.includes(status as any)) {
      whereClause.payment_status = status;
    } else {
      whereClause.payment_status = { in: allowedStatuses };
    }

    const [transactions, total] = await Promise.all([
      await prisma.transaction_master.findMany({
        where: whereClause,
        skip,
        take,
        orderBy: {
          payment_date: 'desc',
        },
        select: {
          id: true,
          user: {
            select: {
              first_name: true,
              last_name: true,
            },
          },
          customer: {
            select: {
              name: true,
              email: true,
              phone: true,
            },
          },
          payment_status: true,
          payment_date: true,
          grand_total: true,
        },
      }),
      await prisma.transaction_master.count({
        where: whereClause,
      }),
    ]);

    const transformedTransactions = transactions.map(transaction => ({
      id: transaction.id,
      user_name: transaction.user.first_name + ' ' + transaction.user.last_name,
      customer_name: transaction.customer?.name,
      customer_email: transaction.customer?.email,
      customer_phone: transaction.customer?.phone,
      status: transaction.payment_status,
      payment_date: formatDate(transaction.payment_date, 'dd-MM-yyyy hh:mm a'),
      grand_total: transaction.grand_total,
    }));

    return {
      transactions: transformedTransactions,
      meta: {
        total: total,
        page: query.page,
        limit: query.limit,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  }

  // to get reservation by id (use case: to get reservation which is on hold)
  async getReservationById(reservationId: number): Promise<any> {
    const currentDate = new Date();
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
        customer_name: true,
        email: true,
        phone: true,
        status: true,
        expires_at: true,
        sub_total: true,
        grand_total: true,
        reservationItemTaxes: {
          select: {
            tax_amount: true,
            tax_type: {
              select: {
                name: true,
              },
            },
          },
        },
        reservation_items: {
          select: {
            quantity: true,
            is_deleted: true,
            schedule_id: true,
            unit_price: true,
            date: true,
            schedule: {
              select: {
                date: true,
                product_time_slot: {
                  select: {
                    time_slot_range: {
                      select: {
                        start_time: true,
                        end_time: true,
                      },
                    },
                  },
                },
              },
            },
            product_id: true,
            product: {
              select: {
                name: true,
                description: true,
                short_description: true,
                images: {
                  select: {
                    imageUrl: true,
                  },
                },
              },
            },
            ticket_class_id: true,
            ticket_class: {
              select: {
                name: true,
              },
            },
            ticket_type_id: true,
            ticket_type: {
              select: {
                name: true,
              },
            },
            reservationItemAddons: {
              select: {
                quantity: true,
                unit_price: true,
                addon: {
                  select: {
                    id: true,
                    name: true,
                    image_url: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation not found or expired');
    }

    const transformedReservation = {
      reservation_id: existingReservation.id,
      customer_name: existingReservation.customer_name,
      email: existingReservation.email,
      phone: existingReservation.phone,
      expiry_time: existingReservation.expires_at,
      reservation_items: existingReservation.reservation_items.map(item => ({
        product_id: item.product_id,
        schedule_id: item.schedule_id,
        name: item.product.name,
        description: item.product.description,
        short_description: item.product.short_description,
        ticket_class: {
          id: item.ticket_class_id,
          name: item.ticket_class.name,
        },
        ticket_type: {
          id: item.ticket_type_id,
          name: item.ticket_type.name,
        },
        price: Number(item.unit_price ?? 0),
        images: item.product.images.map(image => image.imageUrl),
        quantity: item.quantity,
        is_deleted: item.is_deleted,
        time_slot_label:
          item.schedule?.product_time_slot?.time_slot_range?.start_time +
          ' - ' +
          item.schedule?.product_time_slot?.time_slot_range?.end_time,
        schedule_date: item.schedule?.date || item.date,
        selected_addons: item.reservationItemAddons.map(addon => ({
          id: addon.addon.id,
          name: addon.addon.name,
          image_url: addon.addon.image_url,
          price: Number(addon.unit_price ?? 0),
          quantity: Number(addon.quantity ?? 0),
        })),
      })),
      summary: {
        sub_total: Number(existingReservation.sub_total),
        taxes: existingReservation.reservationItemTaxes.map(tax => ({
          tax_name: tax.tax_type?.name ?? '',
          tax_amount: Number(tax.tax_amount ?? 0),
        })),
        discount: [],
        grand_total: Number(existingReservation.grand_total),
      },
    };

    return transformedReservation;
  }

  async voidTransactionBak(transactionId: number): Promise<any> {
    const existingTransaction = await prisma.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!existingTransaction) {
      throw new Error('Transaction not found');
    }

    await prisma.transaction_master.update({
      where: { id: transactionId },
      data: {
        payment_status: payment_status.VOID,
      },
    });

    return {
      message: 'Transaction voided successfully',
    };
  }

  async voidTransaction(
    transactionId: number,
    user: AuthenticatedRequest['user'],
    supervisor: {
      username: string;
      password: string;
    },
  ): Promise<any> {
    const posUserToken = user.token_record;

    const supervisorUser = await prisma.users.findFirst({
      where: {
        username: supervisor.username,
        // password_hash: supervisor.password,
        is_deleted: false,
        is_active: true,
      },
    });
    if (!supervisorUser) {
      throw new Error('Supervisor not found');
    }
    const isPasswordValid = await bcrypt.compare(supervisor.password, supervisorUser.password_hash);
    if (!isPasswordValid) {
      throw new Error('Invalid supervisor password');
    }

    const supervisorDataScope: UserDataScope | null = await checkUserDataScope(supervisorUser.id);
    if (!supervisorDataScope) {
      throw new Error('Supervisor is not assigned to any organization');
    }

    const isAllowed =
      (posUserToken.business_unit_id &&
        supervisorDataScope.business_unit.includes(posUserToken.business_unit_id)) ||
      (posUserToken.location_id &&
        supervisorDataScope.location.includes(posUserToken.location_id)) ||
      (posUserToken.sub_location_id &&
        supervisorDataScope.sub_location.includes(posUserToken.sub_location_id));

    if (!isAllowed) {
      throw new Error('Supervisor is not allowed to void this transaction');
    }

    const existingTransaction = await prisma.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!existingTransaction) {
      throw new Error('Transaction not found');
    }

    await prisma.transaction_master.update({
      where: { id: transactionId },
      data: {
        payment_status: payment_status.VOID,
      },
    });

    return {
      message: 'Transaction voided successfully',
    };
  }
}
