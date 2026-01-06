import { prisma } from "@/config/prisma";
import { reservation_status } from "@prisma/client";
import { SalesSummaryQuery, ReportRow, POSAndBusinessUnitsResponse, TransactionReportRow } from "./report.type";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";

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

    async generateSalesSummaryPDF(
        stream: any,
        rows: ReportRow[],
        options?: {
            title?: string;
            businessUnitId?: number;
            userId?: number;
            search?: string;
            fromDate?: string;
            toDate?: string;
            consolidated?: boolean;
        }
    ): Promise<void> {
        const doc = new PDFDocument({
            size: "A4",
            margin: 30,  // Reduced margin for more space
        });

        // ✅ Pipe PDF stream directly to response
        doc.pipe(stream);

        const consolidated = options?.consolidated ?? false;

        /* ---------------- HEADER ---------------- */

        doc
            .fontSize(18)
            .text(options?.title ?? "Sales Summary Report", {
                align: "center",
            })
            .moveDown(0.5);

        /* ----------- FILTER SUMMARY (NEW) ----------- */

        const filters: string[] = [];

        if (options?.businessUnitId) {
            filters.push(`Business Unit ID: ${options.businessUnitId}`);
        }

        if (options?.userId) {
            filters.push(`User ID: ${options.userId}`);
        }

        if (options?.search) {
            filters.push(`Search: ${options.search}`);
        }

        if (options?.consolidated !== false) {
            filters.push(`Consolidated: "True"}`);
        }

        if (filters.length > 0) {
            doc.fontSize(10).fillColor("gray");

            for (const filter of filters) {
                doc.text(filter, {
                    align: "left",
                });
            }

            doc.fillColor("black").moveDown(0.5);
        }


        /* ----------- DATE RANGE ----------- */

        if (options?.fromDate || options?.toDate) {
            doc
                .fontSize(10)
                .text(
                    `Period: ${options.fromDate ?? "N/A"} → ${options.toDate ?? "N/A"}`,
                    { align: "left" }
                )
                .moveDown(1);
        }

        doc.moveDown(0.5);

        /* ---------------- COLUMN DEFINITIONS ---------------- */

        const columnX = consolidated
            ? {
                product: 30,
                sku: 140,
                price: 200,
                grossQty: 260,
                grossVal: 310,
                voidQty: 370,
                voidVal: 420,
                netQty: 475,
                netVal: 525,
            }
            : {
                product: 30,
                sku: 120,
                class: 180,
                price: 235,
                grossQty: 280,
                grossVal: 325,
                voidQty: 375,
                voidVal: 420,
                netQty: 470,
                netVal: 515,
            };

        const tableTop = doc.y;

        /* ---------------- TABLE HEADER ---------------- */
        doc.fontSize(9).font("Helvetica-Bold");

        doc.text("Product", columnX.product, tableTop);
        doc.text("SKU", columnX.sku, tableTop);

        !consolidated && doc.text("Class", columnX.class, tableTop);
        !consolidated && doc.text("Price", columnX.price, tableTop);

        doc.text("G. Qty", columnX.grossQty, tableTop);
        doc.text("G. Val", columnX.grossVal, tableTop);
        doc.text("V. Qty", columnX.voidQty, tableTop);
        doc.text("V. Val", columnX.voidVal, tableTop);
        doc.text("N. Qty", columnX.netQty, tableTop);
        doc.text("N. Val", columnX.netVal, tableTop);

        doc
            .moveTo(30, tableTop + 14)
            .lineTo(565, tableTop + 14)  // A4 width (595) - right margin (30)
            .stroke();

        doc.font("Helvetica");

        /* ---------------- TABLE ROWS ---------------- */
        let y = tableTop + 20;

        for (const row of rows) {
            if (y > 770) {
                doc.addPage();
                y = 50;
            }

            doc.fontSize(9);

            doc.text(row.product_name, columnX.product, y, { width: 110 });
            doc.text(row.sku, columnX.sku, y);

            !consolidated && doc.text(row.ticket_class ?? "-", columnX.class, y);

            !consolidated && doc.text(row.sales_price.toFixed(2), columnX.price, y, {
                width: 40,
                align: "right",
            });

            doc.text(row.gross_qty.toString(), columnX.grossQty, y, {
                width: 30,
                align: "right",
            });

            doc.text(row.gross_value.toFixed(2), columnX.grossVal, y, {
                width: 40,
                align: "right",
            });

            doc.text(row.void_qty.toString(), columnX.voidQty, y, {
                width: 30,
                align: "right",
            });

            doc.text(row.void_value.toFixed(2), columnX.voidVal, y, {
                width: 40,
                align: "right",
            });

            doc.text(row.net_qty.toString(), columnX.netQty, y, {
                width: 30,
                align: "right",
            });

            doc.text(row.net_value.toFixed(2), columnX.netVal, y, {
                width: 40,
                align: "right",
            });

            y += 16;
        }

        /* ---------------- FOOTER ---------------- */
        doc
            .moveDown(2)
            .fontSize(8)
            .text(`Generated on ${new Date().toLocaleString()}`, {
                align: "center",
            });

        // Finalize PDF and close stream
        doc.end();
    }

    async generateSalesSummaryExcel(
        stream: any,
        rows: ReportRow[],
        options?: {
            title?: string;
            businessUnitId?: number;
            userId?: number;
            search?: string;
            fromDate?: string;
            toDate?: string;
            consolidated?: boolean;
        }
    ): Promise<void> {
        const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
            stream: stream as any,
            useStyles: true,
            useSharedStrings: true,
        });

        const sheet = workbook.addWorksheet("Sales Summary");

        const consolidated = options?.consolidated ?? false;

        let currentRow = 1;

        /* ---------------- TITLE ---------------- */
        sheet.mergeCells(`A${currentRow}:J${currentRow}`);
        sheet.getCell(`A${currentRow}`).value =
            options?.title ?? "Sales Summary Report";

        sheet.getCell(`A${currentRow}`).font = {
            size: 16,
            bold: true,
        };

        sheet.getCell(`A${currentRow}`).alignment = {
            horizontal: "center",
        };

        currentRow += 2;

        /* ---------------- FILTERS (ONE PER LINE) ---------------- */
        const filters: string[] = [];

        if (options?.businessUnitId)
            filters.push(`Business Unit ID: ${options.businessUnitId}`);
        if (options?.userId)
            filters.push(`User ID: ${options.userId}`);
        if (options?.search)
            filters.push(`Search: ${options.search}`);
        if (options?.consolidated == true)
            filters.push(`Consolidated: Yes`);

        for (const filter of filters) {
            sheet.getCell(`A${currentRow}`).value = filter;
            sheet.getCell(`A${currentRow}`).font = { italic: true };
            currentRow++;
        }

        if (options?.fromDate || options?.toDate) {
            sheet.getCell(`A${currentRow}`).value = `Period: ${options.fromDate ?? "N/A"
                } → ${options.toDate ?? "N/A"}`;
            sheet.getCell(`A${currentRow}`).font = { italic: true };
            currentRow++;
        }

        sheet.addRow([]);

        /* ---------------- HEADERS ---------------- */
        const headers = consolidated
            ? [
                "Product",
                "SKU",
                "Gross Qty",
                "Gross Value",
                "Void Qty",
                "Void Value",
                "Net Qty",
                "Net Value",
            ]
            : [
                "Product",
                "SKU",
                "Class",
                "Price",
                "Gross Qty",
                "Gross Value",
                "Void Qty",
                "Void Value",
                "Net Qty",
                "Net Value",
            ];

        sheet.addRow(headers);

        const headerRow = sheet.lastRow!;

        headerRow.font = { bold: true };
        headerRow.alignment = { vertical: "middle" };

        headerRow.eachCell((cell) => {
            cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FFFFEB3B" },
            };
        });

        /* ---------------- DATA ROWS ---------------- */
        for (const row of rows) {
            if (consolidated) {
                sheet.addRow([
                    row.product_name,
                    row.sku,
                    row.gross_qty,
                    row.gross_value,
                    row.void_qty,
                    row.void_value,
                    row.net_qty,
                    row.net_value,
                ]);
            } else {
                sheet.addRow([
                    row.product_name,
                    row.sku,
                    row.ticket_class ?? "-",
                    row.sales_price,
                    row.gross_qty,
                    row.gross_value,
                    row.void_qty,
                    row.void_value,
                    row.net_qty,
                    row.net_value,
                ]);
            }
            currentRow++;
        }

        /* ---------------- SET FIXED COLUMN WIDTHS ---------------- */
        // Using fixed widths instead of calculating from all cells for better streaming performance
        sheet.columns = consolidated
            ? [
                { width: 30 }, // Product
                { width: 15 }, // SKU
                { width: 12 }, // Gross Qty
                { width: 15 }, // Gross Value
                { width: 12 }, // Void Qty
                { width: 15 }, // Void Value
                { width: 12 }, // Net Qty
                { width: 15 }, // Net Value
            ]
            : [
                { width: 30 }, // Product
                { width: 15 }, // SKU
                { width: 15 }, // Class
                { width: 12 }, // Price
                { width: 12 }, // Gross Qty
                { width: 15 }, // Gross Value
                { width: 12 }, // Void Qty
                { width: 15 }, // Void Value
                { width: 12 }, // Net Qty
                { width: 15 }, // Net Value
            ];

        /* ---------------- COMMIT AND FINALIZE ---------------- */
        await workbook.commit();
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

    async generateTransactionReportExcel(
        stream: any,
        rows: TransactionReportRow[],
        options?: {
            title?: string;
            businessUnitId?: number;
            userId?: number;
            search?: string;
            fromDate?: string;
            toDate?: string;
        }
    ): Promise<void> {
        const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
            stream: stream as any,
            useStyles: true,
            useSharedStrings: true,
        });

        const sheet = workbook.addWorksheet("Transaction Report");

        let currentRow = 1;

        /* ---------------- TITLE ---------------- */
        sheet.mergeCells(`A${currentRow}:O${currentRow}`);
        sheet.getCell(`A${currentRow}`).value =
            options?.title ?? "Transaction Report";

        sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };

        currentRow += 2;

        /* ---------------- FILTERS ---------------- */
        const filters: string[] = [];

        if (options?.businessUnitId)
            filters.push(`Business Unit ID: ${options.businessUnitId}`);
        if (options?.userId)
            filters.push(`User ID: ${options.userId}`);
        if (options?.search)
            filters.push(`Search: ${options.search}`);

        for (const filter of filters) {
            sheet.getCell(`A${currentRow}`).value = filter;
            sheet.getCell(`A${currentRow}`).font = { italic: true };
            currentRow++;
        }

        if (options?.fromDate || options?.toDate) {
            sheet.getCell(`A${currentRow}`).value = `Period: ${options.fromDate ?? "N/A"
                } → ${options.toDate ?? "N/A"}`;
            sheet.getCell(`A${currentRow}`).font = { italic: true };
            currentRow++;
        }

        sheet.addRow([]);

        /* ---------------- HEADERS ---------------- */
        const headers = [
            "Transaction ID",
            "Transaction Date",
            "Transaction Time",
            "Visit Date",
            "Visit Time",
            "Customer Name",
            "Customer Email",
            "Product",
            "SKU",
            "Class",
            "Quantity",
            "Sold Price",
            "Gross Amount",
            "Tax Amount",
            "Net Amount",
            "Payment Mode",
            "Source",
            "Cashier",
            "Payment Status",
        ];

        sheet.addRow(headers);

        const headerRow = sheet.lastRow!;
        headerRow.font = { bold: true };

        headerRow.eachCell((cell) => {
            cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FFFFEB3B" },
            };
            cell.alignment = { vertical: "middle" };
        });

        /* ---------------- DATA ROWS ---------------- */
        for (const row of rows) {
            sheet.addRow([
                row.transaction_id,
                row.transaction_date,
                row.transaction_time,
                row.visit_date,
                row.visit_time,
                row.customer_name,
                row.customer_email,
                row.product_name,
                row.sku,
                row.ticket_class,
                row.quantity,
                row.sold_price,
                row.gross_amount,
                row.tax_amount,
                row.net_price,
                row.mode_of_payment,
                row.source,
                row.cashier_name,
                row.transaction_status,
            ]);
        }

        /* ---------------- SET FIXED COLUMN WIDTHS ---------------- */
        // Using fixed widths instead of calculating from all cells for better streaming performance
        sheet.columns = [
            { width: 15 }, // Transaction ID
            { width: 15 }, // Transaction Date
            { width: 15 }, // Transaction Time
            { width: 12 }, // Visit Date
            { width: 12 }, // Visit Time
            { width: 20 }, // Customer Name
            { width: 25 }, // Customer Email
            { width: 25 }, // Product
            { width: 15 }, // SKU
            { width: 15 }, // Class
            { width: 10 }, // Quantity
            { width: 12 }, // Sold Price
            { width: 15 }, // Gross Amount
            { width: 12 }, // Tax Amount
            { width: 15 }, // Net Amount
            { width: 15 }, // Payment Mode
            { width: 12 }, // Source
            { width: 15 }, // Cashier
            { width: 15 }, // Payment Status
        ];

        /* ---------------- COMMIT AND FINALIZE ---------------- */
        await workbook.commit();
    }
}
