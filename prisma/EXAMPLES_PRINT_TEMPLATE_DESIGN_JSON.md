# Print Template Design JSON Format (`design_json`)

The `design_json` field in the `print_template` model defines the layout and content structure for printed documents (receipts, wristbands, vouchers). This document provides comprehensive examples and formats for all supported elements.

## Standard Structure

```json
{
  "version": "1.0",
  "paper_width": 80,
  "paper_type": "THERMAL",
  "orientation": "PORTRAIT",
  "elements": [
    {
      "type": "text|barcode|qrcode|table|line|image",
      "content": "...",
      "alignment": "left|center|right",
      "bold": boolean,
      "font_size": number,
    }
  ]
}
```

## Element Types

### 1. Text Element

Basic text with alignment and formatting options.

```json
{
  "type": "text",
  "content": "Your ticket content here",
  "alignment": "left|center|right",
  "bold": false,
  "font_size": 12,
  "position": { "x": 0, "y": 0 },
  "width": 80,
  "style": {
    "font_family": "Arial",
    "underline": false,
    "italic": false
  }
}
```

### 2. Barcode Element

Generate and print barcode.

```json
{
  "type": "barcode",
  "content": "1234567890123",
  "barcode_type": "CODE128|CODE39|EAN13|UPC|QR",
  "position": { "x": 0, "y": 100 },
  "width": 60,
  "height": 40,
  "alignment": "center",
  "show_text": true,
  "style": {
    "module_width": 1,
    "bar_height": 40
  }
}
```

### 3. QR Code Element

Generate and print QR code.

```json
{
  "type": "qrcode",
  "content": "https://example.com/ticket/12345",
  "position": { "x": 0, "y": 150 },
  "width": 50,
  "height": 50,
  "alignment": "center",
  "style": {
    "error_correction": "M|L|H|Q",
    "quiet_zone": 4
  }
}
```

### 4. Table Element

Create tabular data with rows and columns.

```json
{
  "type": "table",
  "position": { "x": 0, "y": 200 },
  "width": 80,
  "columns": [
    { "header": "Item", "width": 40, "alignment": "left" },
    { "header": "Qty", "width": 15, "alignment": "center" },
    { "header": "Price", "width": 25, "alignment": "right" }
  ],
  "rows": [
    { "data": ["Ticket A", "2", "₹500"], "bold": false },
    { "data": ["Ticket B", "1", "₹300"], "bold": false },
    { "data": ["Total", "", "₹800"], "bold": true }
  ],
  "style": {
    "border": true,
    "border_width": 1,
    "header_bold": true,
    "header_background": "#000000",
    "header_text_color": "#FFFFFF"
  }
}
```

## Complete Examples

### Example 1: Simple Receipt

```json
{
  "version": "1.0",
  "paper_width": 80,
  "paper_type": "THERMAL",
  "orientation": "PORTRAIT",
  "elements": [
    {
      "type": "text",
      "content": "GALAXY ENTERTAINMENT",
      "alignment": "center",
      "bold": true,
      "font_size": 14,
      "position": { "x": 0, "y": 0 },
      "width": 80
    },
    {
      "type": "text",
      "content": "123 Main Street, City",
      "alignment": "center",
      "bold": false,
      "font_size": 10,
      "position": { "x": 0, "y": 20 },
      "width": 80
    },
    {
      "type": "line",
      "position": { "x": 0, "y": 35 },
      "width": 80,
      "style": { "dashed": false, "thickness": 1 }
    },
    {
      "type": "text",
      "content": "Ticket #: {{ticket.serial_number}}",
      "alignment": "left",
      "bold": false,
      "font_size": 10,
      "position": { "x": 0, "y": 45 },
      "width": 80
    },
    {
      "type": "text",
      "content": "Date: {{transaction.transaction_date}}",
      "alignment": "left",
      "bold": false,
      "font_size": 10,
      "position": { "x": 0, "y": 60 },
      "width": 80
    },
    {
      "type": "qrcode",
      "content": "{{ticket.qr_code}}",
      "position": { "x": 15, "y": 80 },
      "width": 50,
      "height": 50,
      "alignment": "center"
    },
    {
      "type": "text",
      "content": "Thank you for your purchase!",
      "alignment": "center",
      "bold": true,
      "font_size": 10,
      "position": { "x": 0, "y": 140 },
      "width": 80
    }
  ]
}
```

### Example 2: Detailed Transaction Receipt with Table

```json
{
  "version": "1.0",
  "paper_width": 80,
  "paper_type": "THERMAL",
  "orientation": "PORTRAIT",
  "elements": [
    {
      "type": "text",
      "content": "GALAXY THEATER",
      "alignment": "center",
      "bold": true,
      "font_size": 16,
      "position": { "x": 0, "y": 0 },
      "width": 80
    },
    {
      "type": "text",
      "content": "Invoice",
      "alignment": "center",
      "bold": true,
      "font_size": 12,
      "position": { "x": 0, "y": 25 },
      "width": 80
    },
    {
      "type": "line",
      "position": { "x": 0, "y": 40 },
      "width": 80
    },
    {
      "type": "text",
      "content": "Receipt #: {{transaction.transaction_code}}",
      "alignment": "left",
      "bold": false,
      "font_size": 9,
      "position": { "x": 0, "y": 50 },
      "width": 80
    },
    {
      "type": "text",
      "content": "Date: {{transaction.transaction_date}}",
      "alignment": "left",
      "bold": false,
      "font_size": 9,
      "position": { "x": 0, "y": 65 },
      "width": 80
    },
    {
      "type": "table",
      "position": { "x": 0, "y": 85 },
      "width": 80,
      "columns": [
        { "header": "Description", "width": 45, "alignment": "left" },
        { "header": "Qty", "width": 10, "alignment": "center" },
        { "header": "Amount", "width": 25, "alignment": "right" }
      ],
      "rows": [
        { "data": ["{{transaction_line.description}}", "{{transaction_line.quantity}}", "₹{{transaction_line.unit_price}}"], "bold": false },
        { "data": ["Subtotal", "", "₹{{transaction.total_amount}}"], "bold": false },
        { "data": ["Tax ({{tax_rate}}%)", "", "₹{{transaction.total_tax_amount}}"], "bold": false },
        { "data": ["Discount", "", "-₹{{transaction.discount_amount}}"], "bold": false },
        { "data": ["TOTAL", "", "₹{{transaction.net_amount}}"], "bold": true }
      ],
      "style": {
        "border": true,
        "header_bold": true
      }
    },
    {
      "type": "line",
      "position": { "x": 0, "y": 220 },
      "width": 80
    },
    {
      "type": "text",
      "content": "Payment: {{transaction.payment_mode}}",
      "alignment": "left",
      "bold": false,
      "font_size": 9,
      "position": { "x": 0, "y": 230 },
      "width": 80
    },
    {
      "type": "barcode",
      "content": "{{transaction.transaction_code}}",
      "barcode_type": "CODE128",
      "position": { "x": 10, "y": 250 },
      "width": 60,
      "height": 40,
      "alignment": "center",
      "show_text": true
    },
    {
      "type": "text",
      "content": "Thank You! Visit Again",
      "alignment": "center",
      "bold": true,
      "font_size": 10,
      "position": { "x": 0, "y": 300 },
      "width": 80
    }
  ]
}
```

### Example 3: Wristband Design

```json
{
  "version": "1.0",
  "paper_width": 80,
  "paper_type": "BOCA",
  "orientation": "PORTRAIT",
  "elements": [
    {
      "type": "text",
      "content": "VIP ACCESS",
      "alignment": "center",
      "bold": true,
      "font_size": 18,
      "position": { "x": 0, "y": 0 },
      "width": 80,
      "style": {
        "background_color": "#FFD700",
        "text_color": "#000000"
      }
    },
    {
      "type": "qrcode",
      "content": "{{ticket.qr_code}}",
      "position": { "x": 15, "y": 30 },
      "width": 50,
      "height": 50,
      "alignment": "center"
    },
    {
      "type": "text",
      "content": "{{guest.name}}",
      "alignment": "center",
      "bold": true,
      "font_size": 12,
      "position": { "x": 0, "y": 90 },
      "width": 80
    },
    {
      "type": "text",
      "content": "{{ticket.serial_number}}",
      "alignment": "center",
      "bold": false,
      "font_size": 10,
      "position": { "x": 0, "y": 110 },
      "width": 80
    },
    {
      "type": "barcode",
      "content": "{{ticket.serial_number}}",
      "barcode_type": "CODE128",
      "position": { "x": 10, "y": 130 },
      "width": 60,
      "height": 30,
      "alignment": "center",
      "show_text": false
    }
  ]
}
```

### Example 4: Event Ticket with Multiple Alignments

```json
{
  "version": "1.0",
  "paper_width": 80,
  "paper_type": "THERMAL",
  "orientation": "PORTRAIT",
  "elements": [
    {
      "type": "text",
      "content": "EVENT TICKET",
      "alignment": "center",
      "bold": true,
      "font_size": 14,
      "position": { "x": 0, "y": 0 },
      "width": 80
    },
    {
      "type": "text",
      "content": "Event:",
      "alignment": "left",
      "bold": true,
      "font_size": 10,
      "position": { "x": 0, "y": 25 },
      "width": 30
    },
    {
      "type": "text",
      "content": "{{event.name}}",
      "alignment": "right",
      "bold": false,
      "font_size": 10,
      "position": { "x": 35, "y": 25 },
      "width": 45
    },
    {
      "type": "text",
      "content": "Date:",
      "alignment": "left",
      "bold": true,
      "font_size": 10,
      "position": { "x": 0, "y": 45 },
      "width": 30
    },
    {
      "type": "text",
      "content": "{{show.show_date}}",
      "alignment": "right",
      "bold": false,
      "font_size": 10,
      "position": { "x": 35, "y": 45 },
      "width": 45
    },
    {
      "type": "text",
      "content": "Time:",
      "alignment": "left",
      "bold": true,
      "font_size": 10,
      "position": { "x": 0, "y": 65 },
      "width": 30
    },
    {
      "type": "text",
      "content": "{{show.show_time}}",
      "alignment": "right",
      "bold": false,
      "font_size": 10,
      "position": { "x": 35, "y": 65 },
      "width": 45
    },
    {
      "type": "qrcode",
      "content": "{{ticket.qr_code}}",
      "position": { "x": 15, "y": 90 },
      "width": 50,
      "height": 50,
      "alignment": "center"
    },
    {
      "type": "text",
      "content": "{{ticket.serial_number}}",
      "alignment": "center",
      "bold": false,
      "font_size": 9,
      "position": { "x": 0, "y": 150 },
      "width": 80
    }
  ]
}
```

## Field Descriptions

### Common Fields (All Elements)

- **type**: `"text" | "barcode" | "qrcode" | "table" | "line" | "image"`
- **position**: `{ "x": number, "y": number }` - Position in millimeters (mm)
- **width**: `number` - Width in mm
- **height**: `number` - Height in mm (optional for text)
- **alignment**: `"left" | "center" | "right"` - Horizontal alignment

### Text Element Fields

- **content**: `string` - Text content (supports template variables like `{{ticket.serial_number}}`)
- **bold**: `boolean` - Bold formatting
- **font_size**: `number` - Font size (typically 8-16)
- **style**: Optional styling object
  - `font_family`: Font family name
  - `underline`: Boolean
  - `italic`: Boolean
  - `text_color`: Color hex code
  - `background_color`: Background color hex code

### Barcode Element Fields

- **content**: `string` - Barcode value/data
- **barcode_type**: `"CODE128" | "CODE39" | "EAN13" | "UPC" | "QR"`
- **show_text**: `boolean` - Display human-readable text below barcode
- **style**: Optional styling
  - `module_width`: Width of barcode modules
  - `bar_height`: Height of barcode bars

### QR Code Element Fields

- **content**: `string` - QR code data/URL
- **style**: Optional styling
  - `error_correction`: `"L" | "M" | "Q" | "H"` - Error correction level
  - `quiet_zone`: `number` - Quiet zone size in modules

### Table Element Fields

- **columns**: Array of column definitions
  - `header`: Column header text
  - `width`: Column width in mm
  - `alignment`: `"left" | "center" | "right"`
- **rows**: Array of row data
  - `data`: Array of cell values (matches column count)
  - `bold`: Boolean for entire row
- **style**: Table styling
  - `border`: Boolean - Show table borders
  - `border_width`: Border thickness
  - `header_bold`: Boolean - Bold header row
  - `header_background`: Background color for header
  - `header_text_color`: Text color for header

## Template Variables

You can use template variables in `content` fields that will be replaced with actual data at print time:

- `{{ticket.serial_number}}` - Ticket serial number
- `{{ticket.qr_code}}` - QR code value
- `{{transaction.transaction_code}}` - Transaction code
- `{{transaction.transaction_date}}` - Transaction date
- `{{transaction.total_amount}}` - Total amount
- `{{transaction.net_amount}}` - Net amount after discounts
- `{{transaction_line.description}}` - Line item description
- `{{transaction_line.quantity}}` - Line item quantity
- `{{transaction_line.unit_price}}` - Line item price
- `{{guest.name}}` - Guest/customer name
- `{{event.name}}` - Event name
- `{{show.show_date}}` - Show date
- `{{show.show_time}}` - Show time

## Alignment Examples

### Left Alignment
```json
{
  "type": "text",
  "content": "Left aligned text",
  "alignment": "left",
  "position": { "x": 0, "y": 0 }
}
```

### Center Alignment
```json
{
  "type": "text",
  "content": "Centered text",
  "alignment": "center",
  "position": { "x": 0, "y": 0 },
  "width": 80
}
```

### Right Alignment
```json
{
  "type": "text",
  "content": "Right aligned text",
  "alignment": "right",
  "position": { "x": 0, "y": 0 },
  "width": 80
}
```

## Bold Text Examples

### Bold Heading
```json
{
  "type": "text",
  "content": "IMPORTANT INFORMATION",
  "alignment": "center",
  "bold": true,
  "font_size": 14
}
```

### Mixed Formatting in Table
```json
{
  "type": "table",
  "rows": [
    { "data": ["Regular Row", "100", "₹500"], "bold": false },
    { "data": ["TOTAL", "", "₹500"], "bold": true }
  ]
}
```

## Implementation Notes

1. **Position Units**: All positions (x, y) and dimensions (width, height) are in millimeters (mm)
2. **Paper Width**: Standard thermal paper is 80mm wide
3. **Template Variables**: Use double curly braces `{{variable}}` for dynamic content
4. **Order Matters**: Elements are rendered in the order they appear in the array
5. **Y Position**: Starts from top (0) and increases downward
6. **X Position**: Starts from left (0), max is paper width (typically 80mm)
7. **Overlapping**: Elements can overlap; later elements appear on top
8. **Barcode Types**: Choose appropriate type based on data length and requirements

## Best Practices

1. **Start Simple**: Begin with basic text elements, then add complex features
2. **Test Print**: Always test print templates before production use
3. **Paper Width**: Consider paper width when positioning elements
4. **Readable Text**: Use minimum font size of 9-10 for readability
5. **QR Code Size**: Minimum 40x40mm for reliable scanning
6. **Barcode Size**: Ensure adequate height (30-50mm) for scanning
7. **Spacing**: Leave adequate spacing between elements
8. **Alignment**: Use center alignment for headers and important text

