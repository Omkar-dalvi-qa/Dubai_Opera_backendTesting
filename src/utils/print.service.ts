import { prisma } from '@/config/prisma';
import bwipjs from 'bwip-js';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { reservation_status } from '@prisma/client';

/* =========================================================
   BACKEND PRINT HTML GENERATOR
   ========================================================= */

export async function generatePrintHTML(options: { order_number: string; format_type: string }) {
  const { order_number, format_type } = options;

  if (!order_number || !format_type) {
    throw new Error('Order number and format type are required');
  }

  /* ================= FETCH DATA ================= */
  const reservationData = await getReservationPrintData(order_number);

  if (!reservationData.items?.length) {
    throw new Error('No reservation items were found');
  }

  const groupedItems = groupItemsByBusinessUnitAndProduct(reservationData.items);

  const results: {
    business_unit_id: number | null;
    layout_id: number;
    html: string;
  }[] = [];

  /* ================= HELPER ================= */

  const parseElements = (raw: any) => {
    try {
      return typeof raw === 'string' ? JSON.parse(raw) : (raw ?? []);
    } catch {
      return [];
    }
  };

  const getOrCreateTemplate = async (layout: any) => {
    let htmlTemplate = layout.html_content;

    const elements = parseElements(layout.elements);

    // 🔥 IMPORTANT: Always regenerate if no template OR payload changed
    if (!htmlTemplate || !elements?.length) {
      htmlTemplate = await generateHTMLTemplate({
        layout,
        elements,
      });

      await prisma.print_format_builder.update({
        where: { id: layout.id },
        data: {
          html_content: htmlTemplate,
        },
      });
    }

    return htmlTemplate;
  };

  /* ======================================================
       RECEIPT → SINGLE HTML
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
      throw new Error('Receipt layout was not found for this business unit');
    }

    const htmlTemplate = await getOrCreateTemplate(layout);

    const html = await fillHTMLTemplate({
      template: htmlTemplate,
      reservationData,
    });

    results.push({
      business_unit_id: reservationData.pos_business_unit_id,
      layout_id: layout.id,
      html,
    });

    return results;
  }

  /* ======================================================
       TICKET → MULTIPLE HTML (PER PRODUCT)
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
          throw new Error(`Ticket layout not found for business_unit_id=${businessUnitId}`);
        }

        const htmlTemplate = await getOrCreateTemplate(layout);

        const scopedReservationData = {
          ...reservationData,
          items,
          product_name: productName,
        };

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

  throw new Error(`Unsupported format_type: ${format_type}`);
}

/* =========================================================
   GENERATE PRINT ELEMENTS (JSON) WITH DATA FILLED
   ========================================================= */

export async function generatePrintElementsJSON(options: {
  order_number: string;
  format_type: string;
}) {
  const { order_number, format_type } = options;

  if (!order_number || !format_type) {
    throw new Error('Order number and format type are required');
  }

  const reservationData = await getReservationPrintData(order_number);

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

      if (filled.type === 'dynamic_value') {
        const key = filled.properties?.dynamicKey || filled.content;
        filled.content = replacer(key);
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
      throw new Error('Receipt layout was not found for this business unit');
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

export async function getReservationPrintData(order_number: string) {
  const reservation = await prisma.reservation.findFirst({
    where: { order_number: order_number },
    select: {
      id: true,
    },
  });

  const latestTransaction = await prisma.transaction_master.findFirst({
    where: {
      reservation_id: reservation?.id,
      is_deleted: false,
      is_active: true,
    },
    orderBy: {
      created_at: 'desc',
    },
    select: {
      id: true,
    },
  });

  const transaction_id = latestTransaction?.id;

  if (!transaction_id) {
    throw new Error('Transaction was not found for the given order number');
  }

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
                  start_datetime: true,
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
    schedule_date_time: item.schedule?.start_datetime ?? null,
    schedule_date: item.schedule?.start_datetime ?? null,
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
  const paperWidth = layout.paper_width ?? 80;

  /* ================= HTML ABSOLUTE POSITIONING ================= */

  /* ================= ELEMENT RENDERER ================= */

  const renderElement = (el: any): string => {
    const baseStyle = `
      font-size: ${el.style?.fontSize || 12}pt;
      font-weight: ${el.style?.fontWeight || 'normal'};
      text-align: ${el.style?.textAlign || 'left'};
      color: ${el.style?.color || '#000'};
      line-height: 1.2;
    `;

    switch (el.type) {
      case 'text':
      case 'dynamic_value': {
        const content =
          el.type === 'dynamic_value'
            ? el.properties?.dynamicKey || el.content || ''
            : el.content || '';

        return `<div style="display:inline-block; ${baseStyle}; word-break: break-word; white-space: pre-wrap;">${content}</div>`;
      }

      case 'line':
      case 'dashed_line':
      case 'dotted_line': {
        return `
          <div style="
            width: ${el.width}mm;
            height: 0;
            border-top: 1px dashed black;
          "></div>
        `;
      }

      default:
        return '';
    }
  };

  /* ================= BACKGROUND LAYER ================= */

  const backgroundLayer = elements
    .filter(el => el.type === 'background_image')
    .map(el => {
      const src = el.properties?.src || '';

      return `
        <div style="
          position: absolute;
          top: ${el.y}mm;
          left: ${el.x}mm;

          /* 🔥 constrain inside page */
          width: min(${el.width}mm, 100%);
          height: min(${el.height}mm, 100%);

          max-width: 100%;
          max-height: 100%;

          overflow: hidden;

          background-image: url('${src}');
          background-size: 100% 100%; /* Stretch to fill exactly the width/height specified */
          background-position: center;
          background-repeat: no-repeat;
          ${
            el.properties?.rotate
              ? `transform: rotate(${el.properties.degree || 0}deg); transform-origin: top left;`
              : ''
          }

          z-index: 0;
        "></div>
      `;
    })
    .join('\n');

  /* ================= IMAGE LAYER ================= */

  const imageLayer = elements
    .filter(el => el.type === 'image')
    .map(el => {
      const src = el.properties?.src || '';
      return `
        <img 
          src="${src}"
          style="
            position: absolute;
            top: ${el.y}mm;
            left: ${el.x}mm;
            width: ${el.width || 50}mm;
            height: ${el.height || 20}mm;
            object-fit: contain;
            ${
              el.properties?.rotate
                ? `transform: rotate(${el.properties.degree || 0}deg); transform-origin: top left;`
                : ''
            }
            z-index: 1;
          "
        />
      `;
    })
    .join('\n');

  /* ================= ROTATED LAYER ================= */

  const rotatedLayer = elements
    .filter(el => el.type !== 'image' && el.type !== 'background_image' && el.properties?.rotate)
    .map(el => {
      let x = el.x;
      let y = el.y;

      if (el.properties?.rotate) {
        const deg = el.properties.degree % 360;

        if (deg === 90) {
          y = el.y - (el.width || 0);
        }

        if (deg === 180) {
          x = el.x - (el.width || 0);
          y = el.y - (el.height || 0);
        }

        if (deg === 270) {
          x = el.x - (el.height || 0);
        }
      }
      return `
        <div style="
          position: absolute;
          top: ${y}mm;
          left: ${x}mm;
          z-index: 5;
          ${el.maxWidth ? `max-width: ${el.maxWidth}mm;` : ''}
          ${el.width ? `width: ${el.width}mm;` : ''}
          ${el.height ? `height: ${el.height}mm;` : ''}
          transform: rotate(${el.properties?.degree || 0}deg);
          transform-origin: top left;
        ">
          ${renderElement(el)}
        </div>
      `;
    })
    .join('\n');

  /* ================= NORMAL FLOW ELEMENTS (ABSOLUTE) ================= */

  const bodyContent = elements
    .filter(el => el.type !== 'image' && el.type !== 'background_image' && !el.properties?.rotate)
    .map(el => {
      return `
        <div style="
          position: absolute;
          top: ${el.y}mm;
          left: ${el.x}mm;
          z-index: 2;
          ${el.maxWidth ? `max-width: ${el.maxWidth}mm;` : ''}
          ${el.width ? `width: ${el.width}mm;` : ''}
          ${el.height ? `height: ${el.height}mm;` : ''}
        ">
          ${renderElement(el)}
        </div>
      `;
    })
    .join('\n');

  /* ================= FINAL HTML ================= */

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${layoutName}</title>

<link href="https://fonts.googleapis.com/css2?family=Courier+Prime&display=swap" rel="stylesheet">

<style>
  @page { size: ${paperWidth}mm ${layout.paper_height ? `${layout.paper_height}mm` : 'auto'}; margin: 0; }

  body {
    margin: 0;
    font-family: ${fontFamily}, monospace;
    background: #f5f5f5;
  }

  .container {
    width: ${paperWidth}mm;
    ${layout.paper_height ? `height: ${layout.paper_height}mm;` : `height: ${Math.max(10, ...elements.map(el => (el.y || 0) + (el.height || 10))) + 10}mm;`}
    margin: 0 auto;
    background: white;
    padding: 0;
    position: relative;
    overflow: hidden;
    box-sizing: border-box;
  }
</style>
</head>

<body>
  <div class="container">
    ${backgroundLayer}
    ${imageLayer}
    ${rotatedLayer}
    ${bodyContent}
  </div>
</body>
</html>
`;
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
  /* ================= FORMATTERS ================= */

  const formatISODate = (value?: string | Date | null): string => {
    if (!value) return '';

    const d = new Date(value);
    if (isNaN(d.getTime())) return '';

    return d.toISOString().split('T')[0] ?? '';
  };

  const formatTime = (value?: string | Date | null): string => {
    if (!value) return '';
    const d = new Date(value);
    return isNaN(d.getTime())
      ? ''
      : d.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        });
  };

  const formatDateTime = (value: any): string => {
    if (!value) return '';
    const date = new Date(value);
    if (isNaN(date.getTime())) return '';

    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;

    return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(
      2,
      '0',
    )}/${date.getFullYear()} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  };

  /* ================= PLACEHOLDER ENGINE ================= */

  const replacePlaceholders = (text: string | undefined): string => {
    if (!text) return '';

    return text.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
      const items = reservationData?.items;

      /* ---------- SPECIAL KEYS ---------- */

      if (Array.isArray(items)) {
        if (key === 'schedule_date') {
          const val = items.find(i => i?.schedule_date)?.schedule_date;
          return formatISODate(val) || '';
        }

        if (key === 'schedule_start_time') {
          const val = items.find(i => i?.schedule_start_time)?.schedule_start_time;
          return formatTime(val) || '';
        }

        if (key === 'schedule_end_time') {
          const val = items.find(i => i?.schedule_end_time)?.schedule_end_time;
          return formatTime(val) || '';
        }
      }

      /* ---------- TOP LEVEL ---------- */

      if (reservationData?.[key] != null) {
        if (key === 'transaction_datetime') {
          return formatDateTime(reservationData[key]);
        }
        return String(reservationData[key]);
      }

      /* ---------- ITEMS ---------- */

      if (!Array.isArray(items)) return '';

      if (key === 'business_unit_name') {
        return items.find(i => i?.business_unit_name)?.business_unit_name || '';
      }

      if (key === 'product_name') {
        return items.find(i => i?.product_name)?.product_name || '';
      }

      if (key === 'quantity') {
        return String(items.reduce((s, i) => s + (Number(i?.quantity) || 0), 0));
      }

      if (key === 'item_name_with_quantity') {
        const map = new Map<string, number>();

        for (const item of items) {
          const label = `${item.ticket_type_name} - ${item.ticket_class_name}`;
          const qty = Number(item.quantity) || 0;
          if (!label || !qty) continue;

          map.set(label, (map.get(label) || 0) + qty);
        }

        return Array.from(map.entries())
          .map(([k, v]) => `${k} (${v})`)
          .join(', ');
      }

      /* ---------- FALLBACK ---------- */

      const values = items
        .map(i => i?.[key])
        .filter(v => v != null)
        .map(v => (v instanceof Date ? formatISODate(v) : String(v)));

      return values.length ? values.join(', ') : '';
    });
  };

  /* ================= TABLE RENDER ================= */

  let filledHTML = template;

  if (Array.isArray(reservationData?.items)) {
    const currency = reservationData.currency_code ?? '';

    const rows = reservationData.items
      .map((item: any) => {
        return `
          <div style="display:flex; font-size:9pt; margin:2px 0;">
            <span style="width:30px;">${item.quantity || 0}</span>
            <span style="flex:1;">
              ${[item.product_name, item.ticket_type_name, item.ticket_class_name]
                .filter(Boolean)
                .join(' - ')}
            </span>
            <span style="width:80px; text-align:right;">
              ${currency} ${Number(item.unit_price || 0).toFixed(2)}
            </span>
          </div>
        `;
      })
      .join('');

    filledHTML = filledHTML.replace(/__TABLE_ROWS_PLACEHOLDER__/g, rows);
  }

  /* ================= BARCODE ================= */

  const barcodeRegex = /data-barcode-placeholder="([^"]+)"/g;

  filledHTML = await replaceAsync(filledHTML, barcodeRegex, async (_match, key) => {
    const value = replacePlaceholders(key);
    if (!value) return '';

    const png = await bwipjs.toBuffer({
      bcid: 'code128',
      text: value,
      scale: 1,
      height: 6,
    });

    return `data-barcode-value="${value}" src="data:image/png;base64,${png.toString('base64')}"`;
  });

  /* ================= QR ================= */

  const qrRegex = /data-qrcode-placeholder="([^"]+)"/g;

  filledHTML = await replaceAsync(filledHTML, qrRegex, async (_match, key) => {
    const value = replacePlaceholders(key);
    if (!value) return '';

    const qr = await QRCode.toDataURL(value);
    return `data-qrcode-value="${value}" src="${qr}"`;
  });

  /* ================= FINAL PLACEHOLDER PASS ================= */

  filledHTML = filledHTML.replace(/\{\{(\w+)\}\}/g, match => replacePlaceholders(match));

  /* ================= CLEANUP ================= */

  // Remove leftover placeholders
  filledHTML = filledHTML.replace(/\{\{.*?\}\}/g, '');

  return filledHTML;
}

/* ================= HELPER ================= */

async function replaceAsync(
  str: string,
  regex: RegExp,
  asyncFn: (...args: any[]) => Promise<string>,
) {
  const matches = Array.from(str.matchAll(regex));
  const replacements = await Promise.all(matches.map(match => asyncFn(...match)));

  return str.replace(regex, () => replacements.shift() || '');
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

export async function getPrintPdf(format_type: string, order_number: string) {
  const printLayout = await prisma.print_format_builder.findFirst({
    where: { format_type },
    select: {
      id: true,
      elements: true,
      paper_width: true,
      paper_height: true,
      orientation: true,
    },
  });

  if (!printLayout) {
    throw new Error('No Layouts found for format type ' + format_type);
  }

  const elements = Array.isArray(printLayout.elements) ? printLayout.elements : [];
  const paperWidth = printLayout.paper_width ?? 80;
  const paperHeight = printLayout.paper_height ?? 160;
  const orientation = printLayout.orientation ?? 'portrait';
  let pdfPayload: {
    elements: any[];
    data?: Record<string, any>;
  }[] = [];

  if (format_type === 'ticket') {
    const ticketsData = await prisma.booking_record.findMany({
      where: { order_number, booking_status: reservation_status.CONVERTED },
      select: {
        id: true,
        order_number: true,
        det_barcode: true,
        internal_barcode: true,
        reservation_id: true,
        schedule_date: true,
        schedule_start: true,
        user_name: true,
        quantity: true,
        ticket_class_name: true,
        det_section: true,
        seat_name: true,
        seat_number: true,
        product_name: true,
        product_business_unit_name: true,
        screen_name: true,
        gate_name: true,
        zone_name: true,
        booking_date: true,
        unit_price: true,
        currency_code: true,
      },
    });

    if (ticketsData.length === 0) {
      throw new Error('No Tickets Data found');
    }

    function formatScheduleDateTime(scheduleStart: Date | string | null) {
      if (!scheduleStart) return '';

      const dt = scheduleStart instanceof Date ? scheduleStart : new Date(scheduleStart);

      return dt
        .toLocaleString('en-GB', {
          weekday: 'short', // Fri
          day: '2-digit', // 30
          month: 'short', // Jan
          year: 'numeric', // 2026
          hour: 'numeric', // 8
          minute: '2-digit', // 00
          hour12: true,
        })
        .replace(',', '');
    }

    function formatBookingDate(date: Date | string | null) {
      if (!date) return '';

      const d = date instanceof Date ? date : new Date(date);

      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();

      return `${day},${month},${year}`;
    }

    // Normalize data
    const modifiedData = ticketsData.map(t => ({
      ...t,
      seat: `${t.seat_name}:${t.seat_number}`,
      ticket_class_name: `${t.ticket_class_name} ${t.det_section}`,
      schedule_date_time: formatScheduleDateTime(t.schedule_start),
      purchased_on: `${formatBookingDate(t.booking_date)}`,
    }));

    pdfPayload = modifiedData.map(ticket => {
      return {
        elements: elements,
        data: ticket,
      };
    });
  }

  const pdfBuffer = await convertElementsToPdf(pdfPayload, paperWidth, paperHeight);

  // insert the date for last printed in booking record for the given order number
  await prisma.booking_record.updateMany({
    where: { order_number },
    data: { last_printed_at: new Date() },
  });

  return { pdfBuffer, orientation };
}

/* =========================================================
   PDF GENERATION (ABSOLUTE + DYNAMIC DATA SUPPORT)
   ========================================================= */

const MM_TO_PT = 2.83465;

/* =========================================================
   MAIN FUNCTION
   ========================================================= */
function getAdjustedElementsForOverflow(
  doc: PDFKit.PDFDocument,
  elements: any[],
  data: Record<string, any>,
) {
  const cloned = elements.map(el => ({
    ...el,
    style: el.style ? { ...el.style } : undefined,
    properties: el.properties ? { ...el.properties } : undefined,
  }));

  const sellerEl = cloned.find(el => el.id === 'seller_value');
  if (!sellerEl) return cloned;

  const sellerText = resolveDynamicValue(sellerEl, data);
  if (!sellerText) return cloned;

  const fontSize = sellerEl.style?.fontSize || 10;
  const fontWeight = sellerEl.style?.fontWeight || 'normal';
  const width = (sellerEl.width || sellerEl.maxWidth || 50) * MM_TO_PT;

  doc.save();
  doc.font(fontWeight === 'bold' ? 'Helvetica-Bold' : 'Helvetica');
  doc.fontSize(fontSize);

  const textOptions = { width };
  const wrappedHeight = doc.heightOfString(sellerText, textOptions);
  const singleLineHeight = doc.currentLineHeight();

  doc.restore();

  const overflowPt = Math.max(0, wrappedHeight - singleLineHeight);
  const overflowMm = overflowPt / MM_TO_PT;

  if (overflowMm <= 0) return cloned;

  const idsToShift = new Set(['label_pax', 'value_pax', 'lable_price', 'value_price']);

  for (const el of cloned) {
    if (idsToShift.has(el.id)) {
      el.x = (el.x || 0) + overflowMm;
    }
  }

  return cloned;
}

export async function convertElementsToPdf(
  elemResults: {
    elements: any[];
    data?: Record<string, any>;
  }[],
  paperWidth?: number,
  paperHeight?: number,
): Promise<Buffer> {
  const width = paperWidth ? paperWidth * MM_TO_PT : 160 * MM_TO_PT;
  const height = paperHeight ? paperHeight * MM_TO_PT : 80 * MM_TO_PT;

  const doc = new PDFDocument({
    size: [width, height],
    margin: 0,
  });

  const chunks: Buffer[] = [];
  doc.on('data', c => chunks.push(c));

  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  for (let i = 0; i < elemResults.length; i++) {
    const item = elemResults[i];
    if (!item) continue;

    const { elements, data } = item;

    if (i !== 0) doc.addPage();

    await renderPage(doc, elements, data || {});
  }

  doc.end();
  return finished;
}

/* =========================================================
   PAGE RENDER
   ========================================================= */

async function renderPage(doc: PDFKit.PDFDocument, elements: any[], data: Record<string, any>) {
  for (const el of elements) {
    if (el.type === 'background_image') {
      try {
        const res = await fetch(el.properties?.src);
        const buffer = await res.arrayBuffer();

        const x = (el.x || 0) * MM_TO_PT;
        const y = (el.y || 0) * MM_TO_PT;
        const width = (el.width || 50) * MM_TO_PT;
        const height = (el.height || 50) * MM_TO_PT;
        const opacity = el.style?.opacity ?? 1;

        doc.save();
        doc.opacity(opacity);
        doc.image(Buffer.from(buffer), x, y, { width, height });
        doc.restore();
      } catch (err) {
        console.log('BG ERROR:', err);
      }
    }
  }

  const adjustedElements = getAdjustedElementsForOverflow(doc, elements, data);

  for (const el of adjustedElements) {
    if (el.type === 'background_image') continue;
    await renderElementAbsolute(doc, el, data);
  }
}

/* =========================================================
   DYNAMIC VALUE RESOLVER
   ========================================================= */

function resolveDynamicValue(el: any, data: Record<string, any>): string {
  const key = el.properties?.dynamicKey;

  if (!key) return '';

  const value = data[key];

  if (value === undefined || value === null) return '';

  return String(value);
}

/* =========================================================
   ELEMENT RENDERER (ABSOLUTE)
   ========================================================= */

async function renderElementAbsolute(doc: PDFKit.PDFDocument, el: any, data: Record<string, any>) {
  const x = (Number(el.x || 0) - 12) * MM_TO_PT;
  const y = (Number(el.y || 0) - 5) * MM_TO_PT;

  const width = (el.width || el.maxWidth || 50) * MM_TO_PT;
  const height = (el.height || 10) * MM_TO_PT;

  const fontSize = el.style?.fontSize || 10;
  const fontWeight = el.style?.fontWeight || 'normal';
  const color = el.style?.color || '#000';

  doc.save();

  /* ================= ROTATION ================= */

  let drawX = x;
  let drawY = y;

  if (el.properties?.rotate) {
    const deg = el.properties.degree % 360;

    // ✅ Move origin to element position
    doc.translate(x, y);

    // ✅ Rotate clockwise
    doc.rotate(deg);

    // ✅ After rotation, draw from new origin (0,0)
    drawX = 0;
    drawY = 0;

    // 🔥 Adjust position for correct visual alignment
    if (deg === 90) {
      doc.translate(0, -width);
    }

    if (deg === 180) {
      doc.translate(-width, -height);
    }

    if (deg === 270) {
      if (['line', 'dashed_line', 'dotted_line'].includes(el.type)) {
        doc.translate(-width, 0);
      } else {
        doc.translate(-height, 0);
      }
    }
  }

  /* ================= STYLE ================= */

  doc.font(fontWeight === 'bold' ? 'Helvetica-Bold' : 'Helvetica');
  doc.fontSize(fontSize);
  doc.fillColor(color);

  function mapAlign(align?: string): 'left' | 'center' | 'right' {
    if (align === 'center') return 'center';
    if (align === 'right') return 'right';
    return 'left';
  }

  /* ================= TYPES ================= */

  switch (el.type) {
    /* ---------- TEXT ---------- */
    case 'text':
    case 'dynamic_value': {
      const text = el.type === 'dynamic_value' ? resolveDynamicValue(el, data) : el.content || '';

      if (!text) break;

      let characterSpacing = el.style?.characterSpacing ?? 0;

      doc.text(text, drawX, drawY, {
        width,
        align: mapAlign(el.style?.textAlign),
        characterSpacing: characterSpacing,
      });
      break;
    }

    /* ---------- LINE ---------- */
    case 'line': {
      doc
        .moveTo(drawX, drawY)
        .lineTo(drawX + width, drawY)
        .lineWidth(1)
        .stroke(color);
      break;
    }

    case 'dashed_line': {
      doc.save();
      doc.dash(4, { space: 3 });

      if (el.properties?.vertical) {
        doc
          .moveTo(x, y)
          .lineTo(x, y + width)
          .stroke();
      } else {
        doc
          .moveTo(x, y)
          .lineTo(x + width, y)
          .stroke();
      }

      doc.restore();
    }

    case 'dotted_line': {
      doc.save();
      doc.dash(1, { space: 2 });

      doc
        .moveTo(drawX, drawY)
        .lineTo(drawX + width, drawY)
        .lineWidth(1)
        .stroke(color);

      doc.restore();
      break;
    }

    /* ---------- IMAGE ---------- */
    case 'image': {
      try {
        const res = await fetch(el.properties?.src);
        const buffer = await res.arrayBuffer();

        doc.image(Buffer.from(buffer), drawX, drawY, {
          width,
          height,
        });
      } catch {}
      break;
    }

    /* ---------- QR ---------- */
    case 'qrcode': {
      try {
        let qrValue;
    
        if (el.properties?.dynamicKey === 'barcode') {
          qrValue = data['det_barcode'] || data['internal_barcode'];
        } else {
          qrValue = el.properties?.dynamicKey
            ? data[el.properties.dynamicKey]
            : el.properties?.dataToEncode;
        }
    
        if (!qrValue) break;
    
        const png = await bwipjs.toBuffer({
          bcid: 'qrcode',
          text: String(qrValue),
          scale: 4,
        });
    
        doc.image(png, drawX, drawY, {
          width,
          height,
        });
      } catch {}
    
      break;
    }

    /* ---------- BARCODE ---------- */
    case 'barcode': {
      try {
        const value = el.properties?.dynamicKey
          ? data[el.properties.dynamicKey]
          : el.properties?.dataToEncode;

        if (!value) break;

        const png = await bwipjs.toBuffer({
          bcid: 'code128',
          text: String(value),
          scale: 3,
          height: 10,
        });

        doc.image(png, drawX, drawY, {
          width,
          height,
        });
      } catch {}
      break;
    }
  }

  doc.restore();
}
