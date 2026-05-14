import { prisma } from '@/config/prisma';
import { OccupancyReportQuery, OccupancyReportRow } from './occupancy-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';
import PDFDocument from 'pdfkit';
export class OccupancyReportService {
  async getOccupancyReport(query: OccupancyReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    /* ---------------- BUILD FILTER ---------------- */
    const { where: queryWhere } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'product_name' },
        { field: 'product_sku' },
      ],
      filterFields: [
        { key: 'screen_name', field: 'screen_name', type: 'string' },
        { key: 'active_bu_id', field: 'product_business_unit_id', type: 'number' },
        { key: 'created_at_min', field: 'payment_date', type: 'date'   },
        { key: 'created_at_max', field: 'payment_date', type: 'date'   },
      ],
      defaultSort: { key: 'payment_date', sortOrder: 'desc' },
      modelWhereType: prisma.booking_record,
    });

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
        {product_type: 'EVENT'},
        { is_deleted: false },
        { booking_status: 'CONVERTED' },
      ],
    };

    /* ---------------- FETCH TICKET CLASSES (needed early) ---------------- */
    const ticketClasses = await prisma.ticket_class.findMany({
      where:  { is_deleted: false },
      select: { id: true, name: true },
    });

    const ticketClassMap        = new Map<string, number>();
    const reverseTicketClassMap = new Map<number, string>();

    ticketClasses.forEach(tc => {
      if (tc.name) {
        ticketClassMap.set(tc.name.toLowerCase(), tc.id);
        reverseTicketClassMap.set(tc.id, tc.name);
      }
    });

    /* ---------------- FETCH SCHEDULES ---------------- */
    const schedules = await prisma.schedule.findMany({
      where: {
        is_deleted: false,
        is_active:  true,
        ...(query.search && {
          product: {
            name: { contains: query.search, mode: 'insensitive' },
            product_type: 'EVENT',
          },
        }),
        ...(query.created_at_min || query.created_at_max ? {
          start_datetime: {
            ...(query.created_at_min && { gte: new Date(query.created_at_min) }),
            ...(query.created_at_max && { lte: new Date(query.created_at_max) }),
          },
        } : {}),
        ...(isBusinessUnitUser(user.data_scope) && {
          business_unit_id: { in: business_unit },
        }),
      },
      select: {
        start_datetime: true,
        product: {
          select: {
            name:     true,
            category: { select: { name: true } },
          },
        },
        product_time_slot: {
          select: {
            time_slot_range: {
              select: { start_time: true, end_time: true },
            },
          },
        },
        eventConfigs: {
          select: {
            screen: { select: { name: true } },
            layout: { select: { id: true, chart_id: true } },
          },
        },
      },
    });

    /* ---------------- FETCH BOOKING RECORDS ---------------- */
    // ✅ Added is_redeemed to select for admits count
    const records = await prisma.booking_record.findMany({
      where,
      select: {
        product_name:      true,
        product_category:  true,
        schedule_date:     true,
        schedule_start:    true,
        schedule_end:      true,
        ticket_class_name: true,
        quantity:          true,
        screen_name:       true,
        seat_chart_id:     true,
        is_redeemed:       true,
      },
    });

    /* ---------------- FETCH UNPAID RESERVATIONS ---------------- */
    const unpaidReservations = await prisma.reservation_item.findMany({
      where: {
        is_deleted: false,
        reservation: { is_deleted: false, status: 'ACTIVE' },
        ...(isBusinessUnitUser(user.data_scope) && {
          product: { business_unit_id: { in: business_unit }, product_type: 'EVENT', },
        }),
      },
      select: {
        product: { select: { name: true } },
        schedule: {
          select: {
            start_datetime: true,
            product_time_slot: {
              select: {
                time_slot_range: {
                  select: { start_time: true, end_time: true },
                },
              },
            },
            eventConfigs: {
              select: {
                layout: { select: { id: true, chart_id: true } },
              },
            },
          },
        },
        ticket_class_id: true,
        quantity:        true,
        seat_chart_id:   true,
      },
    });

    /* ---------------- PREPARE LOOKUPS ---------------- */
    const scheduleLayoutIds = [
      ...new Set(
        schedules
          .map(s => s.eventConfigs?.[0]?.layout?.id)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];

    const chartIds = [
      ...new Set(
        records
          .map(r => r.seat_chart_id)
          .filter((id): id is string => typeof id === 'string' && id.length > 0),
      ),
    ];

    const recordLayouts = chartIds.length
      ? await prisma.screen_layout.findMany({
          where:  { chart_id: { in: chartIds } },
          select: { id: true, chart_id: true },
        })
      : [];

    const layoutMap = new Map<string, number>();
    recordLayouts.forEach(l => { if (l.chart_id) layoutMap.set(l.chart_id, l.id); });

    const allLayoutIds = [
      ...new Set([
        ...scheduleLayoutIds,
        ...recordLayouts.map(l => l.id),
      ]),
    ];

    const capacities = allLayoutIds.length
      ? await prisma.screen_layout_capacity.findMany({
          where:  { screen_layout_id: { in: allLayoutIds }, is_deleted: false },
          select: { screen_layout_id: true, ticket_class_id: true, capacity: true },
        })
      : [];

    const capacityMap = new Map<string, number>();
    capacities.forEach(c => {
      capacityMap.set(`${c.screen_layout_id}|${c.ticket_class_id}`, c.capacity);
    });

    /* ---------------- BASE MAP (ALL ROWS) ---------------- */
    const groupedMap = new Map<string, any>();

    for (const sch of schedules) {
      const layout = sch.eventConfigs?.[0]?.layout;
      if (!layout?.id) continue;

      const layoutId = layout.id;
      const date     = sch.start_datetime?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '';
      const start    = sch.product_time_slot?.time_slot_range?.start_time?.toTimeString().slice(0, 5) ?? '';
      const end      = sch.product_time_slot?.time_slot_range?.end_time?.toTimeString().slice(0, 5)   ?? '';

      const relevantCaps = capacities.filter(c => c.screen_layout_id === layoutId);

      for (const cap of relevantCaps) {
        const key = [date, sch.product.name, cap.ticket_class_id, start, end, layoutId].join('|');

        groupedMap.set(key, {
          date,
          event_name:     sch.product.name,
          event_type:     sch.product.category?.name ?? 'N/A',
          time:           `${start} - ${end}`,
          seat_type:      reverseTicketClassMap.get(cap.ticket_class_id) ?? 'N/A',
          booked:         0,   // ✅ renamed from admits
          admits:         0,   // ✅ new — redeemed bookings count
          unpaid_booking: 0,
          comps:          0,
          layoutId,
          ticketClassId:  cap.ticket_class_id,
          screen:         sch.eventConfigs?.[0]?.screen?.name ?? 'N/A',
        });
      }
    }

    /* ---------------- MERGE BOOKINGS ---------------- */
    for (const record of records) {
      if (!record.schedule_date || !record.schedule_start) continue;

      const date          = record.schedule_date.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '';
      const start         = record.schedule_start.toTimeString().slice(0, 5);
      const end           = record.schedule_end?.toTimeString().slice(0, 5) ?? '';
      const layoutId      = layoutMap.get(record.seat_chart_id ?? '') ?? 0;
      const ticketClassId = ticketClassMap.get(record.ticket_class_name?.toLowerCase() ?? '') ?? 0;

      const key = [date, record.product_name, ticketClassId, start, end, layoutId].join('|');
      if (!groupedMap.has(key)) continue;

      const group    = groupedMap.get(key);
      const qty      = Number(record.quantity ?? 0);

      group.booked  += qty;                              // ✅ all converted bookings
      group.admits += record.is_redeemed ? qty : 0;   // ✅ only redeemed ones
    }

    /* ---------------- MERGE UNPAID RESERVATIONS ---------------- */
    for (const item of unpaidReservations) {
      const sch = item.schedule;
      if (!sch?.start_datetime) continue;

      const date     = sch.start_datetime?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '';
      const start    = sch.product_time_slot?.time_slot_range?.start_time?.toTimeString().slice(0, 5) ?? '';
      const end      = sch.product_time_slot?.time_slot_range?.end_time?.toTimeString().slice(0, 5)   ?? '';
      const layoutId = sch.eventConfigs?.[0]?.layout?.id ?? 0;

      const key = [date, item.product.name, item.ticket_class_id, start, end, layoutId].join('|');
      if (!groupedMap.has(key)) continue;

      const group           = groupedMap.get(key);
      group.unpaid_booking += Number(item.quantity ?? 0);
    }

    /* ---------------- FINAL TRANSFORM ---------------- */
    let rows: OccupancyReportRow[] = Array.from(groupedMap.values()).map(row => {
      const capacity  = capacityMap.get(`${row.layoutId}|${row.ticketClassId}`) ?? 0;
      const available = Math.max(capacity - row.booked, 0);  // ✅ based on booked
      const total     = capacity;                             // ✅ total = full capacity
      const occ       = capacity > 0 ? ((row.booked / capacity) * 100).toFixed(2) : '0.00';

      return {
        date:           row.date,
        event_name:     row.event_name,
        event_type:     row.event_type,
        time:           row.time,
        seat_type:      row.seat_type,
        booked:         row.booked,         // ✅ was admits
        admits:         row.admits,       // ✅ new
        unpaid_booking: row.unpaid_booking,
        comps:          row.comps,
        available,
        total,                              // ✅ new
        screen:         row.screen,
        occ_percentage: `${occ}%`,
      };
    });

    /* ---------------- SEARCH FILTER (post-processing safety net) ---------------- */
    if (query.search) {
      const searchLower = query.search.toLowerCase().trim();
      rows = rows.filter(row =>
        row.event_name?.toLowerCase().includes(searchLower),
      );
    }

    /* ---------------- DEFAULT SORT ---------------- */
    if (!query.sort) {
      rows.sort((a, b) => {
        const isoA = a.date.split('-').reverse().join('-'); // dd-mm-yyyy → yyyy-mm-dd
        const isoB = b.date.split('-').reverse().join('-');
        if (isoA !== isoB) return isoA.localeCompare(isoB);
        return a.event_name.localeCompare(b.event_name);
      });
    }

    /* ---------------- SORTING ---------------- */
    if (query.sort) {
      const [rawKey, sortOrder] = query.sort.split(':');
      const isDesc = sortOrder === 'desc';

      const allowedKeys: (keyof OccupancyReportRow)[] = [
        'date', 'event_name', 'event_type', 'time',
        'seat_type', 'booked', 'admits', 'available', 'total', 'occ_percentage',
      ];

      if (allowedKeys.includes(rawKey as keyof OccupancyReportRow)) {
        const key = rawKey as keyof OccupancyReportRow;

        const parseValue = (val: any) =>
          typeof val === 'string' && val.includes('%') ? parseFloat(val) : val;

        rows.sort((a, b) => {
          const valA = parseValue(a[key]);
          const valB = parseValue(b[key]);

          if (valA == null && valB == null) return 0;
          if (valA == null) return isDesc ? 1  : -1;
          if (valB == null) return isDesc ? -1 : 1;

          if (typeof valA === 'string' && typeof valB === 'string') {
            if (key === 'date') {
              const isoA = valA.split('-').reverse().join('-');
              const isoB = valB.split('-').reverse().join('-');
              return isDesc ? isoB.localeCompare(isoA) : isoA.localeCompare(isoB);
            }
            return isDesc ? valB.localeCompare(valA) : valA.localeCompare(valB);
          }

          return isDesc ? valB - valA : valA - valB;
        });
      }
    }

    /* ---------------- PAGINATION ---------------- */
    const total         = rows.length;
    const isAll         = String(query.is_all) === 'true';
    const limit         = query.limit ? Number(query.limit) : 10;
    const page          = query.page  ? Number(query.page)  : 1;
    const offset        = (page - 1) * limit;
    const paginatedRows = isAll ? rows : rows.slice(offset, offset + limit);

    /* ---------------- RESPONSE ---------------- */
    return {
      rows: {
        pageHeader: {
          title:               'Occupancy Report',
          key:                 'occupancy-report',
          showSearch:          true,
          showAdd:             false,
          showActionColumn:    false,
          showBulkDelete:      false,
          showDateRangeFilter: true,
          showExportExcel:     true,
          showExportPdf:       true,
        },
        tableHeader: [
          { key: 'date',           title: 'Date',            sortable: true  },
          { key: 'event_name',     title: 'Event Name',      sortable: true  },
          { key: 'event_type',     title: 'Event Type',      sortable: true  },
          { key: 'time',           title: 'Time',            sortable: false },
          { key: 'seat_type',      title: 'Seat Type',       sortable: true  },
          { key: 'booked',         title: 'Booked',          sortable: true  },
          { key: 'admits',         title: 'Admits',          sortable: true  },
          { key: 'unpaid_booking', title: 'Unpaid Booking',  sortable: false },
          { key: 'comps',          title: 'Comps',           sortable: false },
          { key: 'available',      title: 'Available',       sortable: true  },
          { key: 'total',          title: 'Total',           sortable: true  },
          { key: 'screen',         title: 'Screen',          sortable: true  },
          { key: 'occ_percentage', title: 'Occ %',           sortable: true  },
        ],
        data: paginatedRows,
      },
      total,
    };
  }

  async generateOccupancyReportPDF(
    stream: any,
    rows: OccupancyReportRow[],
    options?: {
      title?: string;
      businessUnitId?: number;
      search?: string;
      fromDate?: string;
      toDate?: string;
    },
  ): Promise<void> {

    /* ─── ALL ASYNC WORK FIRST ─── */
    const businessUnit = options?.businessUnitId
      ? await prisma.business_unit.findUnique({
          where:  { id: options.businessUnitId },
          select: { name: true, address_line1: true, logo_url: true },
        })
      : null;

    let logoBuffer: Buffer | null = null;
    if (businessUnit?.logo_url) {
      const BUCKET_HOST = process.env['BUCKET_HOST'] ?? '';
      const BUCKET_NAME = process.env['BUCKET_NAME'] ?? '';
      const fullLogoUrl = `${BUCKET_HOST}/${BUCKET_NAME}/${businessUnit.logo_url}`;
      try {
        const response = await fetch(fullLogoUrl);
        if (response.ok) {
          logoBuffer = Buffer.from(await response.arrayBuffer());
        }
      } catch {
        logoBuffer = null;
      }
    }

    /* ─── CREATE DOC ─── */
    const doc = new PDFDocument({
      size: 'A3',
      layout: 'portrait',
      margin: 10,
      bufferPages: true,
    });

    doc.pipe(stream);

    /* ─── DIMENSIONS ─── */
    const margin    = 20;
    const PAD_X     = 5;
    const PAD_Y     = 6;
    const INNER_PAD = 6;
    const CELL_PAD  = 6;

    //              Time  SeatType  Booked  Admits  Unpaid  Comps  Total  Avail  Screen  Occ%
    const INNER   = [80,   95,       50,     50,     75,     60,    50,    55,    90,     46];

    const MOVIE_COL_W = 150;
    const RIGHT_W     = INNER.reduce((s, w) => s + w, 0);
    const tableWidth  = MOVIE_COL_W + RIGHT_W;

    const INNER_HEADERS = [
      'Time', 'Seat Type', 'Booked', 'Admits', 'Unpaid Booking', 'Comps', 'Total', 'Available', 'Screen', 'Occ %',
    ];

    const OUTER_COLS    = [MOVIE_COL_W, ...INNER];
    const OUTER_HEADERS = ['Movie', ...INNER_HEADERS];

    const LOGO_W      = 60;
    const LOGO_H      = 60;
    const OUTER_HDR_H = 20;
    const ROW_H_MIN   = 22;
    const LINE_GAP    = 4;
    const MIN_H       = 80;

    const now          = new Date();
    const createdAtStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;

    /* ─── HELPERS ─── */
    const toMinutes = (t: string): number => {
      const [h = '0', m = '0'] = t.split(':');
      return parseInt(h, 10) * 60 + parseInt(m, 10);
    };

    const calcRuntime = (time: string): string => {
      try {
        const [start = '', end = ''] = time.split(' - ').map((s) => s.trim());
        if (!start || !end) return '-';
        let diff = toMinutes(end) - toMinutes(start);
        if (diff < 0) diff += 24 * 60;
        return String(diff);
      } catch { return '-'; }
    };

    const formatDateLabel = (raw: string): string => {
      try {
        if (/^\d{2}-[A-Za-z]{3}$/.test(raw)) return raw;

        //Parse dd-mm-yyyy explicitly
        const parts = raw.split('-');
        if (parts.length === 3) {
          const [dd, mm, yyyy] = parts;
          const d = new Date(`${yyyy}-${mm}-${dd}`);   // convert to yyyy-mm-dd for safe parsing
          if (isNaN(d.getTime())) return raw;
          return `${String(d.getDate()).padStart(2, '0')}-${d.toLocaleString('en-US', { month: 'short' })}`;
        }
        return raw;
      } catch { return raw; }
    };

    const formatOptionDate = (raw: string): string => {
      try {
        const d = new Date(raw);
        if (isNaN(d.getTime())) return raw;
        const dd   = String(d.getDate()).padStart(2, '0');
        const mm   = String(d.getMonth() + 1).padStart(2, '0');
        const yyyy = d.getFullYear();
        return `${dd}.${mm}.${yyyy}`;
      } catch { return raw; }
    };

    /* ─── measureH ─── */
    const measureH = (
      text: string,
      colWidth: number,
      fontSize: number,
      bold: boolean,
    ): number => {
      doc.fontSize(fontSize).font(bold ? 'Helvetica-Bold' : 'Helvetica');
      const innerW = colWidth - PAD_X * 2;
      const lineH  = doc.currentLineHeight(true);
      const words  = text.split(' ');
      let lines    = 1;
      let lineStr  = '';
      for (const word of words) {
        const test = lineStr ? lineStr + ' ' + word : word;
        if (doc.widthOfString(test) > innerW && lineStr !== '') {
          lines++;
          lineStr = word;
        } else {
          lineStr = test;
        }
      }
      return lines * lineH;
    };

    /* ─── putText ─── */
    const putText = (
      text: string,
      x: number, y: number,
      width: number,
      fontSize: number,
      bold: boolean,
      align: 'left' | 'center' | 'right' = 'left',
      wrap = false,
    ) => {
      doc
        .fontSize(fontSize)
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fillColor('#000000')
        .text(text, x, y, { width, align, lineBreak: wrap, ellipsis: !wrap });
    };

    /* ─── putTextVCenter ─── */
    const putTextVCenter = (
      text: string,
      x: number, cellY: number,
      width: number, cellH: number,
      fontSize: number, bold: boolean,
      align: 'left' | 'center' | 'right' = 'left',
    ) => {
      const textY = cellY + (cellH - fontSize * 1.15) / 2;
      putText(text, x + PAD_X, textY, width - PAD_X * 2, fontSize, bold, align, false);
    };

    /* ─── drawCell ─── */
    const drawCell = (
      text: string,
      x: number, y: number, w: number, h: number,
      bg: string, fontSize: number, bold: boolean,
      align: 'left' | 'center' | 'right' = 'left',
      borderColor = '#bbbbbb',
      wrap = false,
    ) => {
      doc.rect(x, y, w, h).fillColor(bg).fill();
      doc.rect(x, y, w, h).lineWidth(0.3).stroke(borderColor);
      if (wrap) {
        const textH = measureH(text, w, fontSize, bold);
        const textY = y + Math.max(CELL_PAD / 2, (h - textH) / 2);
        putText(text, x + PAD_X, textY, w - PAD_X * 2, fontSize, bold, align, true);
      } else {
        putTextVCenter(text, x, y, w, h, fontSize, bold, align);
      }
    };

    /* ─── drawOuterHeader ─── */
    const drawOuterHeader = (startY: number): number => {
      let x = margin;
      for (let i = 0; i < OUTER_COLS.length; i++) {
        drawCell(OUTER_HEADERS[i] ?? '', x, startY, OUTER_COLS[i]!, OUTER_HDR_H, '#d0d0d0', 8, true, 'center');
        x += OUTER_COLS[i]!;
      }
      return startY + OUTER_HDR_H;
    };

    /* ─── drawDateRow ─── */
    const drawDateRow = (label: string, startY: number): number => {
      const DATE_ROW_H = 20;
      doc.rect(margin, startY, tableWidth, DATE_ROW_H).fillColor('#e8e8e8').fill();
      doc.rect(margin, startY, tableWidth, DATE_ROW_H).lineWidth(0.3).stroke('#bbbbbb');
      putTextVCenter(label, margin, startY, tableWidth, DATE_ROW_H, 9, true, 'left');
      return startY + DATE_ROW_H;
    };

    /* ─── drawPageHeader: FIRST PAGE ONLY ─── */
    const drawPageHeader = (): number => {
      if (logoBuffer) {
        try {
          doc.image(logoBuffer, margin, margin, { width: LOGO_W, height: LOGO_H, fit: [LOGO_W, LOGO_H] });
        } catch {
          doc.rect(margin, margin, LOGO_W, LOGO_H).lineWidth(0.5).stroke('#000000');
        }
      } else {
        doc.rect(margin, margin, LOGO_W, LOGO_H).lineWidth(0.5).stroke('#000000');
        putText('Logo', margin, margin + 26, LOGO_W, 6, false, 'center');
      }

      putText(businessUnit?.name ?? '',             margin, margin + 8,  tableWidth, 13, true,  'center');
      if (businessUnit?.address_line1) {
        putText(businessUnit.address_line1,         margin, margin + 26, tableWidth, 9,  false, 'center');
      }
      putText(options?.title ?? 'Occupancy Report', margin, margin + 40, tableWidth, 11, true,  'center');

      const logoBockBottomY = margin + LOGO_H;
      doc.rect(margin, margin, tableWidth, logoBockBottomY - margin).lineWidth(0.5).stroke('#cccccc');

      let cursorY = logoBockBottomY + 8;

      if (options?.fromDate || options?.toDate || options?.search) {
        const DATE_BAR_H = 18;
        doc.rect(margin, cursorY, tableWidth, DATE_BAR_H).fillColor('#f9f9f9').fill();
        doc.rect(margin, cursorY, tableWidth, DATE_BAR_H).lineWidth(0.5).stroke('#cccccc');

        const fromStr   = options?.fromDate ? `From Date: ${formatOptionDate(options.fromDate)}` : '';
        const toStr     = options?.toDate   ? `To Date: ${formatOptionDate(options.toDate)}`     : '';
        const fromToStr = [fromStr, toStr].filter(Boolean).join('   ');
        const searchStr = options?.search   ? `Search: ${options.search}` : '';

        if (fromToStr && searchStr) {
          putText(fromToStr, margin + PAD_X, cursorY + 4, tableWidth / 2,         9, false, 'left');
          putText(searchStr, margin + PAD_X, cursorY + 4, tableWidth - PAD_X * 2, 9, false, 'right');
        } else if (fromToStr) {
          putText(fromToStr, margin + PAD_X, cursorY + 4, tableWidth - PAD_X * 2, 9, false, 'left');
        } else if (searchStr) {
          putText(searchStr, margin + PAD_X, cursorY + 4, tableWidth - PAD_X * 2, 9, false, 'left');
        }

        cursorY += DATE_BAR_H + 8;
      }

      return cursorY;
    };

    /* ─── bottomLimit ─── */
    const bottomLimit = () => doc.page.height - doc.page.margins.bottom - 30;

    /* ─── GROUP DATA ─── */
    rows.sort((a, b) => {
      const isoA = a.date.split('-').reverse().join('-');
      const isoB = b.date.split('-').reverse().join('-');
      if (isoA !== isoB) return isoA.localeCompare(isoB);
      return a.event_name.localeCompare(b.event_name);
    });

    const grouped = new Map<string, Map<string, OccupancyReportRow[]>>();
    for (const row of rows) {
      if (!grouped.has(row.date)) grouped.set(row.date, new Map());
      const dg = grouped.get(row.date)!;
      if (!dg.has(row.event_name)) dg.set(row.event_name, []);
      dg.get(row.event_name)!.push(row);
    }

    /* ─── START: page 1 gets full header ─── */
    let isFirstPage = true;

    let curY = drawPageHeader();   // ✅ full header on page 1
    isFirstPage = false;
    curY = drawOuterHeader(curY);

    /* ─── MAIN RENDER LOOP ─── */
    for (const [date, events] of grouped) {

      if (curY + 20 + MIN_H > bottomLimit()) {
        doc.addPage();
        curY = isFirstPage            // will always be false here, but kept for safety
          ? (() => { isFirstPage = false; return drawPageHeader(); })()
          : margin;                   // ✅ page 2+ — no header, start at top margin
        curY = drawOuterHeader(curY);
      }

      curY = drawDateRow(formatDateLabel(date), curY);

      for (const [eventName, eventRows] of events) {
        if (!eventRows.length) continue;

        const first       = eventRows[0]!;
        const runtime     = calcRuntime(first.time);
        const totalBooked = eventRows.reduce((s, r) => s + (r.booked ?? 0), 0);
        const totalCap    = eventRows.reduce((s, r) => s + (r.booked ?? 0) + (r.available ?? 0), 0);

        const rowHeights: number[] = eventRows.map(r => {
          const timeH   = measureH(r.time,      INNER[0]!, 8, false);
          const seatH   = measureH(r.seat_type, INNER[1]!, 8, false);
          const screenH = measureH(r.screen,    INNER[8]!, 8, false);
          const needed  = Math.max(timeH, seatH, screenH);
          return Math.max(needed + CELL_PAD, ROW_H_MIN);
        });

        const totalDataH = rowHeights.reduce((s, h) => s + h, 0);

        const movieInnerW = MOVIE_COL_W - PAD_X * 2;
        const line1H = measureH(eventName,                              movieInnerW, 9,   true);
        const line2H = measureH('Language : -',                        movieInnerW, 7.5, false);
        const line3H = measureH(`Genre : ${first.event_type ?? '-'}`,  movieInnerW, 7.5, false);
        const line4H = measureH(`Runtime: ${runtime} minutes`,         movieInnerW, 7.5, false);
        const line5H = measureH(`Total : ${totalBooked} /${totalCap}`, movieInnerW, 7.5, true);

        const movieTextH    = line1H + LINE_GAP + line2H + LINE_GAP + line3H + LINE_GAP + line4H + LINE_GAP + line5H;
        const movieCellNeed = movieTextH + PAD_Y * 2;
        const mergedH       = Math.max(totalDataH + INNER_PAD * 2, movieCellNeed, MIN_H);

        /* ── Page break ── */
        if (curY + mergedH > bottomLimit()) {
          doc.addPage();
          curY = margin;             // ✅ page 2+ — no header, start at top margin
          curY = drawOuterHeader(curY);
        }

        const eventStartY = curY;

        const availableH  = mergedH - INNER_PAD * 2;
        const dataOffsetY = availableH > totalDataH
          ? eventStartY + INNER_PAD + (availableH - totalDataH) / 2
          : eventStartY + INNER_PAD;

        doc.rect(margin + MOVIE_COL_W, eventStartY, RIGHT_W, mergedH).fillColor('#ffffff').fill();
        doc.rect(margin + MOVIE_COL_W, eventStartY, RIGHT_W, mergedH).lineWidth(0.3).stroke('#bbbbbb');

        let rowOffsetY = dataOffsetY;
        for (let i = 0; i < eventRows.length; i++) {
          const r    = eventRows[i]!;
          const rowH = rowHeights[i]!;
          const bg   = i % 2 === 0 ? '#ffffff' : '#f5f5f5';
          let x      = margin + MOVIE_COL_W;

          const vals = [
            r.time,
            r.seat_type,
            String(r.booked),
            String(r.admits),
            String(r.unpaid_booking),
            String(r.comps),
            String(r.total),
            String(r.available),
            r.screen,
            r.occ_percentage,
          ];

          for (let c = 0; c < vals.length; c++) {
            const w    = INNER[c]!;
            const wrap = c === 0 || c === 1 || c === 8;
            const align: 'left' | 'center' = c <= 1 ? 'left' : 'center';
            drawCell(vals[c] ?? '', x, rowOffsetY, w, rowH, bg, 8, false, align, '#bbbbbb', wrap);
            x += w;
          }

          rowOffsetY += rowH;
        }

        curY = eventStartY + mergedH;

        doc.rect(margin, eventStartY, MOVIE_COL_W, mergedH).fillColor('#ffffff').fill();
        doc.rect(margin, eventStartY, MOVIE_COL_W, mergedH).lineWidth(0.3).stroke('#bbbbbb');

        let lineY = eventStartY + PAD_Y;
        putText(eventName,                             margin + PAD_X, lineY, movieInnerW, 9,   true,  'left', true); lineY += line1H + LINE_GAP;
        putText('Language : -',                        margin + PAD_X, lineY, movieInnerW, 7.5, false, 'left', true); lineY += line2H + LINE_GAP;
        putText(`Genre : ${first.event_type ?? '-'}`,  margin + PAD_X, lineY, movieInnerW, 7.5, false, 'left', true); lineY += line3H + LINE_GAP;
        putText(`Runtime: ${runtime} minutes`,         margin + PAD_X, lineY, movieInnerW, 7.5, false, 'left', true); lineY += line4H + LINE_GAP;
        putText(`Total : ${totalBooked} /${totalCap}`, margin + PAD_X, lineY, movieInnerW, 7.5, true,  'left', true);
      }
    }

    /* ─── FOOTER (all pages) ─── */
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const footerY     = doc.page.height - doc.page.margins.bottom - 30;
      const footerWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

      doc
        .moveTo(doc.page.margins.left, footerY - 6)
        .lineTo(doc.page.margins.left + footerWidth, footerY - 6)
        .lineWidth(0.5)
        .stroke('#cccccc');

      doc
        .fontSize(12).font('Helvetica').fillColor('#000000')
        .text(`Created At : ${createdAtStr}`, doc.page.margins.left, footerY, {
          width: footerWidth, align: 'left', lineBreak: false, continued: true,
        })
        .text(`Page ${i + 1} of ${range.count}`, { align: 'right', lineBreak: false });
    }

    doc.end();
  }

  async generateOccupancyReportExcel(
    stream: any,
    rows: OccupancyReportRow[],
    options?: {
      title?: string;
      businessUnitId?: number;
      search?: string;
      fromDate?: string;
      toDate?: string;
    },
  ): Promise<void> {
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: stream as any,
      useStyles: true,
      useSharedStrings: true,
    });

    const sheet = workbook.addWorksheet('Occupancy Report');

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:M${currentRow}`);
    sheet.getCell(`A${currentRow}`).value =
      options?.title ?? 'Occupancy Report';
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    /* ---------------- FILTERS ---------------- */
    const filters: string[] = [];

    if (options?.businessUnitId)
      filters.push(`Business Unit ID: ${options.businessUnitId}`);

    if (options?.search)
      filters.push(`Search: ${options.search}`);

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
    currentRow++;

    /* ---------------- HEADERS ---------------- */

    const headers = [
      'Date',
      'Event Name',
      'Event Type',
      'Time',
      'Seat Type',
      'Booked',
      'Admits',
      'Unpaid Booking',
      'Comps',
      'Total',
      'Available',
      'Screen',
      'Occ %',
    ];

    sheet.addRow(headers);

    const headerRow = sheet.lastRow!;
    headerRow.font = { bold: true };

    headerRow.eachCell((cell: any) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEB3B' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    /* ---------------- DATA ROWS ---------------- */

    rows.sort((a, b) => {
      const isoA = a.date.split('-').reverse().join('-');
      const isoB = b.date.split('-').reverse().join('-');
      if (isoA !== isoB) return isoA.localeCompare(isoB);
      return a.event_name.localeCompare(b.event_name);
    });

    for (const row of rows) {
      sheet.addRow([
        row.date,
        row.event_name,
        row.event_type,
        row.time,
        row.seat_type,
        row.booked,
        row.admits,
        row.comps,
        row.unpaid_booking,
        row.total,
        row.available,
        row.screen,
        row.occ_percentage,
      ]);
    }

    /* ---------------- COLUMN WIDTHS ---------------- */

    sheet.columns = [
      { width: 14 }, // Date
      { width: 26 }, // Event Name
      { width: 22 }, // Event Type
      { width: 18 }, // Time
      { width: 18 }, // Seat Type
      { width: 12 }, // Booked
      { width: 12 }, // Admits
      { width: 22 }, // Unpaid Booking
      { width: 12 }, // Comps
      { width: 14 }, // Total
      { width: 14 }, // Available
      { width: 18 }, // Screen
      { width: 12 }, // Occ %
    ];

    /* ---------------- ALIGN NUMERIC COLUMNS ---------------- */

    const numericColumns = [6, 7, 8, 9, 10, 11]; // admits → available

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === currentRow) return;

      numericColumns.forEach(colIndex => {
        row.getCell(colIndex).alignment = { horizontal: 'center' };
      });
    });

    /* ---------------- COMMIT ---------------- */

    await workbook.commit();
  }
}
