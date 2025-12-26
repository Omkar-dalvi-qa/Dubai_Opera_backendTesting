import { prisma } from '@/config/prisma';
import { payment_status, reservation_status, TaxType, VenueType } from '@prisma/client';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { CreateTransactionPayload, UpsertReservationPayload } from './booking.types';
import { getPaginationOptions } from '@/utils/pagination';
import { checkUserDataScope, formatDate } from '@/utils/commonFunctions';
import bcrypt from 'bcryptjs';
import { UserDataScope } from '@/types';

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
  async upsertReservation(
    user: AuthenticatedRequest['user'] | null,
    data: UpsertReservationPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const organization = user?.data_scope?.organization;
    const terminal_id = user?.token_record?.terminal_id;
    // if (!terminal_id) {
    //   throw new Error('Terminal not assigned to the user');
    // }

    const transaction = await prisma.$transaction(async tx => {
      let final_reservation_id = null;
      let expire_date = null;

      let sub_total = 0;
      let tax_amount = 0;
      let discount_amount = 0;
      let grand_total = 0;
      let taxExclusiveTaxAmount = 0;
      let taxInclusiveTaxAmount = 0;

      if (data.reservation_id) {
        // if reservation id is provided, update the reservation
        const existingReservation = await tx.reservation.findFirst({
          where: {
            id: Number(data.reservation_id),
            is_deleted: false,
            is_active: true,
            expires_at: {
              gt: currentDate,
            },
          },
        });

        if (!existingReservation) {
          throw new Error('Reservation not found or expired');
        }

        final_reservation_id = existingReservation.id;
        expire_date = existingReservation.expires_at;
      } else {
        // if reservation id is not provided, create a new reservation
        // For external distributors, organization may come from business unit
        let orgRecord = null;
        if (organization) {
          orgRecord = await tx.organization.findFirst({
            where: {
              id: organization,
              is_deleted: false,
              is_active: true,
            },
            select: {
              reservation_expire_duration_mins: true,
            },
          });

          if (!orgRecord) {
            throw new Error('Organization not found');
          }
        } else if (data.source === 'EXTERNAL' && data.external_distributor_id) {
          // For external distributors, get organization from distributor's business unit
          const distributor = await tx.distributor.findFirst({
            where: {
              id: data.external_distributor_id,
              is_deleted: false,
            },
            include: {
              settings: {
                take: 1,
                where: { is_deleted: false },
              },
            },
          });

          if (distributor?.settings?.[0]?.business_unit_id) {
            const businessUnit = await tx.business_unit.findFirst({
              where: {
                id: distributor.settings[0].business_unit_id,
                is_deleted: false,
              },
              select: {
                organization_id: true,
              },
            });

            if (businessUnit?.organization_id) {
              orgRecord = await tx.organization.findFirst({
                where: {
                  id: businessUnit.organization_id,
                  is_deleted: false,
                  is_active: true,
                },
                select: {
                  reservation_expire_duration_mins: true,
                },
              });
            }
          }
        }

        if (!orgRecord) {
          throw new Error('Organization not found');
        }

        const newReservation = await tx.reservation.create({
          data: {
            terminal_id: terminal_id,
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

      const taxesSummary: {
        reservation_item_tax_id: number;
        tax_name: string;
        tax_amount: number;
      }[] = [];

      if (data.reservation_items && data.reservation_items.length > 0) {
        for (const item of data.reservation_items) {
          const { unit_price, venue, is_tax_inclusive } = await getPrice(
            item.schedule_id ?? 0,
            item.ticket_class.id,
            item.ticket_type.id,
          );

          item.price = unit_price ?? 0;

          // console.log('unit_price', unit_price);
          // console.log('venue', venue);
          // console.log('is_tax_inclusive', is_tax_inclusive);

          // Fetch schedule with date and time_slot_range (start_time, end_time)
          let scheduleDate: Date | null = null;
          let scheduleStartTime: Date | null = null;
          let scheduleEndTime: Date | null = null;

          if (item.schedule_id) {
            const schedule = await tx.schedule.findFirst({
              where: {
                id: item.schedule_id,
                is_active: true,
              },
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
            });

            if (schedule) {
              scheduleDate = schedule.date;
              scheduleStartTime = schedule.product_time_slot?.time_slot_range?.start_time;
              scheduleEndTime = schedule.product_time_slot?.time_slot_range?.end_time;
            }
          }

          let taxesArr: {
            tax_type_id: number;
            tax_type: string;
            tax_value: number;
            tax_name: string;
            tax_amount?: number;
          }[] = [];

          // Get the taxes for the venue (both for tax-inclusive and tax-exclusive)
          if (!venue?.id || !venue?.type) {
            throw new Error('Product venue not found');
          }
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
                tax_value: Number(tax.tax_type.value),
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
                tax_value: Number(tax.tax_type.value),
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
                tax_value: Number(tax.tax_type.value),
                tax_name: tax.tax_type.name,
              }));

              console.log('subLocationTaxes', taxes);

              taxesArr = taxes;

              break;
            }
          }

          let addonPrices: {
            addon_id: number;
            price: number;
            quantity: number;
          }[] = [];

          if (item.selected_addons && item.selected_addons.length > 0) {
            const addonIds = item.selected_addons.map(addon => addon.id);
            const addons = await tx.addon.findMany({
              where: {
                id: {
                  in: addonIds.map(Number),
                },
              },
            });

            addonPrices = addons.map(addon => ({
              addon_id: addon.id,
              price: Number(addon.price),
              quantity: item.selected_addons.find(a => a.id === addon.id)?.quantity ?? 0,
            }));

            console.log('addonPrices', addonPrices);
          }

          const totalAddonsPrice = addonPrices.reduce(
            (acc, addon) => acc + addon.price * addon.quantity,
            0,
          );

          console.log('totalAddonsPrice', totalAddonsPrice, typeof totalAddonsPrice);

          let taxableAmount: number;
          let totalTaxAmount: number;
          let totalPrice: number;

          if (is_tax_inclusive) {
            // For tax-inclusive pricing: price already includes tax
            // Calculate base amount (price without tax) by reverse calculation
            const inclusivePrice = unit_price * item.quantity + totalAddonsPrice;

            // Separate percentage and fixed taxes
            const percentageTaxes = taxesArr.filter(tax => tax.tax_type === TaxType.PERCENTAGE);
            const fixedTaxes = taxesArr.filter(tax => tax.tax_type === TaxType.FIXED);

            // Calculate the total percentage tax rate (sum of all percentage taxes)
            const totalTaxRate = percentageTaxes.reduce((acc, tax) => acc + tax.tax_value, 0);

            // Calculate total fixed tax amount
            const totalFixedTax = fixedTaxes.reduce((acc, tax) => acc + tax.tax_value, 0);

            // Calculate base amount: base = (inclusive_price - fixed_taxes) / (1 + total_percentage_rate / 100)
            // Fixed taxes are subtracted first, then percentage taxes are reverse-calculated
            const baseAmount =
              totalTaxRate > 0
                ? (inclusivePrice - totalFixedTax) / (1 + totalTaxRate / 100)
                : inclusivePrice - totalFixedTax;

            taxableAmount = baseAmount;

            // Calculate tax amount for each tax
            if (taxesArr.length > 0) {
              for (const tax of taxesArr) {
                const taxAmount =
                  tax.tax_type === TaxType.PERCENTAGE
                    ? (tax.tax_value / 100) * baseAmount
                    : tax.tax_value;

                tax.tax_amount = taxAmount;
              }
            }

            totalTaxAmount = taxesArr.reduce((acc, tax) => acc + (tax.tax_amount ?? 0), 0);

            // Total price is the inclusive price (already includes tax)
            totalPrice = unit_price ? inclusivePrice : 0;
          } else {
            // For tax-exclusive pricing: add tax to the price
            taxableAmount = unit_price * item.quantity + totalAddonsPrice;

            // calculate the tax amount for each tax
            if (taxesArr.length > 0) {
              for (const tax of taxesArr) {
                const taxAmount =
                  tax.tax_type === TaxType.PERCENTAGE
                    ? (tax.tax_value / 100) * taxableAmount
                    : tax.tax_value;

                tax.tax_amount = taxAmount;
              }
            }

            totalTaxAmount = taxesArr.reduce((acc, tax) => acc + (tax.tax_amount ?? 0), 0);

            // calculate the total price of the item (base + tax)
            totalPrice = unit_price ? taxableAmount + totalTaxAmount : 0;
          }

          console.log('taxesArr after calculation', taxesArr);
          console.log('is_tax_inclusive', is_tax_inclusive);
          console.log('totalTaxAmount', totalTaxAmount);
          console.log('totalPrice', totalPrice, typeof totalPrice);

          // upsert the reservation item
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
              unit_price: unit_price,
              total_price: totalPrice,
              tax_amount: totalTaxAmount,
              is_deleted: item.is_deleted,
              addon_amount: totalAddonsPrice,
              date: scheduleDate,
              start_time: scheduleStartTime,
              end_time: scheduleEndTime,
              is_tax_exclusive: !is_tax_inclusive,
            },
            create: {
              reservation_id: final_reservation_id,
              schedule_id: item.schedule_id ?? 0,
              product_id: item.product_id,
              ticket_class_id: item.ticket_class.id,
              ticket_type_id: item.ticket_type.id,
              quantity: item.quantity,
              unit_price: unit_price,
              total_price: totalPrice,
              tax_amount: totalTaxAmount,
              is_deleted: item.is_deleted,
              addon_amount: totalAddonsPrice,
              date: scheduleDate,
              start_time: scheduleStartTime,
              end_time: scheduleEndTime,
              is_tax_exclusive: !is_tax_inclusive,
            },
            select: {
              id: true,
            },
          });

          // if there are taxes, upsert the taxes for the reservation item (both inclusive and exclusive)
          if (taxesArr.length > 0) {
            for (const tax of taxesArr) {
              // update tax amount in reservation item
              const updatedTax = await tx.reservation_item_tax.upsert({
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
                  tax_nature: tax.tax_type as TaxType,
                  tax_value: tax.tax_value,
                  tax_amount: tax.tax_amount,
                },
                update: {
                  reservation_id: final_reservation_id,
                  tax_nature: tax.tax_type as TaxType,
                  tax_value: tax.tax_value,
                  is_active: true,
                  is_deleted: false,
                  tax_amount: tax.tax_amount,
                },
                select: {
                  id: true,
                  tax_type_id: true,
                  tax_value: true,
                  tax_amount: true,
                },
              });

              taxesSummary.push({
                reservation_item_tax_id: updatedTax.id,
                tax_name:
                  tax.tax_name + ' - ' + tax.tax_value + (tax.tax_type === 'PERCENTAGE' ? '%' : ''),
                tax_amount: Number(updatedTax.tax_amount ?? 0),
              });

              // remove other taxes for this reservation item
              await tx.reservation_item_tax.updateMany({
                where: {
                  reservation_item_id: reservationItem.id,
                  tax_type_id: {
                    not: tax.tax_type_id,
                  },
                },
                data: {
                  is_active: false,
                  is_deleted: true,
                },
              });
            }
          }

          // if there are addons, upsert the addons for the reservation item
          if (addonPrices.length > 0) {
            for (const addon of addonPrices) {
              await tx.reservation_item_addons.upsert({
                where: {
                  reservation_item_addons_unique: {
                    reservation_item_id: reservationItem.id,
                    addon_id: addon.addon_id,
                  },
                },
                create: {
                  product_id: item.product_id,
                  reservation_id: final_reservation_id,
                  reservation_item_id: reservationItem.id,
                  addon_id: addon.addon_id,
                  unit_price: addon.price,
                  quantity: addon.quantity,
                  total_price: addon.price * addon.quantity,
                },
                update: {
                  reservation_id: final_reservation_id,
                  addon_id: addon.addon_id,
                  unit_price: addon.price,
                  quantity: addon.quantity,
                  total_price: addon.price * addon.quantity,
                },
              });
            }
          }
        }

        // get the reservation items
        const finalReservationItems = await tx.reservation_item.findMany({
          where: {
            reservation_id: final_reservation_id,
            is_deleted: false,
            is_active: true,
          },
          select: {
            quantity: true,
            unit_price: true,
            tax_amount: true,
            total_price: true,
            addon_amount: true,
            is_tax_exclusive: true,
          },
        });

        // calculate the sub total of the reservation
        sub_total = finalReservationItems.reduce(
          (acc, item) =>
            acc +
            (item.unit_price
              ? Number(item.unit_price) * Number(item.quantity) + Number(item.addon_amount)
              : 0),
          0,
        );

        // calculate the tax amount of the reservation
        tax_amount = finalReservationItems.reduce(
          (acc, item) => acc + (item.tax_amount ? Number(item.tax_amount) : 0),
          0,
        );

        // calculate the discount amount of the reservation
        discount_amount = 0;

        // calculate the grand total of the reservation
        // For tax-exclusive items: add tax to subtotal (tax is added on top)
        // For tax-inclusive items: subtract tax from subtotal (tax is already included in price)
        taxExclusiveTaxAmount = finalReservationItems.reduce(
          (acc, item) =>
            acc +
            (item.is_tax_exclusive && item.tax_amount ? Number(item.tax_amount) : 0),
          0,
        );
        console.log('taxExclusiveTaxAmount', taxExclusiveTaxAmount);
        taxInclusiveTaxAmount = finalReservationItems.reduce(
          (acc, item) =>
            acc +
            (!item.is_tax_exclusive && item.tax_amount ? Number(item.tax_amount) : 0),
          0,
        );
        console.log('taxInclusiveTaxAmount', taxInclusiveTaxAmount);
        grand_total = sub_total + taxExclusiveTaxAmount - discount_amount;

        const subtotalToSave = sub_total +  taxExclusiveTaxAmount - taxInclusiveTaxAmount;

        // Update reservation with calculated totals
        await tx.reservation.update({
          where: {
            id: final_reservation_id,
          },
          data: {
            customer_name: data.customer_name,
            email: data.email,
            phone: data.phone,
            user_id: user?.id ?? null,
            source: data.source ?? 'DIRECT',
            external_distributor_id: data.external_distributor_id ?? null,
            sub_total: subtotalToSave,
            tax_amount: tax_amount,
            discount_amount: discount_amount,
            grand_total: grand_total,
          },
        });
      }

      return {
        reservation_id: final_reservation_id,
        expiry_time: expire_date,
        reservation_items: data.reservation_items?.filter(item => !item.is_deleted),
        summary: {
          sub_total: sub_total + taxExclusiveTaxAmount - taxInclusiveTaxAmount,
          taxes: taxesSummary,
          discounts: [],
          grand_total: grand_total,
        },
      };
    });

    return transaction;
  }

  // ============================================
  // OPTIMIZED VERSIONS - Reduced Joins
  // ============================================

  /**
   * Optimized version of getLeafVenue - no changes needed as it's already optimal
   */
  // private getLeafVenueOptimized(
  //   businessUnitId: number | null,
  //   locationId: number | null,
  //   subLocationId: number | null,
  // ): { id: number | null; type: VenueType | null } {
  //   if (!businessUnitId)
  //     return {
  //       id: null,
  //       type: null,
  //     };

  //   if (subLocationId)
  //     return {
  //       id: subLocationId,
  //       type: VenueType.SUB_LOCATION,
  //     };
  //   if (locationId)
  //     return {
  //       id: locationId,
  //       type: VenueType.LOCATION,
  //     };

  //   return {
  //     id: businessUnitId,
  //     type: VenueType.BUSINESS_UNIT,
  //   };
  // }

  /**
   * Optimized version of getPrice - reduces joins by fetching data separately
   * Instead of: schedule -> product -> price_card -> priceCardClasses -> priceCardTicketTypes
   * We do: schedule (minimal), product (minimal), price_card_ticket_types (direct query)
   */
  // private async getPriceOptimized(
  //   scheduleId: number,
  //   ticketClassId: number,
  //   ticketTypeId: number,
  // ): Promise<{
  //   unit_price: number | null;
  //   venue: { id: number | null; type: VenueType | null };
  //   is_tax_inclusive: boolean | null;
  // }> {
  //   // Fetch schedule with minimal fields - only what we need
  //   const schedule = await prisma.schedule.findFirst({
  //     where: {
  //       id: scheduleId,
  //       is_active: true,
  //     },
  //     select: {
  //       price_card_id: true,
  //       product_id: true,
  //     },
  //   });

  //   if (!schedule) {
  //     return {
  //       unit_price: null,
  //       venue: { id: null, type: null },
  //       is_tax_inclusive: null,
  //     };
  //   }

  //   // OPTIMIZATION: Fetch product and price_card_class in parallel (they don't depend on each other)
  //   const [product, priceCardClass] = await Promise.all([
  //     prisma.product.findFirst({
  //       where: {
  //         id: schedule.product_id,
  //       },
  //       select: {
  //         is_tax_inclusive: true,
  //         business_unit_id: true,
  //         location_id: true,
  //         sub_location_id: true,
  //       },
  //     }),
  //     schedule.price_card_id
  //       ? prisma.price_card_class.findFirst({
  //           where: {
  //             price_card_id: schedule.price_card_id,
  //             ticket_class_id: ticketClassId,
  //           },
  //           select: {
  //             id: true,
  //           },
  //         })
  //       : Promise.resolve(null),
  //   ]);

  //   if (!product) {
  //     return {
  //       unit_price: null,
  //       venue: { id: null, type: null },
  //       is_tax_inclusive: null,
  //     };
  //   }

  //   // Fetch price directly from price_card_ticket_types using direct query
  //   // This avoids the nested joins: price_card -> priceCardClasses -> priceCardTicketTypes
  //   let unitPrice = 0;
  //   if (priceCardClass) {
  //     const priceCardTicketType = await prisma.price_card_ticket_types.findFirst({
  //       where: {
  //         price_card_class_id: priceCardClass.id,
  //         ticket_type_id: ticketTypeId,
  //       },
  //       select: {
  //         price: true,
  //       },
  //     });

  //     unitPrice = Number(priceCardTicketType?.price ?? 0);
  //   }

  //   const leafVenue = this.getLeafVenueOptimized(
  //     product.business_unit_id ?? null,
  //     product.location_id ?? null,
  //     product.sub_location_id ?? null,
  //   );

  //   if (!leafVenue.id || !leafVenue.type) {
  //     return {
  //       unit_price: null,
  //       venue: { id: null, type: null },
  //       is_tax_inclusive: null,
  //     };
  //   }

  //   return {
  //     unit_price: unitPrice,
  //     venue: leafVenue,
  //     is_tax_inclusive: product.is_tax_inclusive,
  //   };
  // }

  /**
   * Batch fetch prices for multiple items - reduces N+1 queries
   * Uses Promise.all() to parallelize independent queries
   */
  // private async getPricesBatchOptimized(
  //   items: Array<{ schedule_id: number; ticket_class_id: number; ticket_type_id: number }>,
  // ): Promise<Map<string, { unit_price: number; venue: { id: number | null; type: VenueType | null }; is_tax_inclusive: boolean | null }>> {
  //   const priceMap = new Map<string, { unit_price: number; venue: { id: number | null; type: VenueType | null }; is_tax_inclusive: boolean | null }>();

  //   if (items.length === 0) return priceMap;

  //   // Get unique schedule IDs
  //   const scheduleIds = [...new Set(items.map(item => item.schedule_id))];

  //   // Batch fetch schedules
  //   const schedules = await prisma.schedule.findMany({
  //     where: {
  //       id: { in: scheduleIds },
  //       is_active: true,
  //     },
  //     select: {
  //       id: true,
  //       price_card_id: true,
  //       product_id: true,
  //     },
  //   });

  //   // Get unique product IDs and price_card_ids
  //   const productIds = [...new Set(schedules.map(s => s.product_id))];
  //   const priceCardIds = [...new Set(schedules.filter(s => s.price_card_id).map(s => s.price_card_id!))];
  //   const ticketClassIds = [...new Set(items.map(item => item.ticket_class_id))];
  //   const ticketTypeIds = [...new Set(items.map(item => item.ticket_type_id))];

  //   // OPTIMIZATION: Fetch products and price_card_classes in parallel (they don't depend on each other)
  //   const [products, priceCardClasses] = await Promise.all([
  //     prisma.product.findMany({
  //       where: {
  //         id: { in: productIds },
  //       },
  //       select: {
  //         id: true,
  //         is_tax_inclusive: true,
  //         business_unit_id: true,
  //         location_id: true,
  //         sub_location_id: true,
  //       },
  //     }),
  //     priceCardIds.length > 0 && ticketClassIds.length > 0
  //       ? prisma.price_card_class.findMany({
  //           where: {
  //             price_card_id: { in: priceCardIds },
  //             ticket_class_id: { in: ticketClassIds },
  //           },
  //           select: {
  //             id: true,
  //             price_card_id: true,
  //             ticket_class_id: true,
  //           },
  //         })
  //       : Promise.resolve([]),
  //   ]);

  //   // Create product map
  //   const productMap = new Map(products.map(p => [p.id, p]));

  //   // Batch fetch price_card_ticket_types (depends on priceCardClasses)
  //   const priceCardTicketTypes =
  //     priceCardClasses.length > 0 && ticketTypeIds.length > 0
  //       ? await prisma.price_card_ticket_types.findMany({
  //           where: {
  //             price_card_class_id: { in: priceCardClasses.map(pcc => pcc.id) },
  //             ticket_type_id: { in: ticketTypeIds },
  //           },
  //           select: {
  //             price_card_class_id: true,
  //             ticket_type_id: true,
  //             price: true,
  //           },
  //         })
  //       : [];

  //   // Create lookup maps
  //   const priceCardClassMap = new Map<string, number>();
  //   priceCardClasses.forEach(pcc => {
  //     const key = `${pcc.price_card_id}_${pcc.ticket_class_id}`;
  //     priceCardClassMap.set(key, pcc.id);
  //   });

  //   const priceMapInternal = new Map<string, number>();
  //   priceCardTicketTypes.forEach(pctt => {
  //     const key = `${pctt.price_card_class_id}_${pctt.ticket_type_id}`;
  //     priceMapInternal.set(key, Number(pctt.price));
  //   });

  //   // Build result map for each item
  //   for (const item of items) {
  //     const schedule = schedules.find(s => s.id === item.schedule_id);
  //     if (!schedule) continue;

  //     const product = productMap.get(schedule.product_id);
  //     if (!product) continue;

  //     const leafVenue = this.getLeafVenueOptimized(
  //       product.business_unit_id ?? null,
  //       product.location_id ?? null,
  //       product.sub_location_id ?? null,
  //     );

  //     if (!leafVenue.id || !leafVenue.type) continue;

  //     let unitPrice = 0;
  //     if (schedule.price_card_id) {
  //       const pccKey = `${schedule.price_card_id}_${item.ticket_class_id}`;
  //       const pccId = priceCardClassMap.get(pccKey);
  //       if (pccId) {
  //         const priceKey = `${pccId}_${item.ticket_type_id}`;
  //         unitPrice = priceMapInternal.get(priceKey) ?? 0;
  //       }
  //     }

  //     const key = `${item.schedule_id}_${item.ticket_class_id}_${item.ticket_type_id}`;
  //     priceMap.set(key, {
  //       unit_price: unitPrice,
  //       venue: leafVenue,
  //       is_tax_inclusive: product.is_tax_inclusive,
  //     });
  //   }

  //   return priceMap;
  // }

  /**
   * Batch fetch taxes for multiple venues - reduces N+1 queries
   */
  // private async getTaxesBatchOptimized(
  //   tx: any,
  //   venues: Array<{ id: number; type: VenueType }>,
  // ): Promise<Map<string, Array<{ tax_type_id: number; tax_type: string; tax_value: number; tax_name: string }>>> {
  //   const taxMap = new Map<string, Array<{ tax_type_id: number; tax_type: string; tax_value: number; tax_name: string }>>();

  //   if (venues.length === 0) return taxMap;

  //   // Group venues by type
  //   const businessUnitIds: number[] = [];
  //   const locationIds: number[] = [];
  //   const subLocationIds: number[] = [];

  //   const venueKeyMap = new Map<string, { id: number; type: VenueType }>();
  //   for (const venue of venues) {
  //     const key = `${venue.type}_${venue.id}`;
  //     venueKeyMap.set(key, venue);

  //     if (venue.type === VenueType.BUSINESS_UNIT) {
  //       businessUnitIds.push(venue.id);
  //     } else if (venue.type === VenueType.LOCATION) {
  //       locationIds.push(venue.id);
  //     } else if (venue.type === VenueType.SUB_LOCATION) {
  //       subLocationIds.push(venue.id);
  //     }
  //   }

  //   // Batch fetch all tax types
  //   const taxTypeIds = new Set<number>();

  //   // Declare tax maps outside if blocks for proper scope
  //   const buTaxMap = new Map<number, number[]>();
  //   const locTaxMap = new Map<number, number[]>();
  //   const subLocTaxMap = new Map<number, number[]>();

  //   // OPTIMIZATION: Fetch all three tax type relationships in parallel (they're independent)
  //   const [businessUnitTaxesResult, locationTaxesResult, subLocationTaxesResult] = await Promise.all([
  //     businessUnitIds.length > 0
  //       ? tx.business_unit_tax_type.findMany({
  //           where: {
  //             business_unit_id: { in: businessUnitIds },
  //             is_deleted: false,
  //             is_active: true,
  //           },
  //           select: {
  //             business_unit_id: true,
  //             tax_type_id: true,
  //           },
  //         })
  //       : Promise.resolve([]),
  //     locationIds.length > 0
  //       ? tx.location_tax_type.findMany({
  //           where: {
  //             location_id: { in: locationIds },
  //             is_deleted: false,
  //             is_active: true,
  //           },
  //           select: {
  //             location_id: true,
  //             tax_type_id: true,
  //           },
  //         })
  //       : Promise.resolve([]),
  //     subLocationIds.length > 0
  //       ? tx.sub_location_tax_type.findMany({
  //           where: {
  //             sub_location_id: { in: subLocationIds },
  //             is_deleted: false,
  //             is_active: true,
  //           },
  //           select: {
  //             sub_location_id: true,
  //             tax_type_id: true,
  //           },
  //         })
  //       : Promise.resolve([]),
  //   ]);

  //   // Process business unit taxes
  //   businessUnitTaxesResult.forEach((tax: { business_unit_id: number; tax_type_id: number }) => {
  //     taxTypeIds.add(tax.tax_type_id);
  //     if (!buTaxMap.has(tax.business_unit_id)) {
  //       buTaxMap.set(tax.business_unit_id, []);
  //     }
  //     buTaxMap.get(tax.business_unit_id)!.push(tax.tax_type_id);
  //   });

  //   // Process location taxes
  //   locationTaxesResult.forEach((tax: { location_id: number; tax_type_id: number }) => {
  //     taxTypeIds.add(tax.tax_type_id);
  //     if (!locTaxMap.has(tax.location_id)) {
  //       locTaxMap.set(tax.location_id, []);
  //     }
  //     locTaxMap.get(tax.location_id)!.push(tax.tax_type_id);
  //   });

  //   // Process sub location taxes
  //   subLocationTaxesResult.forEach((tax: { sub_location_id: number; tax_type_id: number }) => {
  //     taxTypeIds.add(tax.tax_type_id);
  //     if (!subLocTaxMap.has(tax.sub_location_id)) {
  //       subLocTaxMap.set(tax.sub_location_id, []);
  //     }
  //     subLocTaxMap.get(tax.sub_location_id)!.push(tax.tax_type_id);
  //   });

  //   // Batch fetch all tax types in one query
  //   const taxTypes = await tx.tax_type.findMany({
  //     where: {
  //       id: { in: Array.from(taxTypeIds) },
  //       is_deleted: false,
  //       is_active: true,
  //     },
  //     select: {
  //       id: true,
  //       type: true,
  //       value: true,
  //       name: true,
  //     },
  //   });

  //   type TaxTypeRecord = { id: number; type: string; value: any; name: string };
  //   const taxTypeMap = new Map<number, TaxTypeRecord>(
  //     taxTypes.map((tt: TaxTypeRecord) => [tt.id, tt]),
  //   );

  //   // Build tax map for each venue
  //   for (const venue of venues) {
  //     const key = `${venue.type}_${venue.id}`;
  //     let taxTypeIdsForVenue: number[] = [];

  //     if (venue.type === VenueType.BUSINESS_UNIT) {
  //       taxTypeIdsForVenue = buTaxMap.get(venue.id) ?? [];
  //     } else if (venue.type === VenueType.LOCATION) {
  //       taxTypeIdsForVenue = locTaxMap.get(venue.id) ?? [];
  //     } else if (venue.type === VenueType.SUB_LOCATION) {
  //       taxTypeIdsForVenue = subLocTaxMap.get(venue.id) ?? [];
  //     }

  //     const taxes = taxTypeIdsForVenue
  //       .map(taxTypeId => {
  //         const taxType = taxTypeMap.get(taxTypeId);
  //         if (!taxType) return null;

  //         return {
  //           tax_type_id: taxTypeId,
  //           tax_type: taxType.type as string,
  //           tax_value: Number(taxType.value),
  //           tax_name: taxType.name,
  //         };
  //       })
  //       .filter((tax): tax is { tax_type_id: number; tax_type: string; tax_value: number; tax_name: string } => tax !== null);

  //     taxMap.set(key, taxes);
  //   }

  //   return taxMap;
  // }

  /**
   * Optimized version of upsertReservation - reduces joins and N+1 queries
   * Main optimizations:
   * 1. Batch fetch prices instead of individual calls
   * 2. Batch fetch taxes instead of individual calls per venue
   * 3. Batch fetch addons instead of individual calls
   * 4. Optimize external distributor lookup
   */
  // async upsertReservationOptimized(
  //   user: AuthenticatedRequest['user'] | null,
  //   data: UpsertReservationPayload,
  // ): Promise<any> {
  //   const currentDate = new Date();
  //   const organization = user?.data_scope?.organization;
  //   const terminal_id = user?.token_record?.terminal_id;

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
  //         select: {
  //           id: true,
  //           expires_at: true,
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
  //         // Optimized: Single query to get organization_id from distributor -> settings -> business_unit
  //         const distributorSetting = await tx.distributor_setting.findFirst({
  //           where: {
  //             distributor_id: data.external_distributor_id,
  //             is_deleted: false,
  //           },
  //           select: {
  //             business_unit: {
  //               select: {
  //                 organization_id: true,
  //               },
  //             },
  //           },
  //         });

  //         if (distributorSetting?.business_unit?.organization_id) {
  //           orgRecord = await tx.organization.findFirst({
  //             where: {
  //               id: distributorSetting.business_unit.organization_id,
  //               is_deleted: false,
  //               is_active: true,
  //             },
  //             select: {
  //               reservation_expire_duration_mins: true,
  //             },
  //           });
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
  //       // OPTIMIZATION: Batch fetch all prices upfront
  //       const priceItems = data.reservation_items.map(item => ({
  //         schedule_id: item.schedule_id ?? 0,
  //         ticket_class_id: item.ticket_class.id,
  //         ticket_type_id: item.ticket_type.id,
  //       }));

  //       const priceMap = await this.getPricesBatchOptimized(priceItems);

  //       // OPTIMIZATION: Collect all unique venues for batch tax fetching
  //       const venues: Array<{ id: number; type: VenueType }> = [];
  //       const venueMap = new Map<string, { id: number; type: VenueType }>();

  //       for (const item of data.reservation_items) {
  //         const priceKey = `${item.schedule_id ?? 0}_${item.ticket_class.id}_${item.ticket_type.id}`;
  //         const priceData = priceMap.get(priceKey);
  //         if (priceData && priceData.venue.id && priceData.venue.type && !priceData.is_tax_inclusive) {
  //           const venueKey = `${priceData.venue.type}_${priceData.venue.id}`;
  //           if (!venueMap.has(venueKey)) {
  //             venues.push({ id: priceData.venue.id, type: priceData.venue.type });
  //             venueMap.set(venueKey, { id: priceData.venue.id, type: priceData.venue.type });
  //           }
  //         }
  //       }

  //       // OPTIMIZATION: Collect addon IDs while we're processing
  //       const allAddonIds = new Set<number>();
  //       data.reservation_items.forEach(item => {
  //         if (item.selected_addons) {
  //           item.selected_addons.forEach(addon => {
  //             allAddonIds.add(Number(addon.id));
  //           });
  //         }
  //       });

  //       // OPTIMIZATION: Fetch taxes and addons in parallel (they don't depend on each other)
  //       const [taxMap, addonsResult] = await Promise.all([
  //         this.getTaxesBatchOptimized(tx, venues),
  //         allAddonIds.size > 0
  //           ? tx.addon.findMany({
  //               where: {
  //                 id: { in: Array.from(allAddonIds) },
  //               },
  //               select: {
  //                 id: true,
  //                 price: true,
  //               },
  //             })
  //           : Promise.resolve([]),
  //       ]);

  //       const addonsMap = new Map<number, { id: number; price: number }>();
  //       addonsResult.forEach(addon => {
  //         addonsMap.set(addon.id, { id: addon.id, price: Number(addon.price) });
  //       });

  //       // Process each reservation item
  //       for (const item of data.reservation_items) {
  //         const priceKey = `${item.schedule_id ?? 0}_${item.ticket_class.id}_${item.ticket_type.id}`;
  //         const priceData = priceMap.get(priceKey);

  //         if (!priceData) {
  //           throw new Error(`Price data not found for schedule ${item.schedule_id}`);
  //         }

  //         const { unit_price, venue, is_tax_inclusive } = priceData;
  //         item.price = unit_price ?? 0;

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

  //           const venueKey = `${venue.type}_${venue.id}`;
  //           const venueTaxes = taxMap.get(venueKey) ?? [];
  //           taxesArr = venueTaxes;
  //         }

  //         let addonPrices: {
  //           addon_id: number;
  //           price: number;
  //           quantity: number;
  //         }[] = [];

  //         if (item.selected_addons && item.selected_addons.length > 0) {
  //           addonPrices = item.selected_addons
  //             .map(selectedAddon => {
  //               const addon = addonsMap.get(Number(selectedAddon.id));
  //               if (!addon) return null;

  //               return {
  //                 addon_id: addon.id,
  //                 price: addon.price,
  //                 quantity: selectedAddon.quantity ?? 0,
  //               };
  //             })
  //             .filter((addon): addon is { addon_id: number; price: number; quantity: number } => addon !== null);
  //         }

  //         const totalAddonsPrice = addonPrices.reduce(
  //           (acc, addon) => acc + addon.price * addon.quantity,
  //           0,
  //         );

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

  //         const totalTaxAmount = taxesArr.reduce((acc, tax) => acc + (tax.tax_amount ?? 0), 0);

  //         // calculate the total price of the item
  //         const totalPrice = unit_price ? taxableAmount + totalTaxAmount : 0;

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

    return transaction;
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
            schedule: {
              select: {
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
        price: 0,
        images: item.product.images.map(image => image.imageUrl),
        quantity: item.quantity,
        is_deleted: item.is_deleted,
        time_slot_label:
          item.schedule?.product_time_slot?.time_slot_range?.start_time +
          ' - ' +
          item.schedule?.product_time_slot?.time_slot_range?.end_time,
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
