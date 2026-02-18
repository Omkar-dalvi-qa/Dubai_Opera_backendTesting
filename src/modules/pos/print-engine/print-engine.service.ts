import { prisma } from '@/config/prisma';
import { GeneratePrintData } from './print-engine.types';
import { generatePrintElements } from '@/utils/print.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import PDFDocument from 'pdfkit';
import bwipjs from 'bwip-js';

/** 1 mm = 2.83465 PDF points */
const MM_TO_PT = 2.83465;

export class PrintEngineService {
  async generatePrintData(params: GeneratePrintData, user: AuthenticatedRequest['user']) {
    const { format_type, transaction_id } = params;
    const terminal_id = user.token_record.terminal_id;
    const terminal = await prisma.terminal.findUnique({
      where: { id: terminal_id },
      select: { device_os: true },
    });
    if (!terminal) throw new Error('Terminal not found');

    if (
      terminal.device_os === 'android' ||
      terminal.device_os === 'ios' ||
      terminal.device_os === 'linux'
    ) {
      return generatePrintElements({ format_type, transaction_id });
    }

    // Windows: generate PDF from print-element JSON using PDFKit
    const elemResults = await generatePrintElements({ format_type, transaction_id });
    const pdfBuffer = await this.convertElementsToPdf(elemResults);
    return { type: 'pdf' as const, base64: pdfBuffer.toString('base64') };
  }

  /**
   * Converts an array of element results into a single PDF buffer using PDFKit.
   * Each element result becomes a separate page.
   */
  private async convertElementsToPdf(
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

      await this.renderElements(doc, result.elements, wPt);
    }

    doc.end();
    return finished;
  }

  /* ================================================================
     RENDER ALL ELEMENTS IN ONE PAGE
     ================================================================ */
  private async renderElements(doc: PDFKit.PDFDocument, elements: any[], pageWidthPt: number) {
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
        await this.renderElement(
          doc,
          row.elements[0],
          pageWidthPt,
          margin,
          pageWidthPt - margin * 2,
        );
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

          await this.renderElement(doc, el, pageWidthPt, elXPt, availableWidth);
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
  private async renderElement(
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
        const align = this.mapAlign(textAlign);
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

        // Key-value pairs always span the full page width for proper spacing
        const kvMargin = 8;
        const kvWidth = pageWidthPt - kvMargin * 2;
        const y = doc.y;

        // Label on the left (non-wrapping)
        doc.font(fontWeight === 'bold' ? 'Courier-Bold' : 'Courier');
        doc.text(label, kvMargin, y, {
          width: kvWidth,
          align: 'left',
          lineBreak: false,
        });

        // Value on the right (same Y, same full width, right-aligned)
        doc.text(value, kvMargin, y, {
          width: kvWidth,
          align: 'right',
        });

        doc.moveDown(0.3);
        break;
      }

      case 'line': {
        const lineWidth = el.width ? el.width * MM_TO_PT : usableWidth;
        const startX = this.getLineStartX(el.align, margin, usableWidth, lineWidth);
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
        const startX = this.getLineStartX(el.align, margin, usableWidth, lineW);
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
          await this.renderTable(doc, items, margin, usableWidth, fontSize, color);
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
  private async renderTable(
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
  private mapAlign(align: string): 'left' | 'center' | 'right' | 'justify' {
    if (align === 'center') return 'center';
    if (align === 'right') return 'right';
    if (align === 'justify') return 'justify';
    return 'left';
  }

  private getLineStartX(
    align: string | undefined,
    margin: number,
    usableWidth: number,
    lineWidth: number,
  ): number {
    if (align === 'center') return margin + (usableWidth - lineWidth) / 2;
    if (align === 'right') return margin + usableWidth - lineWidth;
    return margin;
  }
}
