import { prisma } from '@/config/prisma';
import { chromium } from 'playwright';

/* =========================================================
   BACKEND PRINT HTML GENERATOR
   ========================================================= */

export async function generatePrintHTML(options: { transaction_id: number; format_type: string }) {
  const { transaction_id, format_type } = options;

  if (!transaction_id || !format_type) {
    throw new Error('transaction_id and format_type are required');
  }

  const reservationData = await getReservationPrintData(transaction_id);

  if (!reservationData.items?.length) {
    throw new Error('No reservation items found');
  }

  const groupedItems = groupItemsByBusinessUnitAndProduct(reservationData.items);

  const results: {
    business_unit_id: number | null;
    layout_id: number;
    html: string;
  }[] = [];

  /* ======================================================
     RECEIPT → SINGLE HTML PER BUSINESS UNIT
     ====================================================== */
  if (format_type === 'reciept') {
    for (const [_businessUnitId, productMap] of groupedItems.entries()) {
      const allItems: any[] = [];

      for (const items of productMap.values()) {
        allItems.push(...items);
      }

      const layout = await prisma.print_format_builder.findFirst({
        where: {
          business_unit_id: reservationData.pos_business_unit_id,
          format_type,
          is_deleted: false,
          is_active: true,
        },
      });

      if (!layout) {
        throw new Error(
          'Receipt layout not found for business unit ID: ' + reservationData.pos_business_unit_id,
        );
      }

      const elements =
        typeof layout.elements === 'string' ? JSON.parse(layout.elements) : (layout.elements ?? []);

      const scopedReservationData = {
        ...reservationData,
        items: allItems,
      };

      const html = generateHTMLForLayout({
        layout,
        elements,
        reservationData: scopedReservationData,
      });

      results.push({
        business_unit_id: reservationData.pos_business_unit_id,
        layout_id: layout.id,
        html,
      });
    }

    return results;
  }

  /* ======================================================
     TICKET → ONE HTML PER PRODUCT
     ====================================================== */
  if (format_type === 'ticket') {
    for (const [businessUnitId, productMap] of groupedItems.entries()) {
      for (const [productName, items] of productMap.entries()) {
        const layout = await prisma.print_format_builder.findFirst({
          where: {
            business_unit_id: businessUnitId,
            format_type,
            is_deleted: false,
            is_active: true,
          },
        });

        if (!layout) {
          throw new Error('Ticket layout not found for business unit ID: ' + businessUnitId);
        }

        const elements =
          typeof layout.elements === 'string'
            ? JSON.parse(layout.elements)
            : (layout.elements ?? []);

        const scopedReservationData = {
          ...reservationData,
          items,
          product_name: productName,
        };

        const html = generateHTMLForLayout({
          layout,
          elements,
          reservationData: scopedReservationData,
        });

        results.push({
          business_unit_id: businessUnitId,
          layout_id: layout.id,
          html,
        });
      }
    }

    return results;
  }

  throw new Error(`Unsupported format_type: ${format_type}`);
}

/* =========================================================
   RESERVATION PRINT DATA
   ========================================================= */

export async function getReservationPrintData(transaction_id: number) {
  // Fetch reservation with items and related product & business unit
  const transaction = await prisma.transaction_master.findFirst({
    where: {
      id: transaction_id,
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      sub_total: true,
      tax_amount: true,
      discount_amount: true,
      grand_total: true,
      payment_date: true,
      payment_mode: {
        select: {
          id: true,
          name: true,
        },
      },
      terminal: {
        select: {
          id: true,
          name: true,
          business_unit_id: true,
          business_unit: {
            select: {
              id: true,
              name: true,
              organization: {
                select: {
                  id: true,
                  name: true,
                  currency_id: true,
                  currency: {
                    select: {
                      code: true,
                    },
                  },
                },
              },
            },
          },
          location: {
            select: {
              id: true,
              name: true,
            },
          },
          sub_location: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      customer: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      user: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          email: true,
          phone: true,
        },
      },
      reservation: {
        select: {
          id: true,
          customer_name: true,
          email: true,
          phone: true,
          reservation_items: {
            where: {
              is_deleted: false,
              is_active: true,
            },
            select: {
              quantity: true,
              unit_price: true,
              total_price: true,
              tax_amount: true,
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
              product: {
                select: {
                  name: true,
                  business_unit: {
                    select: {
                      id: true,
                      name: true,
                      organization: {
                        select: {
                          id: true,
                          name: true,
                          currency_id: true,
                          currency: {
                            select: {
                              code: true,
                            },
                          },
                        },
                      },
                    },
                  },
                  location: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                  sub_location: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
              ticket_class: { select: { name: true } },
              ticket_type: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!transaction) {
    throw new Error('Transaction not found');
  }

  const businessUnitId = transaction?.terminal?.business_unit_id ?? null;
  const currencyId = transaction?.terminal?.business_unit?.organization?.currency_id ?? null;
  const currencyCode = transaction?.terminal?.business_unit?.organization?.currency?.code ?? null;
  const transactionId = transaction?.id ?? null;
  const transactionDatetime = transaction?.payment_date ?? null;
  const transactionAmount = transaction?.grand_total ?? null;

  const items = transaction.reservation?.reservation_items.map(item => ({
    product_name: item.product?.name ?? null,
    ticket_class_name: item.ticket_class?.name ?? null,
    ticket_type_name: item.ticket_type?.name ?? null,
    quantity: item.quantity,
    unit_price: item.unit_price,
    tax_amount: item.tax_amount,
    total_price: item.total_price,
    business_unit_id: item.product?.business_unit?.id ?? null,
    business_unit_name: item.product?.business_unit?.name ?? null,
    location_id: item.product?.location?.id ?? null,
    location_name: item.product?.location?.name ?? null,
    sub_location_id: item.product?.sub_location?.id ?? null,
    sub_location_name: item.product?.sub_location?.name ?? null,
    schedule_date: item.schedule?.date ?? null,
    schedule_start_time: item.schedule?.product_time_slot?.time_slot_range?.start_time ?? null,
    schedule_end_time: item.schedule?.product_time_slot?.time_slot_range?.end_time ?? null,
  }));

  return {
    reservation_id: transaction.reservation?.id,
    customer_name: transaction.reservation?.customer_name,
    customer_email: transaction.reservation?.email,
    customer_phone: transaction.reservation?.phone,
    organization_id: transaction.terminal?.business_unit?.organization?.id ?? null,
    organization_name: transaction.terminal?.business_unit?.organization?.name ?? null,
    pos_business_unit_id: businessUnitId,
    pos_business_unit_name: transaction.terminal?.business_unit?.name,
    pos_location_id: transaction.terminal?.location?.id ?? null,
    pos_location_name: transaction.terminal?.location?.name ?? null,
    pos_sub_location_id: transaction.terminal?.sub_location?.id ?? null,
    pos_sub_location_name: transaction.terminal?.sub_location?.name ?? null,
    pos_terminal_id: transaction.terminal?.id,
    pos_terminal_name: transaction.terminal?.name,
    pos_user_id: transaction.user?.id,
    pos_user_name: transaction.user?.first_name + ' ' + transaction.user?.last_name,
    pos_user_email: transaction.user?.email,
    pos_user_phone: transaction.user?.phone,
    currency_id: currencyId,
    currency_code: currencyCode,
    transaction_id: transactionId,
    transaction_datetime: transactionDatetime,
    transaction_amount: transactionAmount,
    payment_mode: transaction.payment_mode?.name,
    sub_total: transaction.sub_total,
    tax_total: transaction.tax_amount,
    discount_total: transaction.discount_amount,
    grand_total: transaction.grand_total,
    items,
  };
}

/* =========================================================
   ACTUAL HTML GENERATOR
   ========================================================= */
export function generateHTMLForLayout({
  layout,
  elements,
  reservationData,
}: {
  layout: any;
  elements: any[];
  reservationData: any;
}): string {
  const layoutName = layout.name ?? 'Print Layout';
  const fontFamily = layout.font_family ?? 'Courier Prime';
  const paperWidth = layout.paper_width ?? 80; // mm
  const paperHeight = layout.paper_height ?? 200; // mm

  const formatISODate = (value?: string | Date | null): string => {
    if (!value) return '';
    const d = new Date(value);
    return d.toISOString().split('T')[0] || '';
  };

  const formatTime = (value?: string | Date | null): string => {
    if (!value) return '';
    const d = new Date(value);
    return d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  function formatDateTime(value: string | number | Date | null | undefined): string {
    if (!value) return '';

    const date = new Date(value);
    if (isNaN(date.getTime())) return '';

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12 || 12;
    const hourStr = String(hours).padStart(2, '0');

    return `${day}/${month}/${year} ${hourStr}:${minutes} ${ampm}`;
  }

  /* ---------------- CONSTANTS ---------------- */

  const mmToPx = (mm: number) => (mm / 25.4) * 96;

  const pageMarginMm = 3;
  const innerWidthMm = Math.max(paperWidth - pageMarginMm * 2, 0);
  const innerHeightMm = Math.max(paperHeight - pageMarginMm * 2, 0);
  const containerWidthPx = mmToPx(innerWidthMm);

  /* ---------------- PLACEHOLDER REPLACER ---------------- */

  const replacePlaceholders = (text: string | undefined): string => {
    if (!text) return '';

    return text.replace(/\{\{(\w+)\}\}/g, (_match: string, key: string): string => {
      const items = reservationData?.items;

      if (Array.isArray(items)) {
        if (key === 'schedule_date') {
          const item = items.find(i => i?.schedule_date);
          const formatted = formatISODate(item?.schedule_date);
          return formatted || `{{${key}}}`;
        }

        if (key === 'schedule_start_time') {
          const item = items.find(i => i?.schedule_start_time);
          const formatted = formatTime(item?.schedule_start_time);
          return formatted || `{{${key}}}`;
        }

        if (key === 'schedule_end_time') {
          const item = items.find(i => i?.schedule_end_time);
          const formatted = formatTime(item?.schedule_end_time);
          return formatted || `{{${key}}}`;
        }
      }

      const topValue = reservationData?.[key];
      if (topValue != null) {
        if (key === 'transaction_datetime') {
          return formatDateTime(topValue);
        }
        return String(topValue);
      }

      if (!Array.isArray(items) || items.length === 0) {
        return `{{${key}}}`;
      }

      if (key === 'business_unit_name' || key === 'location_name' || key === 'sub_location_name') {
        const first = items.find(i => i?.[key])?.[key];
        return first ? String(first) : `{{${key}}}`;
      }

      if (key === 'product_name') {
        const first = items.find(i => i?.product_name)?.product_name;
        return first ? String(first) : `{{${key}}}`;
      }

      if (key === 'item_name_with_quantity') {
        const map = new Map<string, number>();

        for (const item of items) {
          const type = item?.ticket_type_name;
          const cls = item?.ticket_class_name;
          const qty = Number(item?.quantity) || 0;
          if (!type || !cls || !qty) continue;

          const pair = `${type} - ${cls}`;
          map.set(pair, (map.get(pair) ?? 0) + qty);
        }

        const result = Array.from(map.entries())
          .map(([pair, qty]) => `${pair} (${qty})`)
          .join(', ');

        return result || `{{${key}}}`;
      }

      if (key === 'quantity') {
        const total = items.reduce((sum, i) => sum + (Number(i?.quantity) || 0), 0);
        return String(total);
      }

      const values = items
        .map(i => i?.[key])
        .filter(v => v != null)
        .map(v => (v instanceof Date ? formatISODate(v) : String(v)));

      if (values.length > 0) {
        return values.join(', ');
      }

      return `{{${key}}}`;
    });
  };

  /* ---------------- TEXT MEASUREMENT ---------------- */

  const LINE_HEIGHT_MULTIPLIER = 1.2;

  const estimateWrappedHeight = (text: string, maxWidthPx: number, fontSize: number): number => {
    if (!text.trim()) return 0;

    const fontPx = fontSize * (96 / 72);
    const lineHeightPx = fontPx * LINE_HEIGHT_MULTIPLIER;

    let lines = 1;
    let lineWidth = 0;

    for (const ch of text) {
      const charWidth = ch === ' ' ? fontPx * 0.25 : fontPx * 0.6;

      if (lineWidth + charWidth > maxWidthPx) {
        lines++;
        lineWidth = charWidth;
      } else {
        lineWidth += charWidth;
      }
    }

    return lines * lineHeightPx;
  };

  const estimateTableHeight = (itemCount: number) => {
    if (!reservationData?.items || itemCount === 0) return 30;

    const HEADER_HEIGHT = 32;
    const DASHED_LINE_HEIGHT = 12;
    const NUM_DASHED_LINES = 3;
    const ROW_FONT_SIZE = 9;
    const ROW_MIN_HEIGHT = 20;
    const ROW_MARGIN = 4;
    const DESCRIPTION_COL_WIDTH = 120;

    let totalRowsHeight = 0;
    for (const item of reservationData.items) {
      const description = [item?.product_name, item?.ticket_type_name, item?.ticket_class_name]
        .filter(Boolean)
        .join(' - ');

      const wrappedHeight = estimateWrappedHeight(
        description,
        DESCRIPTION_COL_WIDTH,
        ROW_FONT_SIZE,
      );

      totalRowsHeight += Math.max(wrappedHeight, ROW_MIN_HEIGHT) + ROW_MARGIN;
    }

    return HEADER_HEIGHT + (DASHED_LINE_HEIGHT * NUM_DASHED_LINES) + totalRowsHeight;
  };

  /* ---------------- ROW-BASED LAYOUT ---------------- */

  const rows = new Map<string, any[]>();

  elements.forEach(el => {
    if (!el.rowId) return;
    if (!rows.has(el.rowId)) rows.set(el.rowId, []);
    rows.get(el.rowId)!.push(el);
  });

  const sortedRows = Array.from(rows.entries()).sort(([, a], [, b]) => {
    const ya = Math.min(...a.map(e => e.y));
    const yb = Math.min(...b.map(e => e.y));
    return ya - yb;
  });

  const rowLayout: {
    rowId: string;
    topPx: number;
    heightPx: number;
    elements: any[];
  }[] = [];

  let currentY = 0;

  for (let i = 0; i < sortedRows.length; i++) {
    const rowEntry = sortedRows[i];
    if (!rowEntry) continue;
    const [rowId, rowElements] = rowEntry;

    // Calculate actual rendered height for this row
    let actualRowHeight = 0;

    for (const el of rowElements) {
      if (el.type === 'text') {
        const text = replacePlaceholders(el.content);
        const fontSize = el.style?.fontSize || 12;
        const maxWidthPx = mmToPx(el.maxWidth);
        const textHeight = estimateWrappedHeight(text, maxWidthPx, fontSize);
        actualRowHeight = Math.max(actualRowHeight, textHeight);
      } else if (el.type === 'table' && reservationData?.items) {
        const tableHeight = estimateTableHeight(reservationData.items.length);
        actualRowHeight = Math.max(actualRowHeight, tableHeight);
      } else {
        actualRowHeight = Math.max(actualRowHeight, mmToPx(el.height ?? 0));
      }
    }

    // Calculate spacing from design
    const currentRowOriginalY = mmToPx(Math.min(...rowElements.map((e: any) => e.y)));
    
    let spacing = 0;
    if (i > 0) {
      const prevRowEntry = sortedRows[i - 1];
      if (prevRowEntry) {
        const [, prevRowElements] = prevRowEntry;
        const prevRowOriginalY = mmToPx(Math.min(...prevRowElements.map((e: any) => e.y)));
        
        // **KEY FIX**: Use the DESIGNED height from the element's height/maxHeight property
        const prevDesignedHeight = Math.max(
          ...prevRowElements.map((el: any) => {
            // For tables, use the element's designed height from the layout
            if (el.type === 'table') {
              return mmToPx(el.height ?? 0);
            }
            // For text, estimate single-line height
            if (el.type === 'text') {
              const fontSize = el.style?.fontSize || 12;
              const fontPx = fontSize * (96 / 72);
              return fontPx * LINE_HEIGHT_MULTIPLIER;
            }
            return mmToPx(el.height ?? 0);
          }),
        );
        
        // Calculate the designed spacing between rows
        spacing = currentRowOriginalY - (prevRowOriginalY + prevDesignedHeight);
      }
    } else {
      // First row keeps original position
      currentY = currentRowOriginalY;
    }

    // Position this row
    const rowTopPx = i === 0 ? currentY : currentY + spacing;

    rowLayout.push({
      rowId,
      topPx: rowTopPx,
      heightPx: actualRowHeight,
      elements: rowElements,
    });

    // Update currentY to the bottom of this row for next iteration
    currentY = rowTopPx + actualRowHeight;
  }

  /* ---------------- RENDER ELEMENTS ---------------- */

  const bodyContent = rowLayout
    .flatMap(row =>
      row.elements.map(el => {
        const leftPx = mmToPx(el.x);
        const topPx = row.topPx;
        const widthPx = el.type === 'text' ? 'auto' : `${mmToPx(el.width)}px`;
        const maxWidthPx = el.type === 'text' ? `${mmToPx(el.maxWidth)}px` : widthPx;
        const heightPx = el.type === 'text' || el.type === 'table' ? 'auto' : `${mmToPx(el.height)}px`;

        const style = `
    position:absolute;
    left:${leftPx}px;
    top:${topPx}px;
    width:${widthPx};
    max-width:${maxWidthPx};
    height:${heightPx};
    font-size:${el.style?.fontSize || 12}pt;
    line-height:1.2;
    font-weight:${el.style?.fontWeight || 'normal'};
    font-style:${el.style?.fontStyle || 'normal'};
    text-align:${el.style?.textAlign || 'left'};
    color:${el.style?.color || '#000000'};
    opacity:${el.style?.opacity ?? 1};
    word-wrap:break-word;
    overflow-wrap:break-word;
    white-space:normal;
    ${el.type !== 'text' && el.type !== 'table' ? 'overflow:hidden;' : ''}
    `;

        switch (el.type) {
          case 'text':
            return `<div style="${style}">${replacePlaceholders(el.content)}</div>`;

          case 'line':
            return `<hr style="position:absolute;left:${leftPx}px;top:${topPx}px;width:${mmToPx(el.width)}px;border-top:1px solid ${el.style?.color || '#000'};margin:0" />`;

          case 'dashed_line':
            return `<hr style="position:absolute;left:${leftPx}px;top:${topPx}px;width:${mmToPx(el.width)}px;border-top:1px dashed ${el.style?.color || '#000'};margin:0" />`;

          case 'barcode':
            return `<div style="${style};display:flex;align-items:center;justify-content:center;border:1px dashed #ccc">[BARCODE: ${replacePlaceholders(el.content)}]</div>`;

          case 'qrcode':
            return `<div style="${style};display:flex;align-items:center;justify-content:center;border:1px dashed #ccc">[QR CODE: ${replacePlaceholders(el.content)}]</div>`;

          case 'table': {
            if (el.properties?.source === 'reservation_items' && reservationData?.items) {
              const currency = reservationData.currency_code ?? '';

              const dashedLine = `<div style="border-top:1px dashed #000;margin:6px 0;"></div>`;

              const header = `
              <div style="display:flex;font-size:10pt;margin:4px 0;align-items:center;">
                  <span style="width:30px">QTY</span>
                  <span style="flex:1;padding:0 6px;min-width:0">ITEM DESCRIPTION</span>
                  <span style="width:90px;text-align:right;flex-shrink:0">AMOUNT</span>
              </div>`;

              const rows = reservationData.items
                .map((item: any) => {
                  const qty = item.quantity ?? 0;
                  const description = [
                    item.product_name,
                    item.ticket_type_name,
                    item.ticket_class_name,
                  ]
                    .filter(Boolean)
                    .join(' - ');
                  const amount =
                    currency && item.unit_price != null
                      ? `${currency} ${Number(item.unit_price).toFixed(2)}`
                      : (item.unit_price ?? '');

                  return `
                  <div style="display:flex;font-size:9pt;line-height:1.4;margin:2px 0;min-height:20px;align-items:flex-start;">
                      <span style="width:30px;flex-shrink:0">${qty}</span>
                      <span style="flex:1;padding:0 6px;min-width:0;word-wrap:break-word;white-space:normal">${description}</span>
                      <span style="width:90px;text-align:right;flex-shrink:0">${amount}</span>
                  </div>`;
                })
                .join('');

              return `<div style="${style}">${dashedLine}${header}${dashedLine}${rows}${dashedLine}</div>`;
            }
            return '';
          }
          default:
            return '';
        }
      }),
    )
    .join('\n');

  /* ---------------- CALCULATE DYNAMIC CONTAINER HEIGHT ---------------- */

  let maxBottomPx = mmToPx(innerHeightMm);
  for (const row of rowLayout) {
    const rowBottom = row.topPx + row.heightPx;
    maxBottomPx = Math.max(maxBottomPx, rowBottom);
  }
  const containerHeightPx = maxBottomPx + 40;

  /* ---------------- FINAL HTML ---------------- */

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">
  <title>${layoutName}</title>
  <style>
    @page { size:${paperWidth}mm ${paperHeight}mm; margin:0 }
    body {
      margin:0;
      padding:0;
      font-family:${fontFamily}, monospace;
      background:#f5f5f5;
    }
    .print-container {
      position:relative;
      width:${containerWidthPx}px;
      min-height:${containerHeightPx}px;
      margin:${mmToPx(pageMarginMm)}px auto;
      padding:20px 16px 24px 16px;
      background:#ffffff;
    }
  </style>
</head>
<body>
  <div class="print-container">
    ${bodyContent}
  </div>
</body>
</html>`;
}

export async function htmlToPdf(html: string): Promise<Buffer> {
  const browser = await chromium.launch({
    headless: true,
  });

  const page = await browser.newPage();

  await page.setContent(html, {
    waitUntil: 'networkidle',
  });

  const pdfBuffer = await page.pdf({
    printBackground: true,
    preferCSSPageSize: true,
  });

  await browser.close();
  return pdfBuffer;
}

// helper function to group the product based on name and business unit
function groupItemsByBusinessUnitAndProduct(items: any[]) {
  const map = new Map<number, Map<string, any[]>>();

  for (const item of items) {
    const buId = item.business_unit_id;
    const productName = item.product_name;

    if (!buId || !productName) continue;

    if (!map.has(buId)) {
      map.set(buId, new Map());
    }

    const productMap = map.get(buId)!;

    if (!productMap.has(productName)) {
      productMap.set(productName, []);
    }

    productMap.get(productName)!.push(item);
  }

  return map;
}
