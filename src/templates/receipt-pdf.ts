import PDFDocument from 'pdfkit';

type ReceiptLineItem = {
	description: string;
	quantity: number;
	unitPrice: number;
	amount: number;
	vatAmount: number;
	lineTotal: number;
};

type ReceiptPdfInput = {
	invoiceNumber: string;
	invoiceDate: string;
	customerName: string;
	customerAccountNumber?: string;
	quotationNumber?: string;
	customerPoNumber?: string;
	currency: string;
	lines: ReceiptLineItem[];
	subtotal: number;
	vatTotal: number;
	grandTotal: number;
	paymentReceived?: number;
	giftCardApplied?: boolean;
	giftCardAmount?: number;
	offerApplied?: boolean;
	offerDiscountAmount?: number;
	// Tax breakdown details
	taxBreakdown?: Array<{ name: string; nature: string; value: string; amount: string }>;
	// Optional address fields (shown in header if provided)
	address?: string;
	poBox?: string;
	city?: string;
	country?: string;
	phone?: string;
	website?: string;
	trn?: string;
};

function money(value: number): string {
	return Number(value || 0).toFixed(2);
}

/**
 * Draws a bordered table cell with text inside.
 * Border color matches the actual receipt: light grey (#cfcfcf).
 */
function drawCell(
    doc: PDFKit.PDFDocument,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    align: 'left' | 'center' | 'right' = 'left',
    bold = false,
    fontSize = 8,
    fillColor = '#1a1a1a',
    backgroundColor?: string,
    multiline = false,
): void {
    if (backgroundColor) {
        doc.save();
        doc.rect(x, y, w, h).fillAndStroke(backgroundColor, '#cfcfcf');
        doc.restore();
    } else {
        doc.rect(x, y, w, h).stroke('#cfcfcf');
    }

    const paddingX = 8;
    const paddingY = 6;
    const textWidth = w - paddingX * 2;

    doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(fontSize)
        .fillColor(fillColor)
        .text(text, x + paddingX, y + paddingY, {
            width: textWidth,
            align,
            lineBreak: multiline,
            ellipsis: !multiline,
        });
}

function drawHeaderCell(
	doc: PDFKit.PDFDocument,
	x: number,
	y: number,
	w: number,
	h: number,
	text: string,
	fontSize = 8,
	backgroundColor = '#f1f1f1',
	textColor = '#7a7a7a',
): void {
	const countWrappedLines = (value: string, width: number): number => {
		const paragraphs = String(value ?? '').split('\n');
		let lines = 0;

		for (const paragraph of paragraphs) {
			const words = paragraph.split(/\s+/).filter(Boolean);
			if (words.length === 0) {
				lines += 1;
				continue;
			}

			let current = '';
			for (const word of words) {
				const candidate = current ? `${current} ${word}` : word;
				if (!current || doc.widthOfString(candidate) <= width) {
					current = candidate;
					continue;
				}
				lines += 1;
				current = word;
			}

			if (current) {
				lines += 1;
			}
		}

		return Math.max(1, lines);
	};

	const paddingX = 8;
	doc.save();
	doc.rect(x, y, w, h).fillAndStroke(backgroundColor, '#cfcfcf');
	doc.restore();

	doc.font('Helvetica-Bold').fontSize(fontSize).fillColor(textColor);
	const textWidth = Math.max(0, w - paddingX * 2);
	const lineCount = countWrappedLines(text, textWidth);
	const textHeight = lineCount * doc.currentLineHeight();
	const textY = y + Math.max(0, (h - textHeight) / 2);

	doc.text(text, x + paddingX, textY, {
		width: textWidth,
		align: 'center',
		lineBreak: true,
		lineGap: 0,
		ellipsis: true,
	});
}

export async function generateReceiptPDF(input: ReceiptPdfInput): Promise<Buffer> {
	return new Promise<Buffer>(async (resolve, reject) => {
		const doc = new PDFDocument({ size: 'A4', margin: 0 });
		const chunks: Buffer[] = [];

		doc.on('data', (chunk) => chunks.push(chunk));
		doc.on('end', () => resolve(Buffer.concat(chunks)));
		doc.on('error', reject);

		// ── Page geometry ──────────────────────────────────────────────────
		const pageW = doc.page.width;   // 595.28
		const margin = 36;
		const contentW = pageW - margin * 2; // 523.28

		// ── HEADER SECTION ─────────────────────────────────────────────────
		// Logo (top-left)
		const logoUrl = 'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/dubai_opera_logo-1777214351541-340571561.png';
		let logoBottomY = margin;
		const logoX = Math.max(24, margin - 10);
		try {
			const logoRes = await fetch(logoUrl);
			const logoBuffer = Buffer.from(await logoRes.arrayBuffer());
			doc.image(logoBuffer, logoX, margin, { width: 110 });
			logoBottomY = margin + 78; // keep address clear of the logo block
		} catch (err) {
			console.error('Failed to load Dubai Opera logo:', err);
		}

		// Address block below logo (left column)
		const addrLines: string[] = [];
		if (input.address)  addrLines.push(input.address);
		if (input.poBox)    addrLines.push(input.poBox);
		if (input.city)     addrLines.push(input.city);
		if (input.country)  addrLines.push(input.country);
		if (input.phone)    addrLines.push(input.phone);
		if (input.website)  addrLines.push(input.website);
		if (input.trn)      addrLines.push(`TRN: ${input.trn}`);

		// Fallback defaults matching Dubai Opera
		const displayAddr = addrLines.length > 0 ? addrLines : [
			'Sheikh Mohammed bin Rashid Blvd - Downtown Dubai',
			'P.O. Box 8229',
			'Dubai',
			'United Arab Emirates',
			'T. 00 971 04 440 8888',
			'www.dubaiopera.com',
			'TRN: 100027517000003',
		];

		let addrY = logoBottomY + 10;
		for (const line of displayAddr) {
			const isWebsite = line.startsWith('www.');
			const isTrn = line.startsWith('TRN:');
			doc
				.font(isTrn ? 'Helvetica-BoldOblique' : 'Helvetica')
				.fontSize(isTrn ? 9 : 8)
				.fillColor(isWebsite ? '#8b2f2c' : '#2b2b2b')
				.text(line, margin, addrY, {
					width: 260,
					underline: isWebsite || isTrn,
				});
			addrY += isTrn ? 12 : 9;
		}

		// "TAX Invoice" title — centered below the address block
		const titleY = addrY + 14;
		doc
			.font('Helvetica-Bold')
			.fontSize(22)
			.fillColor('#111111')
			.text('TAX Invoice', 0, titleY, { align: 'center', width: pageW });

		// ── META INFO TABLE ────────────────────────────────────────────────
		// Starts below the header block. Use max of addrY and a minimum top.
		let y = titleY + 36;

		// 6 columns that exactly fill contentW (523)
		// Proportional to original intent but scaled to fit:
		// Original ratios: 110,90,130,110,105,105 = 650 → scale to 523
		const metaTotal = contentW;
		const metaCols = [
			Math.round(metaTotal * 110 / 650),  // 88  → Invoice Number
			Math.round(metaTotal * 90 / 650),   // 72  → Invoice Date
			Math.round(metaTotal * 130 / 650),  // 104 → Customer Name
			Math.round(metaTotal * 110 / 650),  // 88  → Customer AC Number
			Math.round(metaTotal * 105 / 650),  // 84  → Quotation Number
			0,                                   // filled below
		];
		// Last col absorbs rounding remainder so cols sum exactly to contentW
		metaCols[5] = metaTotal - metaCols.slice(0, 5).reduce((a, b) => a + b, 0);

		// Format invoice date to DD-MMM-YYYY
		const formatInvoiceDate = (dateStr: string): string => {
			if (!dateStr) return '-';
			const monthMap: Record<number, string> = {
				0: 'Jan', 1: 'Feb', 2: 'Mar', 3: 'Apr', 4: 'May', 5: 'Jun',
				6: 'Jul', 7: 'Aug', 8: 'Sep', 9: 'Oct', 10: 'Nov', 11: 'Dec',
			};
			try {
				const date = new Date(dateStr);
				if (isNaN(date.getTime())) return dateStr;
				const day = String(date.getDate()).padStart(2, '0');
				const month = monthMap[date.getMonth()] || '';
				const year = date.getFullYear();
				return `${day}-${month}-${year}`;
			} catch {
				return dateStr;
			}
		};

		const metaHeaders = [
			'Invoice Number',
			'Invoice Date',
			'Customer Name',
			'Customer A/C\nNumber',
			'Quotation Number',
			'Customer PO Number',
		];
		const metaValues = [
			input.invoiceNumber || '-',
			formatInvoiceDate(input.invoiceDate),
			input.customerName || '-',
			input.customerAccountNumber || '-',
			input.quotationNumber || '-',
			input.customerPoNumber || '-',
		];

		const metaHeaderH = 22;
		const metaMinValueH = 20;
		const metaPaddingX = 8;
		const metaPaddingY = 6;

		let x = margin;
		for (let i = 0; i < metaCols.length; i++) {
			const colW = metaCols[i] as number;
			const header = metaHeaders[i] as string;
			drawHeaderCell(doc, x, y, colW, metaHeaderH, header, 7.5);
			x += colW;
		}

		y += metaHeaderH;

		// Compute dynamic height for the whole value row
		let metaValueRowH = metaMinValueH;

		for (let i = 0; i < metaCols.length; i++) {
			const colW = metaCols[i] as number;
			const value = String(metaValues[i] ?? '-');
			const textWidth = Math.max(0, colW - metaPaddingX * 2);

			doc.font('Helvetica').fontSize(8);

			const textHeight = doc.heightOfString(value, {
				width: textWidth,
				align: 'left',
				lineBreak: true,
			});

			const neededHeight = textHeight + metaPaddingY * 2;
			metaValueRowH = Math.max(metaValueRowH, neededHeight);
		}

			x = margin;
			for (let i = 0; i < metaCols.length; i++) {
				const colW = metaCols[i] as number;
				const value = String(metaValues[i] ?? '-');

				doc.rect(x, y, colW, metaValueRowH).fillAndStroke('#ffffff', '#cfcfcf');

				doc
					.font('Helvetica')
					.fontSize(8)
					.fillColor('#1a1a1a')
					.text(value, x + metaPaddingX, y + metaPaddingY, {
						width: colW - metaPaddingX * 2,
						align: 'left',
						lineBreak: true,
					});

				x += colW;
			}

			y += metaValueRowH + 16;

		// ── LINE ITEMS TABLE ───────────────────────────────────────────────
		// 6 columns: Description, Quantity, Unit Price, Amount, VAT/TAX, Line Total
		// Must sum to contentW (523)
		// Proportional to original: 210,58,95,95,86,95 = 639 → scale to 523
		const tableTotal = contentW;
		const rawCols   = [190, 70, 95, 95, 90, 95];
		const rawSum    = rawCols.reduce((a, b) => a + b, 0);
		const tableCols = rawCols.map((c, i) =>
			i < rawCols.length - 1
				? Math.round((c / rawSum) * tableTotal)
				: 0
		);
		tableCols[tableCols.length - 1] =
			tableTotal - tableCols.slice(0, -1).reduce((a, b) => a + b, 0);

		const tableHeaders = [
			'Description',
			'Quantity',
			'Unit Price - ' + input.currency,
			'Amount - ' + input.currency,
			'VAT/TAX - ' + input.currency,
			'Line Total - ' + input.currency,
		];
		const rowH = 26;

		// Header row
		x = margin;
		for (let i = 0; i < tableCols.length; i++) {
			const colW  = tableCols[i] as number;
			const label = tableHeaders[i] as string;
			drawHeaderCell(doc, x, y, colW, rowH, label, 8);
			x += colW;
		}
		y += rowH;

		const minRowH = 26;
		const cellPaddingY = 6;
		const cellPaddingX = 8;

		// Data rows
		const lines = Array.isArray(input.lines) && input.lines.length > 0 ? input.lines : [];
		for (const line of lines) {
			x = margin;

			const values = [
				line.description || '-',
				String(line.quantity || 0),
				money(line.unitPrice),
				money(line.amount),
				money(line.vatAmount),
				money(line.lineTotal),
			];

			// Measure row height from tallest cell
			let computedRowH = minRowH;

			for (let i = 0; i < tableCols.length; i++) {
				const colW = tableCols[i] as number;
				const val = values[i] as string;
				const textWidth = colW - cellPaddingX * 2;

				doc.font('Helvetica').fontSize(8);

				const textHeight = doc.heightOfString(val, {
					width: textWidth,
					align: i === 0 ? 'left' : 'right',
					lineBreak: i === 0,
				});

				const neededHeight = textHeight + cellPaddingY * 2;
				computedRowH = Math.max(computedRowH, neededHeight);
			}

			// Draw cells
			for (let i = 0; i < tableCols.length; i++) {
				const colW = tableCols[i] as number;
				const val = values[i] as string;

				drawCell(
					doc,
					x,
					y,
					colW,
					computedRowH,
					val,
					i === 0 ? 'left' : 'right',
					false,
					8,
					'#1a1a1a',
					undefined,
					i === 0 // only description wraps
				);

				x += colW;
			}

			y += computedRowH;
		}

		// "Total (AED)" subtotal row inside table (matches actual receipt)
		// Layout: [Description + Qty + Unit Price merged label] [Amount] [VAT] [Line Total]
		if (lines.length > 0) {
			x = margin;
			// Merge first 3 cols (Description, Quantity, Unit Price) into a label span
			const col0 = tableCols[0] as number;
			const col1 = tableCols[1] as number;
			const col2 = tableCols[2] as number;
			const labelSpanW = col0 + col1 + col2;
			doc.rect(x, y, labelSpanW, rowH).stroke('#cfcfcf');
			doc
				.font('Helvetica-Bold')
				.fontSize(8)
				.fillColor('#1a1a1a')
				.text(`Total (${input.currency || 'AED'})`, x + 8, y + (rowH - 8) / 2 - 1, {
					width: labelSpanW - 16,
					align: 'right',
				});
			x += labelSpanW;
			// Remaining 3 cols: Amount (idx 3), VAT/TAX (idx 4), Line Total (idx 5)
			const totals = [money(input.subtotal), money(input.vatTotal), money(input.grandTotal)];
			for (let i = 0; i < 3; i++) {
				const colW = tableCols[3 + i] as number;
				const val  = totals[i]        as string;
				drawCell(doc, x, y, colW, rowH, val, 'right', true, 8);
				x += colW;
			}
			y += rowH;
		}

		// ── SUMMARY BOX (right-aligned) ───────────────────────────────────
		const summaryW = 220;
		const summaryX = margin + contentW - summaryW;
		const labelW   = 114;
		const valueW   = summaryW - labelW;
		const sumRowH  = 24;
		const summaryGap = 8;

		y += 16;

		const summaryRows: Array<{ label: string; value: number; bold?: boolean }> = [
			{ label: 'Subtotal',          value: input.subtotal },
		];

		// Add tax breakdown rows
		if (input.taxBreakdown && input.taxBreakdown.length > 0) {
			for (const tax of input.taxBreakdown) {
				const taxLabel =
					tax.nature?.toUpperCase() === 'PERCENTAGE'
						? `${tax.name} (${tax.value}%)`
						: tax.name;
				summaryRows.push({ label: taxLabel, value: Number(tax.amount) });
			}
		} else {
			// Fallback to hardcoded VAT label if no breakdown provided
			summaryRows.push({ label: 'VAT', value: input.vatTotal });
		}

		summaryRows.push({ label: 'Total', value: input.grandTotal, bold: false });

		if (input.giftCardApplied && input.giftCardAmount) {
		summaryRows.push({
			label: 'Gift Card Amount',
			value: input.giftCardAmount,
			bold: false,
		});
		}
		if (input.offerApplied && input.offerDiscountAmount) {
		summaryRows.push({
			label: 'Offer Discount',
			value: input.offerDiscountAmount,
			bold: false,
		});
		}
		summaryRows.push({ label: 'Payment Received', value: input.paymentReceived ?? input.grandTotal, bold: true });
		summaryRows.push({
			label: 'Balance',
			value: Number(input.grandTotal) - Number(input.paymentReceived ?? input.grandTotal) - Number(input.giftCardAmount ?? 0),
			bold: false,
		});

		for (const row of summaryRows) {
			// Label (no border, right-aligned text)
			doc
				.font(row.bold ? 'Helvetica-Bold' : 'Helvetica')
				.fontSize(9)
				.fillColor('#555555')
				.text(row.label, summaryX, y + (sumRowH - 9) / 2, { width: labelW, align: 'right' });

			// Value cell with border
			const displayValue = row.label === 'Payment Received'
				? `(${money(Math.abs(row.value))})`
				: money(row.value);

			drawCell(doc, summaryX + labelW + summaryGap, y, valueW - summaryGap, sumRowH, displayValue, 'right', !!row.bold, 9, '#000000');
			y += sumRowH;
		}

		// ── FOOTER NOTE ───────────────────────────────────────────────────
		y += 10;
		doc
			.font('Helvetica')
			.fontSize(8)
			.fillColor('#4a4a4a')
			.text(
				'Note: This is auto Invoice/Receipt and no signature or stamp required.',
				margin,
				y,
				{ width: contentW, align: 'left' },
			);

		doc.end();
	});
}