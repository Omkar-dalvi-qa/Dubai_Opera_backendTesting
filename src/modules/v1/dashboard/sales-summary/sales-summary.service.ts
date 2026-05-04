import { prisma } from '@/config/prisma';
import { SalesSummaryQuery } from './sales-summary.types';
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit-table";
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

export class SaleSummaryService {
  async getSalesSummary(query: SalesSummaryQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;
    const isConsolidated = query.consolidated === 'true';

    if (!organization) {
      throw new Error('The user is not assigned to any organization');
    }

    /* ---------------- BUILD SEARCH / FILTER / SORT ---------------- */
    const { where: queryWhere } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'product_name' },
        { field: 'product_sku' },
        { field: 'ticket_class_name' },
      ],
      filterFields: [
        { key: 'business_unit_id', field: 'product_business_unit_id', type: 'number' },
        { key: 'user_id',          field: 'user_id',                  type: 'number' },
        { key: 'created_at_min',   field: 'booking_created_at',       type: 'date'   },
        { key: 'created_at_max',   field: 'booking_created_at',       type: 'date'   },
      ],
      defaultSort: { key: 'booking_created_at', sortOrder: 'desc' },
      modelWhereType: prisma.booking_record,
    });

    /* ---------------- DATA SCOPE CONDITIONS ---------------- */
    const additionalConditions: any[] = [];

    if (isBusinessUnitUser(user.data_scope)) {
      additionalConditions.push({ product_business_unit_id: { in: business_unit } });
    }
    if (isOrganizationUser(user.data_scope)) {
      additionalConditions.push({ organization_id: organization });
    }

    const where: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
        { is_deleted: false },
      ],
    };

    const groupByFields = isConsolidated
      ? ['product_id', 'product_name', 'product_sku']
      : ['product_id', 'product_name', 'product_sku', 'ticket_class_name', 'unit_price', 'tax_amount'];

    /* ============================================================
        1️⃣ GROSS SALES (CONVERTED)
    ============================================================ */
    const grossRows = await prisma.booking_record.groupBy({
      by: groupByFields as any,
      where: { ...where, booking_status: 'CONVERTED' },
      _sum: {
        quantity:        true,
        unit_price:      true,
        tax_amount:      true,
        discount_amount: true,
      },
    });

    /* ============================================================
        2️⃣ VOID SALES
        — group by product_id only for consolidated
        — group by product_id + ticket_class_name for non-consolidated
    ============================================================ */
    const voidGroupBy = isConsolidated
      ? ['product_id']
      : ['product_id', 'ticket_class_name'];

    const voidRows = await prisma.booking_record.groupBy({
      by: voidGroupBy as any,
      where: { ...where, payment_status: { in: ['VOID'] } },
      _sum: {
        quantity:        true,
        unit_price:      true,
        tax_amount:      true,
        discount_amount: true,
      },
    });

    /* ---------------- MAP VOID DATA ---------------- */
    // Key: product_id (consolidated) OR product_id|ticket_class_name (non-consolidated)
    const voidMap = new Map<string, { qty: number; value: number }>();

    for (const v of voidRows as any[]) {
      const key = isConsolidated
        ? String(v.product_id)
        : `${v.product_id}|${v.ticket_class_name ?? ''}`;

      voidMap.set(key, {
        qty:   Number(v._sum.quantity   ?? 0),
        value: Number(v._sum.unit_price ?? 0)
            + Number(v._sum.tax_amount ?? 0)
            - Number(v._sum.discount_amount ?? 0),
      });
    }

    /* ============================================================
        3️⃣ FINAL MERGED RESULT
    ============================================================ */
    const rows = grossRows.map((g: any) => {
      // Look up void by matching key
      const voidKey = isConsolidated
        ? String(g.product_id)
        : `${g.product_id}|${g.ticket_class_name ?? ''}`;

      const voidData = voidMap.get(voidKey) ?? { qty: 0, value: 0 };
      const grossQty = Number(g._sum.quantity ?? 0);

      const grossValue = isConsolidated
        ? Number(g._sum.unit_price      ?? 0)
        + Number(g._sum.tax_amount      ?? 0)
        - Number(g._sum.discount_amount ?? 0)
        : (Number(g.unit_price ?? 0)
        +  Number(g.tax_amount ?? 0)
        -  Number(g.discount_amount ?? 0)) * grossQty;

      const baseRow: any = {
        product_id:   g.product_id,
        product_name: g.product_name,
        product_sku:  g.product_sku,

        gross_qty:   grossQty,
        gross_value: grossValue.toFixed(2),

        void_qty:   voidData.qty,
        void_value: voidData.value.toFixed(2),

        net_qty:   grossQty - voidData.qty,
        net_value: (grossValue - voidData.value).toFixed(2),
      };

      if (!isConsolidated) {
        baseRow.ticket_class_name = g.ticket_class_name;
        baseRow.unit_price        = (Number(g.unit_price  ?? 0)
                                  + Number(g.tax_amount  ?? 0)
                                  - Number(g.discount_amount ?? 0)).toFixed(2);
      }

      return baseRow;
    });

    /* ---------------- SORTING ---------------- */
    if (query.sort) {
      const parts    = query.sort.split(':');
      const sortKey  = parts[0];
      const isDesc   = parts[1] === 'desc';

      if (sortKey) {
        rows.sort((a: any, b: any) => {
          const valA = a[sortKey];
          const valB = b[sortKey];

          if (valA == null && valB == null) return 0;
          if (valA == null) return isDesc ? 1  : -1;
          if (valB == null) return isDesc ? -1 :  1;

          if (typeof valA === 'string' && typeof valB === 'string') {
            return isDesc ? valB.localeCompare(valA) : valA.localeCompare(valB);
          }

          return isDesc ? valB - valA : valA - valB;
        });
      }
    }

    /* ---------------- PAGINATION ---------------- */
    const total         = rows.length;
    const limit         = query.limit ? Number(query.limit) : 10;
    const isAll         = String(query.is_all) === 'true';
    const page          = query.page  ? Number(query.page)  : 1;
    const offset        = (page - 1) * limit;
    const paginatedRows = isAll ? rows : rows.slice(offset, offset + limit);

    /* ============================================================
        4️⃣ FILTER OPTIONS
    ============================================================ */
    const businessUnits = await prisma.business_unit.findMany({
      where:  { organization_id: organization, is_deleted: false },
      select: { id: true, name: true },
    });

    const posUsers = await prisma.users.findMany({
      where:  { organization_id: organization, is_deleted: false, is_pos_user: true },
      select: { id: true, first_name: true, last_name: true },
    });

    const tableHeader = [
      { key: 'product_name', title: 'Product Name', sortable: true },
      { key: 'product_sku',  title: 'SKU',          sortable: true },

      ...(!isConsolidated ? [
        { key: 'ticket_class_name', title: 'Class', sortable: true },
        { key: 'unit_price',        title: 'Price', sortable: true },
      ] : []),

      { key: 'gross_qty',   title: 'Gross Qty'   },
      { key: 'gross_value', title: 'Gross Value' },
      { key: 'void_qty',    title: 'Void Qty'    },
      { key: 'void_value',  title: 'Void Value'  },
      { key: 'net_qty',     title: 'Net Qty'     },
      { key: 'net_value',   title: 'Net Value'   },
    ];

    /* ============================================================
        5️⃣ RESPONSE
    ============================================================ */
    return {
      rows: {
        pageHeader: {
          title:               'Sales Summary',
          key:                 'sales_summary',
          showSearch:          true,
          showAdd:             false,
          showActionColumn:    false,
          showBulkDelete:      false,
          showDateRangeFilter: true,
          showExportPdf:       true,
          showExportExcel:     true,
          filterBy: [
            {
              key:     'business_unit_id',
              label:   'Business Unit',
              type:    'select',
              options: businessUnits.map(bu => ({ label: bu.name, value: bu.id })),
            },
            {
              key:     'user_id',
              label:   'Cashier',
              type:    'select',
              options: posUsers.map(u => ({ label: `${u.first_name} ${u.last_name}`, value: u.id })),
            },
            {
              key:     'consolidated',
              label:   'View',
              type:    'boolean',
              options: [{ label: 'Consolidated View', value: true }],
            },
          ],
        },
        tableHeader,
        data: paginatedRows,
      },
      total,
    };
  }

  async generateSalesSummaryPDF(
    stream: any,
    rows: any[],
    options?: {
      title?: string;
      businessUnitId?: number;
      userId?: number;
      search?: string;
      fromDate?: string;
      toDate?: string;
      consolidated?: boolean;
    },
  ): Promise<void> {

    const doc = new PDFDocument({
      size: 'A4',
      margin: 30,
    });

    doc.pipe(stream);

    const consolidated = options?.consolidated ?? false;

    /* ---------------- HEADER ---------------- */
    doc
      .fontSize(18)
      .font('Helvetica')
      .text(options?.title ?? 'Sales Summary Report', {
        align: 'center',
      })
      .moveDown(0.5);

    /* ---------------- FILTER SUMMARY ---------------- */
    const filters: string[] = [];
    if (options?.userId) filters.push(`User ID: ${options.userId}`);
    if (options?.businessUnitId) filters.push(`Business Unit ID: ${options.businessUnitId}`);
    if (options?.search) filters.push(`Search: ${options.search}`);
    if (options?.consolidated !== false) filters.push(`Consolidated: True`);

    if (filters.length > 0) {
      doc.fontSize(10).fillColor('gray');
      filters.forEach(f => doc.text(f));
      doc.fillColor('black').moveDown(0.5);
    }

    /* ---------------- DATE RANGE ---------------- */
    if (options?.fromDate || options?.toDate) {
      doc
        .fontSize(10)
        .font('Helvetica')
        .text(`Period: ${options.fromDate ?? 'N/A'} → ${options.toDate ?? 'N/A'}`, {
          align: 'left',
        })
        .moveDown(1);
    }

    /* ---------------- TABLE HEADERS ---------------- */
    const headers: string[] = consolidated
      ? [
          'Product\nName',
          'SKU',
          'Gross\nQty',
          'Gross\nValue',
          'Void\nQty',
          'Void\nValue',
          'Net\nQty',
          'Net\nValue',
        ]
      : [
          'Product\nName',
          'SKU',
          'Class',
          'Sales\nPrice',
          'Gross\nQty',
          'Gross\nValue',
          'Void\nQty',
          'Void\nValue',
          'Net\nQty',
          'Net\nValue',
        ];

    /* ---------------- TABLE ROWS ---------------- */
    const tableRows: string[][] = rows.map(row =>
      consolidated
        ? [
            row.product_name,
            row.product_sku ?? '-',
            String(row.gross_qty),
            (row.gross_value ?? 0).toFixed(2),
            String(row.void_qty),
            (row.void_value ?? 0).toFixed(2),
            String(row.net_qty),
            (row.net_value ?? 0).toFixed(2),
          ]
        : [
            row.product_name,
            row.product_sku ?? '-',
            row.ticket_class_name ?? '-',
            (row.unit_price ?? 0).toFixed(2),
            String(row.gross_qty),
            (row.gross_value ?? 0).toFixed(2),
            String(row.void_qty),
            (row.void_value ?? 0).toFixed(2),
            String(row.net_qty),
            (row.net_value ?? 0).toFixed(2),
          ],
    );

    /* ---------------- COLUMN WIDTHS (A4 SAFE) ---------------- */
    const columnsSize = consolidated
      ? [130, 70, 55, 60, 45, 60, 45, 70]
      : [100, 55, 55, 45, 45, 50, 40, 50, 40, 55];

    /* ---------------- RENDER TABLE ---------------- */
    await doc.table(
      {
        headers,
        rows: tableRows,
      },
      {
        width: 535,
        columnsSize,
        padding: [3, 3, 3, 3],
        prepareHeader: () => doc.font('Helvetica-Bold').fontSize(9),
        prepareRow: () => doc.font('Helvetica').fontSize(9),
      },
    );

    /* ---------------- FOOTER ---------------- */
    doc
      .moveDown(2)
      .fontSize(8)
      .font('Helvetica')
      .text(`Generated on ${new Date().toLocaleString()}`, {
        align: 'center',
      });

    doc.end();
  }

  async generateSalesSummaryExcel(
    stream: any,
    rows: any[],
    options?: {
      title?: string;
      businessUnitId?: number;
      userId?: number;
      search?: string;
      fromDate?: string;
      toDate?: string;
      consolidated?: boolean;
    },
  ): Promise<void> {

    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: stream as any,
      useStyles: true,
      useSharedStrings: true,
    });

    const sheet = workbook.addWorksheet('Sales Summary');

    const consolidated = options?.consolidated ?? false;

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:J${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Sales Summary Report';
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    sheet.getCell(`A${currentRow}`).alignment = { horizontal: 'center' };
    currentRow += 2;

    /* ---------------- FILTERS (ONE PER LINE) ---------------- */
    const filters: string[] = [];
    if (options?.businessUnitId) filters.push(`Business Unit ID: ${options.businessUnitId}`);
    if (options?.userId) filters.push(`User ID: ${options.userId}`);
    if (options?.search) filters.push(`Search: ${options.search}`);
    if (options?.consolidated == true) filters.push(`Consolidated: Yes`);

    for (const filter of filters) {
      sheet.getCell(`A${currentRow}`).value = filter;
      sheet.getCell(`A${currentRow}`).font = { italic: true };
      currentRow++;
    }

    if (options?.fromDate || options?.toDate) {
      sheet.getCell(`A${currentRow}`).value =
        `Period: ${options.fromDate ?? 'N/A'} → ${options.toDate ?? 'N/A'}`;
      sheet.getCell(`A${currentRow}`).font = { italic: true };
      currentRow++;
    }

    sheet.addRow([]);

    /* ---------------- HEADERS ---------------- */
    const headers = consolidated
      ? [
          'Product',
          'SKU',
          'Gross Qty',
          'Gross Value',
          'Void Qty',
          'Void Value',
          'Net Qty',
          'Net Value',
        ]
      : [
          'Product',
          'SKU',
          'Class',
          'Price',
          'Gross Qty',
          'Gross Value',
          'Void Qty',
          'Void Value',
          'Net Qty',
          'Net Value',
        ];

    sheet.addRow(headers);

    const headerRow = sheet.lastRow!;
    headerRow.font = { bold: true };
    headerRow.alignment = { vertical: 'middle' };

    headerRow.eachCell((cell: any) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEB3B' },
      };
    });

    /* ---------------- DATA ROWS ---------------- */
    for (const row of rows) {
      if (consolidated) {
        sheet.addRow([
          row.product_name,
          row.product_sku ?? '-',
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
          row.product_sku ?? '-',
          row.ticket_class_name ?? '-',
          row.unit_price,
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
    sheet.columns = consolidated
      ? [
          { width: 30 },
          { width: 15 },
          { width: 12 },
          { width: 15 },
          { width: 12 },
          { width: 15 },
          { width: 12 },
          { width: 15 },
        ]
      : [
          { width: 30 },
          { width: 15 },
          { width: 15 },
          { width: 12 },
          { width: 12 },
          { width: 15 },
          { width: 12 },
          { width: 15 },
          { width: 12 },
          { width: 15 },
        ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
