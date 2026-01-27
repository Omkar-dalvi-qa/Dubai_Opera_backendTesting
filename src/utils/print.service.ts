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

  /* ---------------- ROW-BASED LAYOUT (SORTED BY Y) ---------------- */

  // Group elements by rowId
  const rowsMap = new Map<string, any[]>();
  const orphanElements: any[] = [];

  elements.forEach(el => {
    if (el.rowId) {
      if (!rowsMap.has(el.rowId)) rowsMap.set(el.rowId, []);
      rowsMap.get(el.rowId)!.push(el);
    } else {
      // Elements without rowId are treated as single-element rows
      orphanElements.push(el);
    }
  });

  // Convert to array and add orphans as individual rows
  const allRows: { rowId: string; elements: any[]; minY: number }[] = [];

  rowsMap.forEach((elements, rowId) => {
    const minY = Math.min(...elements.map(e => e.y));
    // Sort elements within each row by x position (left to right)
    elements.sort((a, b) => a.x - b.x);
    allRows.push({ rowId, elements, minY });
  });

  orphanElements.forEach(el => {
    allRows.push({
      rowId: `orphan-${el.id}`,
      elements: [el],
      minY: el.y,
    });
  });

  // Sort all rows by minY (top to bottom)
  allRows.sort((a, b) => a.minY - b.minY);

  /* ---------------- RENDER ELEMENT FUNCTION ---------------- */

  const renderElement = (el: any): string => {
    const widthStyle =
      el.type === 'text' || el.type === 'key'
        ? `max-width: ${mmToPx(el.maxWidth || 200)}px;`
        : `width: ${mmToPx(el.width)}px;`;

    const heightStyle =
      el.type === 'text' || el.type === 'table' || el.type === 'key'
        ? ''
        : `height: ${mmToPx(el.height)}px;`;

    const baseStyle = `
      ${widthStyle}
      ${heightStyle}
      font-size: ${el.style?.fontSize || 12}pt;
      line-height: 1.2;
      font-weight: ${el.style?.fontWeight || 'normal'};
      font-style: ${el.style?.fontStyle || 'normal'};
      text-align: ${el.style?.textAlign || 'left'};
      color: ${el.style?.color || '#000000'};
      opacity: ${el.style?.opacity ?? 1};
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
    `;

    switch (el.type) {
      case 'text':
        return `<div style="${baseStyle}">${replacePlaceholders(el.content)}</div>`;

      case 'key': {
        const keyValue = el.properties?.keyValue;
        const label = keyValue?.label || '';
        const value = replacePlaceholders(el.content);
        const justify = keyValue?.justifyContent || 'space-between';
        const width = keyValue?.width ? `${keyValue.width}%` : '100%';

        return `
          <div style="${baseStyle} display: flex; justify-content: ${justify}; width: ${width};">
            <span style="font-weight: ${el.style?.fontWeight || 'normal'};">${label}</span>
            <span>${value}</span>
          </div>
        `;
      }

      case 'line':
        return `<hr style="width: ${mmToPx(el.width)}px; border-top: 1px solid ${el.style?.color || '#000'}; margin: 0; border-bottom: none;" />`;

      case 'dashed_line':
        return `<hr style="width: ${mmToPx(el.width)}px; border-top: 1px dashed ${el.style?.color || '#000'}; margin: 0; border-bottom: none;" />`;

      case 'barcode':
        return `<div style="${baseStyle} display: flex; align-items: center; justify-content: center; border: 1px dashed #ccc; height: ${mmToPx(el.height)}px;">[BARCODE: ${replacePlaceholders(el.content)}]</div>`;

      case 'qrcode':
        return `<div style="${baseStyle} display: flex; align-items: center; justify-content: center; border: 1px dashed #ccc; height: ${mmToPx(el.height)}px;">[QR CODE: ${replacePlaceholders(el.content)}]</div>`;

      case 'table': {
        if (el.properties?.source === 'reservation_items' && reservationData?.items) {
          const currency = reservationData.currency_code ?? '';

          const dashedLine = `<div style="border-top: 1px dashed #000; margin: 6px 0;"></div>`;

          const header = `
            <div style="display: flex; font-size: 10pt; margin: 4px 0; align-items: center;">
              <span style="width: 30px">QTY</span>
              <span style="flex: 1; padding: 0 6px; min-width: 0">ITEM DESCRIPTION</span>
              <span style="width: 90px; text-align: right; flex-shrink: 0">AMOUNT</span>
            </div>`;

          const tableRows = reservationData.items
            .map((item: any) => {
              const qty = item.quantity ?? 0;
              const description = [item.product_name, item.ticket_type_name, item.ticket_class_name]
                .filter(Boolean)
                .join(' - ');
              const amount =
                currency && item.unit_price != null
                  ? `${currency} ${Number(item.unit_price).toFixed(2)}`
                  : (item.unit_price ?? '');

              return `
                <div style="display: flex; font-size: 9pt; line-height: 1.4; margin: 2px 0; min-height: 20px; align-items: flex-start;">
                  <span style="width: 30px; flex-shrink: 0">${qty}</span>
                  <span style="flex: 1; padding: 0 6px; min-width: 0; word-wrap: break-word; white-space: normal">${description}</span>
                  <span style="width: 90px; text-align: right; flex-shrink: 0">${amount}</span>
                </div>`;
            })
            .join('');

          return `<div style="width: 100%;">${dashedLine}${header}${dashedLine}${tableRows}${dashedLine}</div>`;
        }
        return '';
      }

      case 'image':
        return `<div style="${baseStyle} height: ${mmToPx(el.height)}px; display: flex; align-items: center; justify-content: center; border: 1px dashed #ccc;">[IMAGE]</div>`;

      default:
        return '';
    }
  };

  /* ---------------- RENDER ROWS ---------------- */

  const bodyContent = allRows
    .map(row => {
      const elementsHtml = row.elements.map(el => renderElement(el)).join('');

      // Determine row alignment
      const firstElement = row.elements[0];
      let rowJustify = 'flex-start';

      if (row.elements.length === 1) {
        // Single element - use its align property
        const align = firstElement?.align || 'left';
        if (align === 'center') rowJustify = 'center';
        else if (align === 'right') rowJustify = 'flex-end';
      } else {
        // Multiple elements - use space-between or based on x positions
        rowJustify = 'space-between';
      }

      return `
        <div class="print-row" style="display: flex; justify-content: ${rowJustify}; align-items: flex-start; margin-bottom: 4px; width: 100%;">
          ${elementsHtml}
        </div>
      `;
    })
    .join('\n');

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
    @page { size: ${paperWidth}mm auto; margin: 0 }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: ${fontFamily}, monospace;
      background: #f5f5f5;
    }
    .print-container {
      width: ${containerWidthPx}px;
      margin: ${mmToPx(pageMarginMm)}px auto;
      padding: 20px 16px 24px 16px;
      background: #ffffff;
    }
    .print-row {
      page-break-inside: avoid;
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
