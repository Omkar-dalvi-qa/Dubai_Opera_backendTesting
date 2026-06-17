import { product_type } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type {
  CloseShiftCancellationLine,
  CloseShiftGiftCardLine,
  CloseShiftPaymentModeSummary,
  CloseShiftProductAddonLine,
  CloseShiftProductSale,
  CloseShiftSwapLine,
  CloseShiftUserReport,
  CloseShiftVoucherLine,
} from './close-shift-report.types';

type SessionContext = {
  session_id: number;
  user_id: number;
  terminal_id: number | null;
  start_time: Date;
  closing_time: Date;
  organization_name: string;
  location_name: string;
  station_name: string;
  station_code: string | null;
  cashier_name: string;
  currency_code: string;
  currency_symbol: string | null;
};

function toNumber(value: unknown): number {
  return Number(value ?? 0);
}

function parseJsonStringArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).filter(Boolean);
  }
  return [];
}

function seatDetail(seatName: string | null, ticketClass: string | null): string | null {
  const parts = [seatName, ticketClass].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

export async function buildCloseShiftUserReportData(
  ctx: SessionContext,
): Promise<Omit<
  CloseShiftUserReport,
  | 'session_id'
  | 'session_code'
  | 'organization_name'
  | 'location_name'
  | 'station_name'
  | 'station_code'
  | 'cashier_name'
  | 'opening_time'
  | 'closing_time'
  | 'opening_balance_total'
  | 'currency_code'
  | 'currency_symbol'
>> {
  const paymentDateFilter = {
    gte: ctx.start_time,
    lte: ctx.closing_time,
  };
  const activityDateFilter = paymentDateFilter;

  const posBookingWhere = {
    user_id: ctx.user_id,
    terminal_id: ctx.terminal_id,
    sale_channel_code: 'POS',
    is_deleted: false,
  };

  const [
    allBookingRecords,
    addonRows,
    paidTransactions,
    swappedTransactions,
    cancelledBookingRecords,
    refundRows,
    voidTransactions,
    cashCardRows,
    supplementalPayments,
  ] = await Promise.all([
    prisma.booking_record.findMany({
      where: {
        ...posBookingWhere,
        payment_date: paymentDateFilter,
      },
      select: {
        order_number: true,
        product_id: true,
        product_name: true,
        product_type: true,
        quantity: true,
        total_price: true,
        booking_status: true,
        payment_status: true,
        payment_mode_name: true,
        voucher_code: true,
        voucher_name: true,
        offer_discount_amount: true,
        discount_amount: true,
        gift_card_applied: true,
        gift_card_numbers: true,
        gift_card_amounts: true,
        seat_name: true,
        ticket_class_name: true,
        payment_date: true,
        booking_updated_at: true,
      },
      orderBy: { payment_date: 'asc' },
    }),
    prisma.reservation_item_addons.findMany({
      where: {
        is_deleted: false,
        reservation: {
          status: 'CONVERTED',
          user_id: ctx.user_id,
          terminal_id: ctx.terminal_id,
          sale_channel: { code: 'POS' },
          transactions: {
            some: {
              is_deleted: false,
              payment_status: 'PAID',
              payment_date: paymentDateFilter,
            },
          },
        },
        reservation_item: {
          is_deleted: false,
        },
      },
      select: {
        quantity: true,
        total_price: true,
        addon: { select: { name: true } },
        reservation: { select: { order_number: true } },
        reservation_item: {
          select: {
            product_id: true,
            product_type: true,
            product: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.transaction_master.findMany({
      where: {
        user_id: ctx.user_id,
        terminal_id: ctx.terminal_id,
        is_deleted: false,
        payment_status: 'PAID',
        payment_date: paymentDateFilter,
        reservation: { sale_channel: { code: 'POS' } },
      },
      select: {
        id: true,
        grand_total: true,
        payment_mode: { select: { name: true, code: true } },
      },
    }),
    prisma.transaction_master.findMany({
      where: {
        user_id: ctx.user_id,
        terminal_id: ctx.terminal_id,
        is_deleted: false,
        is_swapped: true,
        updated_at: activityDateFilter,
        reservation: { sale_channel: { code: 'POS' } },
      },
      select: {
        grand_total: true,
        updated_at: true,
        payment_mode: { select: { name: true } },
        reservation: { select: { order_number: true } },
      },
      orderBy: { updated_at: 'asc' },
    }),
    prisma.booking_record.findMany({
      where: {
        ...posBookingWhere,
        booking_updated_at: activityDateFilter,
        OR: [
          { booking_status: 'CANCELLED' },
          { payment_status: 'REFUNDED' },
        ],
      },
      select: {
        order_number: true,
        product_name: true,
        quantity: true,
        total_price: true,
        seat_name: true,
        ticket_class_name: true,
        booking_updated_at: true,
        payment_status: true,
        booking_status: true,
      },
      orderBy: { booking_updated_at: 'asc' },
    }),
    prisma.refund_transaction.findMany({
      where: {
        user_id: ctx.user_id,
        is_deleted: false,
        created_at: activityDateFilter,
        transaction: {
          terminal_id: ctx.terminal_id,
          reservation: { sale_channel: { code: 'POS' } },
        },
      },
      select: {
        refund_amount: true,
        created_at: true,
        transaction: {
          select: {
            reservation: { select: { order_number: true } },
          },
        },
        reservation_item: {
          select: {
            product: { select: { name: true } },
            seat_row_name: true,
            seat_number: true,
          },
        },
      },
      orderBy: { created_at: 'asc' },
    }),
    prisma.transaction_master.findMany({
      where: {
        user_id: ctx.user_id,
        terminal_id: ctx.terminal_id,
        is_deleted: false,
        payment_status: 'VOID',
        payment_date: paymentDateFilter,
        reservation: { sale_channel: { code: 'POS' } },
      },
      select: { grand_total: true },
    }),
    prisma.cash_card_transaction.findMany({
      where: {
        is_deleted: false,
        processed_by: ctx.user_id,
        transaction_date: activityDateFilter,
        transaction: {
          terminal_id: ctx.terminal_id,
          reservation: { sale_channel: { code: 'POS' } },
        },
      },
      select: {
        transaction_type: true,
        amount: true,
        transaction_date: true,
        cash_card: { select: { card_number: true } },
        transaction: {
          select: {
            reservation: {
              select: {
                order_number: true,
                reservation_items: {
                  where: { is_deleted: false },
                  take: 1,
                  select: {
                    product: { select: { name: true, product_type: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { transaction_date: 'asc' },
    }),
    prisma.transaction_payment.findMany({
      where: {
        created_at: activityDateFilter,
        transaction: {
          user_id: ctx.user_id,
          terminal_id: ctx.terminal_id,
          is_deleted: false,
          reservation: { sale_channel: { code: 'POS' } },
        },
      },
      select: {
        amount: true,
        created_at: true,
        reference_number: true,
        payment_mode: { select: { name: true } },
        transaction: {
          select: {
            reservation: { select: { order_number: true } },
          },
        },
      },
      orderBy: { created_at: 'asc' },
    }),
  ]);

  const saleRecords = allBookingRecords.filter(
    (row) => row.booking_status === 'CONVERTED' && row.payment_status === 'PAID',
  );

  const eventMap = new Map<
    number,
    {
      event_id: number;
      event_name: string;
      tickets_booked: number;
      addons_sold: number;
      event_sales_total: number;
    }
  >();

  const productMap = new Map<string, CloseShiftProductSale>();

  for (const record of saleRecords) {
    if (record.product_type === 'EVENT') {
      const current = eventMap.get(record.product_id) ?? {
        event_id: record.product_id,
        event_name: record.product_name,
        tickets_booked: 0,
        addons_sold: 0,
        event_sales_total: 0,
      };
      current.tickets_booked += toNumber(record.quantity);
      current.event_sales_total += toNumber(record.total_price);
      eventMap.set(record.product_id, current);
      continue;
    }

    const key = `${record.product_type ?? 'OTHER'}:${record.product_id}`;
    const current = productMap.get(key) ?? {
      product_type: record.product_type ?? 'OTHER',
      product_id: record.product_id,
      product_name: record.product_name,
      quantity: 0,
      total_amount: 0,
      addons_sold: 0,
      addon_sales_total: 0,
    };
    current.quantity += toNumber(record.quantity);
    current.total_amount += toNumber(record.total_price);
    productMap.set(key, current);
  }

  const product_addons: CloseShiftProductAddonLine[] = [];

  for (const addon of addonRows) {
    const parentType = addon.reservation_item.product_type ?? 'OTHER';
    const parentId = addon.reservation_item.product.id;
    const parentName = addon.reservation_item.product.name;
    const addonQty = toNumber(addon.quantity);
    const addonAmount = toNumber(addon.total_price);

    if (parentType === product_type.EVENT) {
      const current = eventMap.get(parentId) ?? {
        event_id: parentId,
        event_name: parentName,
        tickets_booked: 0,
        addons_sold: 0,
        event_sales_total: 0,
      };
      current.addons_sold += addonQty;
      eventMap.set(parentId, current);
      continue;
    }

    const key = `${parentType}:${parentId}`;
    const current = productMap.get(key) ?? {
      product_type: String(parentType),
      product_id: parentId,
      product_name: parentName,
      quantity: 0,
      total_amount: 0,
      addons_sold: 0,
      addon_sales_total: 0,
    };
    current.addons_sold += addonQty;
    current.addon_sales_total += addonAmount;
    productMap.set(key, current);

    product_addons.push({
      order_number: addon.reservation.order_number ?? null,
      parent_product_type: String(parentType),
      parent_product_name: parentName,
      addon_name: addon.addon.name,
      quantity: addonQty,
      total_amount: addonAmount,
    });
  }

  const events = Array.from(eventMap.values()).sort((a, b) =>
    a.event_name.localeCompare(b.event_name),
  );
  const product_sales = Array.from(productMap.values()).sort((a, b) =>
    a.product_name.localeCompare(b.product_name),
  );
  product_addons.sort((a, b) => {
    const byParent = a.parent_product_name.localeCompare(b.parent_product_name);
    if (byParent !== 0) return byParent;
    return a.addon_name.localeCompare(b.addon_name);
  });

  const paymentModeMap = new Map<string, CloseShiftPaymentModeSummary>();
  for (const txn of paidTransactions) {
    const key = txn.payment_mode?.name ?? 'Unknown';
    const current = paymentModeMap.get(key) ?? {
      payment_mode_name: txn.payment_mode?.name ?? 'Unknown',
      payment_mode_code: txn.payment_mode?.code ?? null,
      transaction_count: 0,
      total_amount: 0,
    };
    current.transaction_count += 1;
    current.total_amount += toNumber(txn.grand_total);
    paymentModeMap.set(key, current);
  }

  const payment_modes = Array.from(paymentModeMap.values()).sort((a, b) =>
    a.payment_mode_name.localeCompare(b.payment_mode_name),
  );

  const swapSupplementByOrder = new Map<string, number>();
  for (const payment of supplementalPayments) {
    const ref = payment.reference_number ?? '';
    if (!ref.includes('SWAP-SUPPLEMENT')) continue;
    const orderNumber = payment.transaction?.reservation?.order_number ?? '';
    swapSupplementByOrder.set(
      orderNumber,
      (swapSupplementByOrder.get(orderNumber) ?? 0) + toNumber(payment.amount),
    );
  }

  const swaps: CloseShiftSwapLine[] = swappedTransactions.map((txn) => ({
    order_number: txn.reservation?.order_number ?? null,
    product_name: null,
    seat_detail: null,
    amount:
      swapSupplementByOrder.get(txn.reservation?.order_number ?? '') ??
      toNumber(txn.grand_total),
    payment_mode_name: txn.payment_mode?.name ?? null,
    occurred_at: txn.updated_at.toISOString(),
  }));

  const cancellations: CloseShiftCancellationLine[] = cancelledBookingRecords.map((row) => ({
    order_number: row.order_number,
    product_name: row.product_name,
    seat_detail: seatDetail(row.seat_name, row.ticket_class_name),
    quantity: toNumber(row.quantity),
    refund_amount: toNumber(row.total_price),
    cancellation_type:
      row.booking_status === 'CANCELLED' && row.payment_status === 'REFUNDED'
        ? 'FULL'
        : 'PARTIAL',
    occurred_at: row.booking_updated_at.toISOString(),
  }));

  if (cancellations.length === 0 && refundRows.length > 0) {
    for (const refund of refundRows) {
      const seat =
        refund.reservation_item.seat_row_name || refund.reservation_item.seat_number
          ? `${refund.reservation_item.seat_row_name ?? ''}${refund.reservation_item.seat_number ?? ''}`.trim()
          : null;
      cancellations.push({
        order_number: refund.transaction?.reservation?.order_number ?? null,
        product_name: refund.reservation_item.product?.name ?? null,
        seat_detail: seat,
        quantity: 1,
        refund_amount: toNumber(refund.refund_amount),
        cancellation_type: 'PARTIAL',
        occurred_at: refund.created_at.toISOString(),
      });
    }
  }

  const vouchers: CloseShiftVoucherLine[] = saleRecords
    .filter((row) => Boolean(row.voucher_code?.trim()))
    .map((row) => ({
      order_number: row.order_number,
      voucher_code: row.voucher_code as string,
      voucher_name: row.voucher_name,
      discount_amount:
        toNumber(row.offer_discount_amount) || toNumber(row.discount_amount),
      product_name: row.product_name,
      occurred_at: (row.payment_date ?? row.booking_updated_at).toISOString(),
    }));

  const gift_cards: CloseShiftGiftCardLine[] = [];

  for (const record of saleRecords) {
    if (record.product_type === 'CASH_CARD') {
      gift_cards.push({
        activity_type: 'PURCHASE',
        order_number: record.order_number,
        product_name: record.product_name,
        card_number: parseJsonStringArray(record.gift_card_numbers)[0] ?? null,
        amount: toNumber(record.total_price),
        occurred_at: (record.payment_date ?? record.booking_updated_at).toISOString(),
      });
    }

    if (record.gift_card_applied) {
      const numbers = parseJsonStringArray(record.gift_card_numbers);
      const amounts = parseJsonStringArray(record.gift_card_amounts);
      const totalRedeemed = amounts.reduce((sum, value) => sum + toNumber(value), 0);
      gift_cards.push({
        activity_type: 'REDEMPTION',
        order_number: record.order_number,
        product_name: record.product_name,
        card_number: numbers[0] ?? null,
        amount: totalRedeemed,
        occurred_at: (record.payment_date ?? record.booking_updated_at).toISOString(),
      });
    }
  }

  for (const cardTxn of cashCardRows) {
    const productName =
      cardTxn.transaction?.reservation?.reservation_items?.[0]?.product?.name ?? null;
    let activity_type: CloseShiftGiftCardLine['activity_type'] = 'OTHER';
    if (cardTxn.transaction_type === 'ISSUE') activity_type = 'PURCHASE';
    else if (cardTxn.transaction_type === 'RECHARGE') activity_type = 'RECHARGE';
    else if (cardTxn.transaction_type === 'SWIPE' || cardTxn.transaction_type === 'DEBIT') {
      activity_type = 'REDEMPTION';
    }

    gift_cards.push({
      activity_type,
      order_number: cardTxn.transaction?.reservation?.order_number ?? null,
      product_name: productName,
      card_number: cardTxn.cash_card?.card_number ?? null,
      amount: toNumber(cardTxn.amount),
      occurred_at: cardTxn.transaction_date.toISOString(),
    });
  }

  const sales_amount = paidTransactions.reduce(
    (sum, txn) => sum + toNumber(txn.grand_total),
    0,
  );
  const refunds_amount = cancellations.reduce(
    (sum, row) => sum + row.refund_amount,
    0,
  );
  const voids_amount = voidTransactions.reduce(
    (sum, txn) => sum + toNumber(txn.grand_total),
    0,
  );

  const productAddonQty = product_sales.reduce((sum, row) => sum + row.addons_sold, 0);
  const eventAddonQty = events.reduce((sum, event) => sum + event.addons_sold, 0);

  const totals = {
    tickets_booked: events.reduce((sum, event) => sum + event.tickets_booked, 0),
    addons_sold: eventAddonQty + productAddonQty,
    sales_amount,
    refunds_amount,
    voids_amount,
    swaps_count: swaps.length,
    cancellations_count: cancellations.length,
    vouchers_applied: vouchers.length,
    gift_card_purchases: gift_cards.filter((row) => row.activity_type === 'PURCHASE').length,
    gift_card_redemptions: gift_cards.filter((row) => row.activity_type === 'REDEMPTION').length,
  };

  return {
    events,
    product_sales,
    product_addons,
    payment_modes,
    swaps,
    cancellations,
    vouchers,
    gift_cards,
    totals,
  };
}
