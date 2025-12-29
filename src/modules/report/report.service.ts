import { prisma } from "@/config/prisma";
import { reservation_status } from "@prisma/client";
import { SalesSummaryQuery, ReportRow, POSAndBusinessUnitsResponse, TransactionReportRow  } from "./report.type";

export class ReportService {
    async getAllPOSAndBusinessUnits(): Promise<POSAndBusinessUnitsResponse> {
        const [businessUnits, posUsersRaw] = await Promise.all([
        prisma.business_unit.findMany({
            where: {
            is_deleted: false,
            },
            select: {
            id: true,
            name: true,
            },
            orderBy: {
            name: "asc",
            },
        }),

        prisma.users.findMany({
            where: {
            is_deleted: false,
            is_pos_user: true,
            },
            select: {
            id: true,
            username: true,
            },
            orderBy: {
            username: "asc",
            },
        }),
        ]);

        // 🔁 Map username → name (API contract)
        const posUsers = posUsersRaw.map((u) => ({
        id: u.id,
        name: u.username,
        }));

        return {
        businessUnits,
        posUsers,
        };
    }

    async getSalesSummary(
    query: SalesSummaryQuery = {}
    ): Promise<ReportRow[]> {

    const {
        fromDate,
        toDate,
        businessUnitId,
        userId,
        consolidated,
        search,
    } = query;

    /* ---------------- STEP 1: Fetch raw items ---------------- */
    const rows = await prisma.reservation_item.findMany({
        where: {
        is_deleted: false,

        reservation: {
            is_deleted: false,
            ...(userId && { user_id: userId }),
            ...(fromDate || toDate
            ? {
                created_at: {
                    ...(fromDate && { gte: fromDate }),
                    ...(toDate && { lte: toDate }),
                },
                }
            : {}),
        },

        product: {
            is_deleted: false,
            ...(businessUnitId && { business_unit_id: businessUnitId }),
            ...(search && {
            OR: [
                { name: { contains: search, mode: "insensitive" } },
                { sku: { contains: search, mode: "insensitive" } },
            ],
            }),
        },
        },

        select: {
        quantity: true,
        unit_price: true,
        total_price: true,

        reservation: {
            select: {
            status: true,
            },
        },

        product: {
            select: {
            id: true,
            name: true,
            sku: true,
            business_unit: {
                select: {
                name: true,
                },
            },
            },
        },

        ticket_class: {
            select: {
            name: true,
            },
        },
        },
    });

    /* ---------------- STEP 2: Aggregate ---------------- */
    const map = new Map<string, ReportRow>();

    for (const row of rows) {
        const price = Number(row.unit_price);
        const qty = row.quantity;
        const value = Number(row.total_price ?? price * qty);

        const key = consolidated
        ? `${row.product.id}`
        : `${row.product.id}|${row.ticket_class.name}`;

        if (!map.has(key)) {
        map.set(key, {
            product_id: row.product.id,
            product_name: row.product.name,
            business_unit: row.product.business_unit?.name ?? "N/A",
            sku: row.product.sku,

            ...(consolidated
            ? {}
            : { ticket_class: row.ticket_class.name }),

            sales_price: price,

            gross_qty: 0,
            gross_value: 0,

            void_qty: 0,
            void_value: 0,

            net_qty: 0,
            net_value: 0,
        });
        }

        const entry = map.get(key)!;

        /* -------- Gross -------- */
        entry.gross_qty += qty;
        entry.gross_value += value;

        /* -------- Void (CANCELLED = void) -------- */
        if (row.reservation.status === reservation_status.CANCELLED) {
        entry.void_qty += qty;
        entry.void_value += value;
        }
    }

    /* ---------------- STEP 3: Net ---------------- */
    for (const entry of map.values()) {
        entry.net_qty = entry.gross_qty - entry.void_qty;
        entry.net_value = entry.gross_value - entry.void_value;
    }

    return Array.from(map.values());
    }

    async getTransactionReport(query: {
        fromDate?: Date;
        toDate?: Date;
        businessUnitId?: number;
        userId?: number;
        search?: string;
    }) {
        const {
        fromDate,
        toDate,
        businessUnitId,
        userId,
        search,
        } = query;

        const transactions = await prisma.transaction_master.findMany({
        where: {
            is_deleted: false,

            ...(fromDate || toDate
            ? {
                payment_date: {
                    ...(fromDate && { gte: fromDate }),
                    ...(toDate && { lte: toDate }),
                },
                }
            : {}),

            ...(userId && { user_id: userId }),

            reservation: {
            is_deleted: false,
            },
        },

        select: {
            id: true,
            payment_date: true,
            payment_status: true,
            payment_notes: true,

            user: {
            select: {
                username: true,
            },
            },

            payment_mode: {
            select: {
                name: true,
            },
            },

            reservation: {
            select: {
                customer_name: true,
                email: true,
                source: true,

                reservation_items: {
                where: {
                    is_deleted: false,

                    product: {
                    is_deleted: false,
                    ...(businessUnitId && {
                        business_unit_id: businessUnitId,
                    }),

                    ...(search && {
                        OR: [
                        {
                            name: {
                            contains: search,
                            mode: "insensitive",
                            },
                        },
                        {
                            sku: {
                            contains: search,
                            mode: "insensitive",
                            },
                        },
                        ],
                    }),
                    },
                },

                select: {
                    quantity: true,
                    unit_price: true,
                    tax_amount: true,
                    total_price: true,
                    start_time: true,

                    product: {
                    select: {
                        name: true,
                        sku: true,
                    },
                    },

                    ticket_class: {
                    select: {
                        name: true,
                    },
                    },
                },
                },
            },
            },
        },
        });

        /* ---------------- FLATTEN RESULT ---------------- */

        const rows: TransactionReportRow[] = [];

        for (const txn of transactions) {
        const txnDate = txn.payment_date;

        for (const item of txn.reservation?.reservation_items ?? []) {
            rows.push({
            transaction_id: txn.id,
            transaction_date: txnDate.toISOString().split("T")[0],
            transaction_time: txnDate.toTimeString().slice(0, 8),
            visit_date: item.start_time?.toISOString().split("T")[0],
            visit_time: item.start_time?.toTimeString().slice(0, 8),

            customer_name: txn.reservation?.customer_name ?? "N/A",
            customer_email: txn.reservation?.email ?? "N/A",

            product_name: item.product.name,
            sku: item.product.sku,
            ticket_class: item.ticket_class.name,

            sold_price: Number(item.unit_price),
            quantity: item.quantity,

            gross_amount: Number(item.total_price ?? 0),
            tax_amount: Number(item.tax_amount ?? 0),
            net_price: Number(item.total_price ?? 0),

            mode_of_payment: txn.payment_mode?.name ?? "N/A",
            source: txn.reservation?.source ?? "DIRECT",
            cashier_name: txn.user.username,
            payment_notes: txn.payment_notes,
            transaction_status: txn.payment_status,
            });
        }
        }

        return rows;
    }
}
