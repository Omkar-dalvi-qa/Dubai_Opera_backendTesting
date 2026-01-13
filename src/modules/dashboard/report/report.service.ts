import { prisma } from "@/config/prisma";
import { SalesSummaryQuery, ReportRow, POSAndBusinessUnitsResponse, TransactionReportRow } from "./report.type";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit-table";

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

        /* ---------------- STEP 1: Fetch booking records ---------------- */
        const records = await prisma.booking_record.findMany({
            where: {
                is_deleted: false,

                ...(businessUnitId && { business_unit_id: businessUnitId }),
                ...(userId && { user_id: userId }),

                ...(fromDate || toDate
                    ? {
                        booking_created_at: {
                            ...(fromDate && { gte: fromDate }),
                            ...(toDate && { lte: toDate }),
                        },
                    }
                    : {}),

                ...(search && {
                    OR: [
                        { product_names: { has: search } },
                        { product_skus: { has: search } },
                    ],
                }),
            },

            select: {
                booking_status: true,

                product_ids: true,
                product_names: true,
                product_skus: true,

                ticket_class_names: true,

                item_quantities: true,
                item_unit_prices: true,
                item_total_prices: true,

                business_unit_name: true,
            },
        });

        /* ---------------- STEP 2: Aggregate ---------------- */
        const map = new Map<string, ReportRow>();

        for (const record of records) {
            const isVoid = record.booking_status === "CANCELLED";

            const count = record.product_ids.length;
            
            for (let i = 0; i < count; i++) {
                const productId = record.product_ids[i];
                const productName = record.product_names[i];
                const sku = record.product_skus[i];
                const ticketClass = record.ticket_class_names[i];

                const qty = record.item_quantities[i] ?? 0;
                const price = Number(record.item_unit_prices[i]);
                const value =
                    Number(record.item_total_prices[i]) ?? price * qty;

                const key = consolidated
                    ? `${productId}`
                    : `${productId}|${ticketClass}`;

                if (
                    productId == null ||
                    productName == null ||
                    sku == null ||
                    ticketClass == null ||
                    qty == null ||
                    price == null
                ) {
                    // skip corrupted row safely
                    continue;
                }

                if (!map.has(key)) {
                    map.set(key, {
                        product_id: productId,
                        product_name: productName,
                        business_unit: record.business_unit_name ?? "N/A",
                        sku,

                        ...(consolidated
                            ? {}
                            : { ticket_class: ticketClass }),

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

                /* -------- Void -------- */
                if (isVoid) {
                    entry.void_qty += qty;
                    entry.void_value += value;
                }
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

        /* ---------------- PDF SETUP ---------------- */

        const doc = new PDFDocument({
            size: "A4",
            margin: 30, // left & right margins
        });

        doc.pipe(stream);

        const consolidated = options?.consolidated ?? false;

        /* ---------------- HEADER ---------------- */

        doc
            .fontSize(18)
            .font("Helvetica")
            .text(options?.title ?? "Sales Summary Report", {
                align: "center",
            })
            .moveDown(0.5);

        /* ---------------- FILTER SUMMARY ---------------- */

        const filters: string[] = [];
        if (options?.userId)
            filters.push(`User ID: ${options.userId}`);

        if (options?.businessUnitId)
            filters.push(`Business Unit ID: ${options.businessUnitId}`);


        if (options?.search)
            filters.push(`Search: ${options.search}`);

        if (options?.consolidated !== false)
            filters.push(`Consolidated: True`);

        if (filters.length > 0) {
            doc.fontSize(10).fillColor("gray");
            filters.forEach(f => doc.text(f));
            doc.fillColor("black").moveDown(0.5);
        }

        /* ---------------- DATE RANGE ---------------- */

        if (options?.fromDate || options?.toDate) {
            doc
                .fontSize(10)
                .font("Helvetica")
                .text(
                    `Period: ${options.fromDate ?? "N/A"} → ${options.toDate ?? "N/A"}`,
                    { align: "left" }
                )
                .moveDown(1);
        }

        /* ---------------- TABLE HEADERS ---------------- */

        const headers: string[] = consolidated
            ? [
                "Product\nName",
                "SKU",
                "Gross\nQty",
                "Gross\nValue",
                "Void\nQty",
                "Void\nValue",
                "Net\nQty",
                "Net\nValue",
            ]
            : [
                "Product\nName",
                "SKU",
                "Class",
                "Sales\nPrice",
                "Gross\nQty",
                "Gross\nValue",
                "Void\nQty",
                "Void\nValue",
                "Net\nQty",
                "Net\nValue",
            ];

        /* ---------------- TABLE ROWS ---------------- */

        const tableRows: string[][] = rows.map(row =>
            consolidated
                ? [
                    row.product_name,
                    row.sku,
                    String(row.gross_qty),
                    row.gross_value.toFixed(2),
                    String(row.void_qty),
                    row.void_value.toFixed(2),
                    String(row.net_qty),
                    row.net_value.toFixed(2),
                ]
                : [
                    row.product_name,
                    row.sku,
                    row.ticket_class ?? "-",
                    row.sales_price.toFixed(2),
                    String(row.gross_qty),
                    row.gross_value.toFixed(2),
                    String(row.void_qty),
                    row.void_value.toFixed(2),
                    String(row.net_qty),
                    row.net_value.toFixed(2),
                ]
        );

        /* ---------------- COLUMN WIDTHS (A4 SAFE) ---------------- */
        // Usable width = 595 - 30 - 30 = 535

        const columnsSize = consolidated
            ? [
                130, // Product
                70, // SKU
                55, // G Qty
                60, // G Val
                45, // V Qty
                60, // V Val
                45, // N Qty
                70, // N Val
            ] // TOTAL = 535
            : [
                100, // Product
                55, // SKU
                55, // Class
                45, // Price
                45, // G Qty
                50, // G Val
                40, // V Qty
                50, // V Val
                40, // N Qty
                55, // N Val
            ]; // TOTAL = 535

        /* ---------------- RENDER TABLE ---------------- */

        await doc.table(
            {
                headers,
                rows: tableRows,
            },
            {
                width: 535,
                columnsSize,
                padding: [3,3,3,3],
                prepareHeader: () =>
                    doc.font("Helvetica-Bold").fontSize(9),
                prepareRow: () =>
                    doc.font("Helvetica").fontSize(9),
            }
        );

        /* ---------------- FOOTER ---------------- */

        doc
            .moveDown(2)
            .fontSize(8)
            .font("Helvetica")
            .text(`Generated on ${new Date().toLocaleString()}`, {
                align: "center",
            });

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

        /* ---------------- FETCH BOOKING RECORDS ---------------- */

        const records = await prisma.booking_record.findMany({
            where: {
                is_deleted: false,

                ...(businessUnitId && { business_unit_id: businessUnitId }),
                ...(userId && { user_id: userId }),

                ...(fromDate || toDate
                    ? {
                        payment_date: {
                            ...(fromDate && { gte: fromDate }),
                            ...(toDate && { lte: toDate }),
                        },
                    }
                    : {}),

                ...(search && {
                    OR: [
                        { product_names: { hasSome: [search] } },
                        { product_skus: { hasSome: [search] } },
                    ],
                }),
            },

            select: {
                id: true,

                payment_date: true,
                payment_status: true,
                // payment_notes: true,

                payment_mode_name: true,

                user_name: true,

                terminal_name: true,

                source: true,

                customer_name: true,
                customer_email: true,

                business_unit_name: true,
                location_name: true,
                sub_location_name: true,

                product_ids: true,
                product_names: true,
                product_skus: true,

                voucher_name: true,
                voucher_type: true,
                discount_amount: true,
                

                ticket_class_names: true,

                item_quantities: true,
                item_unit_prices: true,
                item_total_prices: true,
                item_tax_amounts: true,
                item_addon_amounts: true,

                schedule_dates: true,
                schedule_start_times: true,

                addon_names: true,
            },
        });

        /* ---------------- FLATTEN ---------------- */

        const rows: TransactionReportRow[] = [];

        for (const record of records) {

            const txnDate = record.payment_date;
            if (!txnDate) continue;

            const itemsCount = record.product_ids.length;

            for (let i = 0; i < itemsCount; i++) {

                /* ---- defensive extraction ---- */
                const productName = record.product_names[i];
                const sku = record.product_skus[i];
                const ticketClass = record.ticket_class_names[i];
                const qty = record.item_quantities[i];
                const unitPrice = record.item_unit_prices[i];
                const totalPrice = record.item_total_prices[i];
                const voucher_name = record.voucher_name ?? undefined;
                const voucher_type = record.voucher_type ?? undefined;
                const discount_amount =
                    record.discount_amount != null
                        ? Number(record.discount_amount)
                        : undefined;


                if (
                    productName == null ||
                    sku == null ||
                    ticketClass == null ||
                    qty == null ||
                    unitPrice == null
                ) continue;

                const taxAmount = record.item_tax_amounts[i] ?? 0;
                const addonAmount = record.item_addon_amounts[i] ?? 0;

                const visitDate = record.schedule_dates[i];
                const visitTime = record.schedule_start_times[i];

                /* ---- addons ---- */
                const addonNames =
                    record.addon_names?.length
                        ? record.addon_names.join(", ")
                        : "N/A";

                rows.push({
                    transaction_id: record.id,

                    transaction_date: txnDate.toISOString().split("T")[0],
                    transaction_time: txnDate.toTimeString().slice(0, 8),

                    visit_date: visitDate
                        ? visitDate.toISOString().split("T")[0]
                        : undefined,

                    visit_time: visitTime
                        ? visitTime.toTimeString().slice(0, 8)
                        : undefined,

                    customer_name: record.customer_name ?? "N/A",
                    customer_email: record.customer_email ?? "N/A",

                    product_name: productName,
                    sku,
                    ticket_class: ticketClass,
                    addons: addonNames,

                    business_unit: record.business_unit_name ?? "N/A",
                    location: record.location_name ?? "N/A",
                    sub_location: record.sub_location_name ?? "N/A",

                    sold_price: Number(unitPrice),
                    quantity: qty,

                    discount_name: voucher_name ?? "N/A",
                    discount_type: voucher_type ?? "N/A",
                    discount_amount: discount_amount ?? 0,

                    gross_amount: Number(totalPrice ?? 0),
                    tax_amount: Number(taxAmount),
                    addon_amount: Number(addonAmount),

                    net_price: Number(
                        (
                            Number(totalPrice ?? 0) -
                            Number(taxAmount ?? 0)
                        ).toFixed(2)
                    ),

                    mode_of_payment: record.payment_mode_name ?? "N/A",
                    source: record.source ?? "DIRECT",
                    terminal_name: record.terminal_name ?? "N/A",
                    cashier_name: record.user_name ?? "N/A",

                    // payment_notes: record.payment_notes,
                    payment_notes: "N/A",
                    transaction_status: record.payment_status ?? "UNKNOWN",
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
            consolidated?: boolean;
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
            "Order ID",
            "Product Name",
            "SKU",
            "Product Type",
            "AddOns",
            "Quantity",
            "Discount Name",
            "Discount Type",
            "Discount Amount",
            "Sold Price",
            "Gross Amount",
            "Tax Amount",
            "Addon Amount",
            "Net Amount",
            "Amount Paid",
            "Payment Mode",
            "Payment Notes",
            "Source",
            "POS Name",
            "POS Cashier Name",
            "POS Location",
            "Payment Status",
            "Business Unit",
            "Location",
            "Sub-Location",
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
                "to be added",
                row.product_name,
                row.sku,
                row.ticket_class,
                row.addons ?? "N/A",
                row.quantity,
                row.discount_name,
                row.discount_type,
                row.discount_amount,
                row.sold_price,
                row.gross_amount,
                row.tax_amount,
                row.addon_amount,
                row.net_price,
                row.gross_amount,
                row.mode_of_payment,
                row.payment_notes ?? "N/A",
                row.source,
                row.terminal_name ?? "N/A",
                row.cashier_name,
                "to be added",
                row.transaction_status,
                row.business_unit,
                row.location ?? "N/A",
                row.sub_location ?? "N/A",
            ]);
        }

        /* ---------------- SET FIXED COLUMN WIDTHS ---------------- */
        // Using fixed widths instead of calculating from all cells for better streaming performance
        sheet.columns = [
        { width: 16 }, // Transaction ID
        { width: 14 }, // Transaction Date
        { width: 14 }, // Transaction Time
        { width: 14 }, // Visit Date
        { width: 14 }, // Visit Time
        { width: 22 }, // Customer Name
        { width: 28 }, // Customer Email
        { width: 18 }, // Order ID
        { width: 26 }, // Product Name
        { width: 16 }, // SKU
        { width: 16 }, // Product Type
        { width: 30 }, // AddOns
        { width: 12 }, // Quantity
        { width: 20 }, // Discount Name
        { width: 20 }, // Discount Type
        { width: 20 }, // Discount Amount
        { width: 14 }, // Sold Price
        { width: 16 }, // Gross Amount
        { width: 14 }, // Tax Amount
        { width: 16 }, // Addon Amount
        { width: 16 }, // Net Amount
        { width: 16 }, // Amount Paid
        { width: 16 }, // Payment Mode
        { width: 22 }, // Payment Notes
        { width: 14 }, // Source
        { width: 22 }, // POS Cashier Name
        { width: 18 }, // POS Location
        { width: 16 }, // Payment Status
        { width: 20 }, // Business Unit
        { width: 18 }, // Location
        { width: 20 }, // Sub-Location
        ];
        /* ---------------- COMMIT AND FINALIZE ---------------- */
        await workbook.commit();
    }
}
