import { prisma } from '@/config/prisma';
import bwipjs from 'bwip-js';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

/* =========================================================
   BACKEND PRINT HTML GENERATOR
   ========================================================= */

export async function generatePrintHTML(options: { transaction_id: number; format_type: string }) {
  const { transaction_id, format_type } = options;

  if (!transaction_id || !format_type) {
    throw new Error('Transaction ID and format type are required');
  }

  const reservationData = await getReservationPrintData(transaction_id);

  if (!reservationData.items?.length) {
    throw new Error('No reservation items were found');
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
  if (format_type === 'receipt') {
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
        'Receipt layout was not found for this business unit',
      );
    }

    // Get or generate template
    let htmlTemplate = layout.html_content;
    if (!htmlTemplate) {
      const elements =
        typeof layout.elements === 'string' ? JSON.parse(layout.elements) : (layout.elements ?? []);

      htmlTemplate = await generateHTMLTemplate({
        layout,
        elements,
      });

      // Save template to database for future use
      await prisma.print_format_builder.update({
        where: { id: layout.id },
        data: { html_content: htmlTemplate },
      });
    }

    const scopedReservationData = {
      ...reservationData,
    };

    // Fill template with actual data
    const html = await fillHTMLTemplate({
      template: htmlTemplate,
      reservationData: scopedReservationData,
    });

    results.push({
      business_unit_id: reservationData.pos_business_unit_id,
      layout_id: layout.id,
      html,
    });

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
          throw new Error('Ticket layout was not found for this business unit');
        }

        // Get or generate template
        let htmlTemplate = layout.html_content;
        if (!htmlTemplate) {
          const elements =
            typeof layout.elements === 'string'
              ? JSON.parse(layout.elements)
              : (layout.elements ?? []);

          htmlTemplate = await generateHTMLTemplate({
            layout,
            elements,
          });

          // Save template to database for future use
          await prisma.print_format_builder.update({
            where: { id: layout.id },
            data: { html_content: htmlTemplate },
          });
        }

        const scopedReservationData = {
          ...reservationData,
          items,
          product_name: productName,
        };

        // Fill template with actual data
        const html = await fillHTMLTemplate({
          template: htmlTemplate,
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

  throw new Error('This format type is not supported');
}

/* =========================================================
   GENERATE PRINT ELEMENTS (JSON) WITH DATA FILLED
   ========================================================= */

export async function generatePrintElementsJSON(options: {
  transaction_id: number;
  format_type: string;
}) {
  const { transaction_id, format_type } = options;

  if (!transaction_id || !format_type) {
    throw new Error('Transaction ID and format type are required');
  }

  const reservationData = await getReservationPrintData(transaction_id);

  if (!reservationData.items?.length) {
    throw new Error('No reservation items were found');
  }

  const groupedItems = groupItemsByBusinessUnitAndProduct(reservationData.items);

  const results: {
    business_unit_id: number | null;
    layout_id: number;
    elements: any[];
  }[] = [];

  /* ---------- helper: replace {{placeholders}} in a string ---------- */
  const buildReplacer = (data: any) => {
    const formatISODate = (value?: string | Date | null): string => {
      if (!value) return '';
      const d = new Date(value);
      return d.toISOString().split('T')[0] || '';
    };

    const formatTime = (value?: string | Date | null): string => {
      if (!value) return '';
      const d = new Date(value);
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const formatDateTime = (value: string | number | Date | null | undefined): string => {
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
      return `${day}/${month}/${year} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
    };

    return (text: string | undefined): string => {
      if (!text) return '';
      return text.replace(/\{\{(\w+)\}\}/g, (_match: string, key: string): string => {
        const items = data?.items;

        if (Array.isArray(items)) {
          if (key === 'schedule_date') {
            const item = items.find((i: any) => i?.schedule_date);
            return formatISODate(item?.schedule_date) || `{{${key}}}`;
          }
          if (key === 'schedule_start_time') {
            const item = items.find((i: any) => i?.schedule_start_time);
            return formatTime(item?.schedule_start_time) || `{{${key}}}`;
          }
          if (key === 'schedule_end_time') {
            const item = items.find((i: any) => i?.schedule_end_time);
            return formatTime(item?.schedule_end_time) || `{{${key}}}`;
          }
        }

        const topValue = data?.[key];
        if (topValue != null) {
          if (key === 'transaction_datetime') return formatDateTime(topValue);
          return String(topValue);
        }

        if (!Array.isArray(items) || items.length === 0) return `{{${key}}}`;

        if (
          key === 'business_unit_name' ||
          key === 'location_name' ||
          key === 'sub_location_name'
        ) {
          const first = items.find((i: any) => i?.[key])?.[key];
          return first ? String(first) : `{{${key}}}`;
        }

        if (key === 'product_name') {
          const first = items.find((i: any) => i?.product_name)?.product_name;
          return first ? String(first) : `{{${key}}}`;
        }

        if (key === 'item_name_with_quantity') {
          const map = new Map<string, { qty: number; seatLabels: Set<string> }>();
          for (const item of items) {
            const type = item?.ticket_type_name;
            const cls = item?.ticket_class_name;
            const qty = Number(item?.quantity) || 0;
            if (!type || !cls || !qty) continue;
            const pair = `${type} - ${cls}`;
            const existing = map.get(pair) ?? { qty: 0, seatLabels: new Set<string>() };
            existing.qty += qty;

            const row = item?.seat_row_name == null ? '' : String(item.seat_row_name).trim();
            const seat = item?.seat_number == null ? '' : String(item.seat_number).trim();
            const gate = item?.gate_name == null ? '' : String(item.gate_name).trim();
            const seatLabel = [row, seat, gate].filter((v: string) => v.length > 0).join('-');

            if (seatLabel) {
              existing.seatLabels.add(seatLabel);
            }

            map.set(pair, existing);
          }
          const result = Array.from(map.entries())
            .map(([pair, data]) => {
              const seats = Array.from(data.seatLabels).join(', ');
              return seats ? `${pair} (${data.qty}) [${seats}]` : `${pair} (${data.qty})`;
            })
            .join(', ');
          return result || `{{${key}}}`;
        }

        if (key === 'quantity') {
          const total = items.reduce((sum: number, i: any) => sum + (Number(i?.quantity) || 0), 0);
          return String(total);
        }

        const values = items
          .map((i: any) => i?.[key])
          .filter((v: any) => v != null)
          .map((v: any) => (v instanceof Date ? formatISODate(v) : String(v)));

        return values.length > 0 ? values.join(', ') : `{{${key}}}`;
      });
    };
  };

  /* ---------- helper: fill placeholders in elements JSON ---------- */
  const fillElements = (
    elements: any[],
    replacer: (text: string | undefined) => string,
    data: any,
  ): any[] => {
    return elements.map((el: any) => {
      const filled = JSON.parse(JSON.stringify(el)); // deep clone

      // text / dashed_line content
      if (filled.content) {
        filled.content = replacer(filled.content);
      }

      // keyValue label + placeholder
      if (filled.properties?.keyValue) {
        if (filled.properties.keyValue.label) {
          filled.properties.keyValue.label = replacer(filled.properties.keyValue.label);
        }
        if (filled.properties.keyValue.placeholder) {
          filled.properties.keyValue.placeholder = replacer(filled.properties.keyValue.placeholder);
        }
      }

      // barcode dataToEncode
      if (filled.properties?.dataToEncode) {
        filled.properties.dataToEncode = replacer(filled.properties.dataToEncode);
      }

      // table → inject filled items data
      if (filled.type === 'table' && filled.properties?.source === 'reservation_items') {
        const items = data?.items;
        if (Array.isArray(items)) {
          filled.properties.filledItems = items.map((item: any) => ({
            quantity: item.quantity ?? 0,
            description: [item.product_name, item.ticket_type_name, item.ticket_class_name]
              .filter(Boolean)
              .join(' - '),
            unit_price: item.unit_price ?? 0,
            currency: data?.currency_code ?? '',
          }));
        }
      }

      return filled;
    });
  };

  /* ======================================================
       RECEIPT → SINGLE ELEMENT SET PER BUSINESS UNIT
       ====================================================== */
  if (format_type === 'receipt') {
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
        'Receipt layout was not found for this business unit',
      );
    }

    const elements =
      typeof layout.elements === 'string' ? JSON.parse(layout.elements) : (layout.elements ?? []);

    const scopedData = { ...reservationData };
    const replacer = buildReplacer(scopedData);
    const filledEls = fillElements(elements, replacer, scopedData);

    results.push({
      business_unit_id: reservationData.pos_business_unit_id,
      layout_id: layout.id,
      elements: filledEls,
    });

    return results;
  }

  /* ======================================================
       TICKET → ONE ELEMENT SET PER PRODUCT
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
          throw new Error('Ticket layout was not found for this business unit');
        }

        const elements =
          typeof layout.elements === 'string'
            ? JSON.parse(layout.elements)
            : (layout.elements ?? []);

        const scopedData = { ...reservationData, items, product_name: productName };
        const replacer = buildReplacer(scopedData);
        const filledEls = fillElements(elements, replacer, scopedData);

        results.push({
          business_unit_id: businessUnitId,
          layout_id: layout.id,
          elements: filledEls,
        });
      }
    }

    return results;
  }

  throw new Error('This format type is not supported');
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
              seat_row_name: true,
              seat_number: true,
              gate_name: true,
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
    throw new Error('Transaction was not found');
  }

  const businessUnitId = transaction?.terminal?.business_unit_id || null;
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
    seat_row_name: item.seat_row_name ?? null,
    seat_number: item.seat_number ?? null,
    gate_name: item.gate_name ?? null,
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
   GENERATE HTML TEMPLATE (WITHOUT DATA)
   ========================================================= */
export async function generateHTMLTemplate({
  layout,
  elements,
}: {
  layout: any;
  elements: any[];
}): Promise<string> {
  const layoutName = layout.name ?? 'Print Layout';
  const fontFamily = layout.font_family ?? 'Courier Prime';
  const paperWidth = layout.paper_width ?? 80; // mm

  /* ---------------- GROUP ELEMENTS BY ROW ---------------- */

  const rowsMap = new Map<string, any[]>();
  const orphanElements: any[] = [];
  const PAPER_MARGIN = 2; // mm

  elements.forEach(el => {
    if (el.rowId) {
      if (!rowsMap.has(el.rowId)) rowsMap.set(el.rowId, []);
      rowsMap.get(el.rowId)!.push(el);
    } else {
      orphanElements.push(el);
    }
  });

  const allRows: { rowId: string; elements: any[]; minY: number }[] = [];

  rowsMap.forEach((elements, rowId) => {
    const minY = Math.min(...elements.map(e => e.y));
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

  allRows.sort((a, b) => a.minY - b.minY);

  /* ---------------- RENDER ELEMENT AS TEMPLATE ---------------- */

  const renderElementAsTemplate = (el: any): string => {
    const baseStyle = `
      font-size: ${el.style?.fontSize || 12}pt;
      line-height: 1.2;
      font-weight: ${el.style?.fontWeight || 'normal'};
      font-style: ${el.style?.fontStyle || 'normal'};
      text-align: ${el.style?.textAlign || 'left'};
      color: ${el.style?.color || '#000000'};
      opacity: ${el.style?.opacity ?? 1};
      word-wrap: break-word;
      overflow-wrap: break-word;
    `;

    switch (el.type) {
      case 'text': {
        const maxWidthMm = el.maxWidth || el.width || 200;
        return `<div style="${baseStyle} max-width: ${maxWidthMm}mm; width: 100%; min-width: 0; white-space: normal;">${el.content || ''}</div>`;
      }

      case 'key': {
        const keyValue = el.properties?.keyValue || {};
        const label = keyValue.label || '';
        const placeholder = keyValue.placeholder || '';
        const justify = keyValue.justifyContent || 'space-between';
        const gapMm = keyValue.gap;
        const paddingXMm = keyValue.paddingX;
        return `
            <div style="${baseStyle} display: flex; justify-content: ${justify}; gap: ${gapMm}mm; padding-left: ${paddingXMm}mm; padding-right: ${paddingXMm}mm; width: ${paperWidth}mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                <span style="font-weight: ${el.style?.fontWeight || 'normal'}; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">${label}</span>
                <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">${placeholder}</span>
            </div>
            `;
      }

      case 'line':
      case 'dashed_line': {
        const alignStyle =
          {
            left: 'margin: 0;',
            center: 'margin: 0 auto;',
            right: 'margin-left: auto; margin-right: 0;',
          }[el.align as 'left' | 'center' | 'right'] || 'margin: 0;';

        const borderStyle = el.type === 'dashed_line' ? 'dashed' : 'solid';

        return `
          <hr style="
            width: ${el.width || 100}mm;
            max-width: 100%;
            ${alignStyle}
            border: none;
            border-top: 1px ${borderStyle} ${el.style?.color || '#000'};
            padding: 0;
            height: 0;
          " />
        `;
      }

      case 'barcode': {
        const barcodeWidthMm = el.width || 50;
        const barcodeHeightMm = el.height || 20;

        // keep placeholder semantic, NOT replaced yet
        const barcodeKey = el.properties?.dataToEncode || 'reservation_id';

        return `
            <div
            style="
                width: ${barcodeWidthMm}mm;
                height: ${barcodeHeightMm}mm;
                margin: 0 auto;
                border: 1px dashed #000;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 10pt;
                font-weight: bold;
                color: #000;
                box-sizing: border-box;
            "
            data-barcode-placeholder="${barcodeKey}"
            >
            BARCODE
            </div>
        `;
      }

      case 'qrcode': {
        const qrWidthMm = el.width || 40;
        const qrHeightMm = el.height || 40;

        const qrKey = el.properties?.dataToEncode || 'reservation_id';

        return `
          <div
            style="
              width: ${qrWidthMm}mm;
              height: ${qrHeightMm}mm;
              margin: 0 auto;
              border: 1px dashed #000;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 10pt;
              font-weight: bold;
              color: #000;
              box-sizing: border-box;
            "
            data-qrcode-placeholder="${qrKey}"
          >
            QR CODE
          </div>
        `;
      }
      
      case 'table': {
        if (el.properties?.source === 'reservation_items') {
          const dashedLine = `<div style="border-top: 1px dashed #000;"></div>`;

          const header = `
            <div style="display: flex; font-size: 10pt; margin: 4px 0; align-items: center;">
              <span style="width: 30px; flex-shrink: 0;">QTY</span>
              <span style="flex: 1; padding: 0 6px; min-width: 0; white-space: nowrap;">ITEM DESCRIPTION</span>
              <span style="width: 90px; text-align: right; flex-shrink: 0;">AMOUNT</span>
            </div>`;

          return `<div style="width: ${el.width}mm; max-width: 100%;" data-table-placeholder="reservation_items">${dashedLine}${header}${dashedLine}__TABLE_ROWS_PLACEHOLDER__${dashedLine}</div>`;
        }
        return '';
      }

      case 'image':
        return `<div style="${baseStyle} width: ${el.width}mm; height: ${el.height}mm; max-width: 100%; display: flex; align-items: center; justify-content: center; border: 1px dashed #ccc;">[IMAGE]</div>`;

      default:
        return '';
    }
  };

  /* ---------------- RENDER ROWS ---------------- */

  const bodyContent = allRows
    .map((row, rowIndex) => {
      const nextRow = allRows[rowIndex + 1];
      const gapPx = nextRow ? nextRow.minY - row.minY : 0;
      const marginBottomPx = gapPx > 0 ? gapPx : 0;
      const hasTable = row.elements.some(e => e.type === 'table');
      const finalMarginBottom = hasTable ? Math.max(0, gapPx - 40) : marginBottomPx;

      const firstEl = row.elements[0];
      const effectiveAlign =
        firstEl?.align && firstEl.align !== 'custom' ? firstEl.align : firstEl?.style?.textAlign;

      const rowAlign =
        effectiveAlign === 'center'
          ? 'center'
          : effectiveAlign === 'right'
            ? 'flex-end'
            : 'flex-start';

      // Compute margin-left from the first element's x position
      const firstElX = firstEl?.x ?? 0;
      const marginLeftMm = firstElX > 0 ? (firstElX / paperWidth) * paperWidth : 0;

      const elementsHtml = row.elements
        .map((el, elIndex) => {
          const isLast = row.elements.length > 1 && elIndex === row.elements.length - 1;
          return `
          <div style="
            display: inline-block;
            vertical-align: top;
            ${isLast ? 'flex: 1; min-width: 0;' : ''}
            max-width: 100%;
          ">
            ${renderElementAsTemplate(el)}
          </div>
        `;
        })
        .join('');

      return `
      <div class="print-row"
        style="
          margin-bottom: ${finalMarginBottom}px;
          ${firstEl.align === 'custom' ? `margin-left: ${marginLeftMm}mm;` : ''}
          display: flex;
          flex-direction: row;
          justify-content: ${rowAlign};
          gap: 5px;
          width: auto;
          max-width: 100%;
          box-sizing: border-box;
        ">
        ${elementsHtml}
      </div>
    `;
    })
    .join('\n');

  /* ---------------- FINAL HTML TEMPLATE ---------------- */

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
    @page { size: ${paperWidth}mm auto; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      margin: 0;
      padding: 0;
      font-family: ${fontFamily}, monospace;
      background: #f5f5f5;
      overflow-x: hidden;
    }
    .print-container {
      width: ${paperWidth}mm;
      max-width: ${paperWidth}mm;
      margin: 0 auto;
      padding: 5mm ${PAPER_MARGIN}mm;
      background: #ffffff;
      box-sizing: border-box;
      overflow-x: hidden;
    }
    .print-row {
      page-break-inside: avoid;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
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

/* =========================================================
   FILL HTML TEMPLATE WITH ACTUAL DATA
   ========================================================= */
export async function fillHTMLTemplate({
  template,
  reservationData,
}: {
  template: string;
  reservationData: any;
}): Promise<string> {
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
        const map = new Map<string, { qty: number; seatLabels: Set<string> }>();

        for (const item of items) {
          const type = item?.ticket_type_name;
          const cls = item?.ticket_class_name;
          const qty = Number(item?.quantity) || 0;
          if (!type || !cls || !qty) continue;

          const pair = `${type} - ${cls}`;
          const existing = map.get(pair) ?? { qty: 0, seatLabels: new Set<string>() };
          existing.qty += qty;

          const row = item?.seat_row_name == null ? '' : String(item.seat_row_name).trim();
          const seat = item?.seat_number == null ? '' : String(item.seat_number).trim();
          const gate = item?.gate_name == null ? '' : String(item.gate_name).trim();
          const seatLabel = [row, seat, gate].filter(v => v.length > 0).join('-');

          if (seatLabel) {
            existing.seatLabels.add(seatLabel);
          }

          map.set(pair, existing);
        }

        const result = Array.from(map.entries())
          .map(([pair, data]) => {
            const seats = Array.from(data.seatLabels).join(', ');
            return seats ? `${pair} (${data.qty}) [${seats}]` : `${pair} (${data.qty})`;
          })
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

  /* ---------------- REPLACE TABLE ROWS FIRST (before text placeholders) ---------------- */
  let filledHTML = template;

  if (reservationData?.items && Array.isArray(reservationData.items)) {
    const currency = reservationData.currency_code ?? '';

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
                  <span style="width: 30px; flex-shrink: 0;">${qty}</span>
                  <span style="flex: 1; padding: 0 6px; min-width: 0; word-wrap: break-word; white-space: normal;">${description}</span>
                  <span style="width: 90px; text-align: right; flex-shrink: 0;">${amount}</span>
                </div>`;
      })
      .join('');

    // Simple string replacement for table rows placeholder
    filledHTML = filledHTML.replace(/__TABLE_ROWS_PLACEHOLDER__/g, tableRows);
  }

  /* ---------------- REPLACE BARCODE ---------------- */
  const barcodeRegex = /<div[^>]*data-barcode-placeholder="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g;
  const barcodeMatches = [...filledHTML.matchAll(barcodeRegex)];

  for (const match of barcodeMatches) {
    const fullMatch = match[0];
    const key = match[1] || ''; // {{reservation_id}}

    const value = replacePlaceholders(key);
    if (!value) continue;

    const png = await bwipjs.toBuffer({
      bcid: 'code128',
      text: value,
      scale: 1,
      height: 6,
      includetext: false,
    });

    const barcodeHTML = `
        <div style="
        width: 50mm;
        height: 20mm;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        " data-barcode-value="${value}">
        <img
            src="data:image/png;base64,${png.toString('base64')}"
            style="width: 100%; display: block;"
        />
        <div style="margin-top: 4px; font-size: 10pt; font-weight: bold;">
            ${value}
        </div>
        </div>
    `;

    filledHTML = filledHTML.replace(fullMatch, barcodeHTML);
  }

  /* ---------------- REPLACE QR CODE ---------------- */
  const qrRegex = /<div[^>]*data-qrcode-placeholder="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g;
  const qrMatches = [...filledHTML.matchAll(qrRegex)];

  for (const match of qrMatches) {
    const fullMatch = match[0];
    const key = match[1] || '';

    const value = replacePlaceholders(key);
    if (!value) continue;

    const qrBase64 = await QRCode.toDataURL(value, {
      width: 200,
      margin: 1,
    });

    const qrHTML = `
      <div style="
        width: 40mm;
        height: 40mm;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      " data-qrcode-value="${value}">
        <img
          src="${qrBase64}"
          style="width: 100%; display: block;"
        />
        <div style="margin-top: 4px; font-size: 10pt; font-weight: bold;">
          ${value}
        </div>
      </div>
    `;

    filledHTML = filledHTML.replace(fullMatch, qrHTML);
  }

  /* ---------------- REPLACE TEXT PLACEHOLDERS ---------------- */
  filledHTML = filledHTML.replace(/\{\{(\w+)\}\}/g, (match, _key) => {
    return replacePlaceholders(match);
  });

  return filledHTML;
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

/* =========================================================
   PDF GENERATION (SERVER-SIDE)
   ========================================================= */

/** 1 mm = 2.83465 PDF points */
const MM_TO_PT = 2.83465;

/**
 * Converts an array of element results into a single PDF buffer using PDFKit.
 * Each element result becomes a separate page.
 */
export async function convertElementsToPdf(
  elemResults: { business_unit_id: number | null; layout_id: number; elements: any[] }[],
): Promise<Buffer> {
  // Fetch all unique layouts to get paper_width & font_family
  const layoutIds = [...new Set(elemResults.map(r => r.layout_id))];
  const layouts = await prisma.print_format_builder.findMany({
    where: { id: { in: layoutIds } },
    select: { id: true, paper_width: true, font_family: true },
  });
  const layoutMap = new Map(layouts.map(l => [l.id, l]));

  // Build PDF — we use one continuous document with autoPageBreak
  const firstLayout = layoutMap.get(elemResults[0]!.layout_id);
  const defaultWidthMm = firstLayout?.paper_width ?? 80;
  const pageWidthPt = defaultWidthMm * MM_TO_PT;

  const doc = new PDFDocument({
    size: [pageWidthPt, 14400], // very tall; we trim at the end
    margins: { top: 14, right: 0, bottom: 14, left: 0 },
    autoFirstPage: false,
  });

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  for (let pageIdx = 0; pageIdx < elemResults.length; pageIdx++) {
    const result = elemResults[pageIdx]!;
    const layout = layoutMap.get(result.layout_id);
    const widthMm = layout?.paper_width ?? 80;
    const wPt = widthMm * MM_TO_PT;

    doc.addPage({
      size: [wPt, 14400],
      margins: { top: 14, right: 0, bottom: 14, left: 0 },
    });

    // Register built-in font (Courier for monospace receipts)
    doc.font('Courier');

    await renderElements(doc, result.elements, wPt);
  }

  doc.end();
  return finished;
}

/* ================================================================
   RENDER ALL ELEMENTS IN ONE PAGE
   ================================================================ */
async function renderElements(doc: PDFKit.PDFDocument, elements: any[], pageWidthPt: number) {
  // Group by rowId (same grouping logic as generateHTMLTemplate)
  const rowsMap = new Map<string, any[]>();
  const orphanElements: any[] = [];

  elements.forEach(el => {
    if (el.rowId) {
      if (!rowsMap.has(el.rowId)) rowsMap.set(el.rowId, []);
      rowsMap.get(el.rowId)!.push(el);
    } else {
      orphanElements.push(el);
    }
  });

  const allRows: { rowId: string; elements: any[]; minY: number }[] = [];

  rowsMap.forEach((els, rowId) => {
    const minY = Math.min(...els.map((e: any) => e.y));
    els.sort((a: any, b: any) => a.x - b.x);
    allRows.push({ rowId, elements: els, minY });
  });

  orphanElements.forEach(el => {
    allRows.push({ rowId: `orphan-${el.id}`, elements: [el], minY: el.y });
  });

  allRows.sort((a, b) => a.minY - b.minY);

  const margin = 8; // small left/right padding in pt

  // Render each row
  for (const row of allRows) {
    if (row.elements.length === 1) {
      // Single element row — render normally (full width)
      await renderElement(doc, row.elements[0], pageWidthPt, margin, pageWidthPt - margin * 2);
    } else {
      // Multi-element row — render side by side at the same Y
      const rowStartY = doc.y;
      let maxBottomY = rowStartY;

      for (const el of row.elements) {
        // Position each element at the row's Y, using its x coordinate for horizontal offset
        doc.y = rowStartY;
        const elXPt = margin + (el.x || 0) * MM_TO_PT;
        // Calculate available width: from this element's x to the next element's x (or page edge)
        const elIdx = row.elements.indexOf(el);
        const nextEl = row.elements[elIdx + 1];
        const nextXPt = nextEl ? margin + (nextEl.x || 0) * MM_TO_PT : pageWidthPt - margin;
        const availableWidth = nextXPt - elXPt;

        await renderElement(doc, el, pageWidthPt, elXPt, availableWidth);
        maxBottomY = Math.max(maxBottomY, doc.y);
      }

      // Move Y to the bottom of the tallest element in this row
      doc.y = maxBottomY;
    }
  }
}

/* ================================================================
   RENDER A SINGLE ELEMENT
   ================================================================ */
async function renderElement(
  doc: PDFKit.PDFDocument,
  el: any,
  pageWidthPt: number,
  xOffset: number,
  availableWidth: number,
) {
  const fontSize = el.style?.fontSize || 12;
  const fontWeight = el.style?.fontWeight || 'normal';
  const textAlign: string = el.align || 'left';
  const color = el.style?.color || '#000000';

  // Set font: Courier-Bold for bold, Courier otherwise
  doc.font(fontWeight === 'bold' ? 'Courier-Bold' : 'Courier');
  doc.fontSize(fontSize);
  doc.fillColor(color);

  const margin = xOffset;
  const usableWidth = availableWidth;

  switch (el.type) {
    case 'text': {
      const content = el.content || '';
      if (!content) break;
      const align = mapAlign(textAlign);
      doc.text(content, margin, undefined, {
        width: usableWidth,
        align,
      });
      doc.moveDown(0.3);
      break;
    }

    case 'key': {
      const kv = el.properties?.keyValue || {};
      const label = kv.label || '';
      const value = kv.placeholder || '';
      if (!label && !value) break;

      const justify = kv.justifyContent || 'space-between';
      const gap = Number(kv.gap ?? 0) * MM_TO_PT;
      const paddingX = Number(kv.paddingX ?? 0) * MM_TO_PT;
      const kvMargin = 8;
      const kvWidth = pageWidthPt - kvMargin * 2;
      const y = doc.y;

      doc.font(fontWeight === 'bold' ? 'Courier-Bold' : 'Courier');

      const labelWidth = doc.widthOfString(label);
      const valueWidth = doc.widthOfString(value);
      const totalWidth = labelWidth + gap + valueWidth;

      let labelX = kvMargin + paddingX;
      let valueX = labelX + labelWidth + gap;

      if (justify === 'center') {
        const startX = kvMargin + Math.max(0, (kvWidth - totalWidth) / 2);
        labelX = startX;
        valueX = startX + labelWidth + gap;
      } else if (justify === 'flex-end' || justify === 'right') {
        valueX = kvMargin + kvWidth - paddingX - valueWidth;
        labelX = valueX - gap - labelWidth;
      } else if (justify === 'flex-start' || justify === 'left') {
        labelX = kvMargin + paddingX;
        valueX = labelX + labelWidth + gap;
      } else {
        // Preserve the previous full-width layout for space-between behavior.
        labelX = kvMargin + paddingX;
        valueX = kvMargin + kvWidth - paddingX - valueWidth;
      }

      doc.text(label, labelX, y, { lineBreak: false });
      doc.text(value, valueX, y, { lineBreak: false });

      doc.y = Math.max(doc.y, y + doc.currentLineHeight(true));
      break;
    }

    case 'line': {
      const lineWidth = el.width ? el.width * MM_TO_PT : usableWidth;
      const startX = getLineStartX(el.align, margin, usableWidth, lineWidth);
      const y = doc.y + 4;
      doc
        .moveTo(startX, y)
        .lineTo(startX + lineWidth, y)
        .lineWidth(1)
        .stroke(color);
      doc.y = y + 6;
      break;
    }

    case 'dashed_line': {
      const lineW = el.width ? el.width * MM_TO_PT : usableWidth;
      const startX = getLineStartX(el.align, margin, usableWidth, lineW);
      const y = doc.y + 4;
      doc.save();
      doc.dash(4, { space: 3 });
      doc
        .moveTo(startX, y)
        .lineTo(startX + lineW, y)
        .lineWidth(1)
        .stroke(color);
      doc.restore();
      doc.y = y + 6;
      break;
    }

    case 'barcode': {
      const dataToEncode = el.properties?.dataToEncode || '';
      if (!dataToEncode) break;

      try {
        const png = await bwipjs.toBuffer({
          bcid: 'code128',
          text: String(dataToEncode),
          scale: 2,
          height: 8,
          includetext: false,
        });

        const barcodeWidthPt = (el.width || 50) * MM_TO_PT;
        const barcodeHeightPt = (el.height || 15) * MM_TO_PT;
        const x = (pageWidthPt - barcodeWidthPt) / 2; // center

        doc.image(png, x, doc.y, {
          width: barcodeWidthPt,
          height: barcodeHeightPt,
        });
        doc.y += barcodeHeightPt + 4;

        // Print barcode value below
        doc.fontSize(9);
        doc.font('Courier-Bold');
        doc.text(String(dataToEncode), margin, undefined, {
          width: usableWidth,
          align: 'center',
        });
        doc.fontSize(fontSize); // restore
        doc.font(fontWeight === 'bold' ? 'Courier-Bold' : 'Courier');
        doc.moveDown(0.3);
      } catch {
        // If barcode generation fails, just print the value as text
        doc.text(`[BARCODE: ${dataToEncode}]`, margin, undefined, {
          width: usableWidth,
          align: 'center',
        });
        doc.moveDown(0.3);
      }
      break;
    }

    case 'qrcode': {
      const dataToEncode = el.properties?.dataToEncode || el.content || '';
      if (!dataToEncode) break;

      try {
        const png = await bwipjs.toBuffer({
          bcid: 'qrcode',
          text: String(dataToEncode),
          scale: 3,
          height: 30,
          width: 30,
        });

        const qrSizePt = (el.width || 30) * MM_TO_PT;
        const x = (pageWidthPt - qrSizePt) / 2;

        doc.image(png, x, doc.y, { width: qrSizePt, height: qrSizePt });
        doc.y += qrSizePt + 6;
      } catch {
        doc.text(`[QR: ${dataToEncode}]`, margin, undefined, {
          width: usableWidth,
          align: 'center',
        });
        doc.moveDown(0.3);
      }
      break;
    }

    case 'table': {
      if (el.properties?.source === 'reservation_items') {
        const items: any[] = el.properties?.filledItems || [];
        await renderTable(doc, items, margin, usableWidth, fontSize, color);
      }
      break;
    }

    case 'image': {
      // Images are not supported in element JSON (no URL provided)
      doc.text('[IMAGE]', margin, undefined, { width: usableWidth, align: 'center' });
      doc.moveDown(0.3);
      break;
    }
  }
}

/* ================================================================
   TABLE RENDERER
   ================================================================ */
async function renderTable(
  doc: PDFKit.PDFDocument,
  items: any[],
  margin: number,
  usableWidth: number,
  fontSize: number,
  color: string,
) {
  const colWidths = {
    qty: 30,
    amount: 70,
    desc: usableWidth - 30 - 70 - 12, // remaining space with 12pt gap
  };

  const drawDashedLine = () => {
    const y = doc.y + 2;
    doc.save();
    doc.dash(3, { space: 2 });
    doc
      .moveTo(margin, y)
      .lineTo(margin + usableWidth, y)
      .lineWidth(0.5)
      .stroke(color);
    doc.restore();
    doc.y = y + 4;
  };

  // Header
  doc.font('Courier-Bold').fontSize(fontSize - 2);
  drawDashedLine();

  const headerY = doc.y;
  doc.text('QTY', margin, headerY, { width: colWidths.qty, align: 'left', lineBreak: false });
  doc.text('ITEM DESCRIPTION', margin + colWidths.qty + 4, headerY, {
    width: colWidths.desc,
    align: 'left',
    lineBreak: false,
  });
  doc.text('AMOUNT', margin + colWidths.qty + colWidths.desc + 8, headerY, {
    width: colWidths.amount,
    align: 'right',
    lineBreak: false,
  });
  doc.moveDown(0.5);

  drawDashedLine();

  // Rows
  doc.font('Courier').fontSize(fontSize - 2);
  for (const item of items) {
    const rowY = doc.y;
    const qty = String(item.quantity ?? '');
    const desc = String(item.description ?? '');
    const currency = item.currency ? `${item.currency} ` : '';
    const amount = `${currency}${Number(item.unit_price ?? 0).toFixed(2)}`;

    doc.text(qty, margin, rowY, { width: colWidths.qty, align: 'left', lineBreak: false });
    doc.text(desc, margin + colWidths.qty + 4, rowY, {
      width: colWidths.desc,
      align: 'left',
    });
    // Amount on same row
    doc.text(amount, margin + colWidths.qty + colWidths.desc + 8, rowY, {
      width: colWidths.amount,
      align: 'right',
      lineBreak: false,
    });
    doc.moveDown(0.3);
  }

  drawDashedLine();
  doc.fontSize(fontSize); // restore
}

/* ================================================================
   HELPERS
   ================================================================ */
function mapAlign(align: string): 'left' | 'center' | 'right' | 'justify' {
  if (align === 'center') return 'center';
  if (align === 'right') return 'right';
  if (align === 'justify') return 'justify';
  return 'left';
}

function getLineStartX(
  align: string | undefined,
  margin: number,
  usableWidth: number,
  lineWidth: number,
): number {
  if (align === 'center') return margin + (usableWidth - lineWidth) / 2;
  if (align === 'right') return margin + usableWidth - lineWidth;
  return margin;
}
