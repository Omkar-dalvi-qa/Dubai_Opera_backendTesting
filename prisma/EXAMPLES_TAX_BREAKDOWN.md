# Tax Breakdown Examples for `price_card_rate.tax_breakdown`

The `tax_breakdown` field is a JSON field that stores detailed tax information per price card rate. Below are sample structures for different scenarios.

## Example 1: Multiple Tax Components (GST + Service Tax)

```json
{
  "taxes": [
    {
      "name": "GST",
      "type": "percentage",
      "rate": 18.0,
      "amount": 180.00,
      "code": "GST_18",
      "description": "Goods and Services Tax @ 18%"
    },
    {
      "name": "Service Tax",
      "type": "percentage",
      "rate": 5.0,
      "amount": 50.00,
      "code": "ST_5",
      "description": "Service Tax @ 5%"
    }
  ],
  "total_tax_amount": 230.00,
  "base_amount": 1000.00,
  "total_amount": 1230.00,
  "tax_inclusive": false,
  "currency": "INR"
}
```

## Example 2: Single Tax Component (VAT)

```json
{
  "taxes": [
    {
      "name": "VAT",
      "type": "percentage",
      "rate": 20.0,
      "amount": 200.00,
      "code": "VAT_20",
      "description": "Value Added Tax @ 20%"
    }
  ],
  "total_tax_amount": 200.00,
  "base_amount": 1000.00,
  "total_amount": 1200.00,
  "tax_inclusive": false,
  "currency": "USD"
}
```

## Example 3: Tax Inclusive Pricing (GST Included)

```json
{
  "taxes": [
    {
      "name": "CGST",
      "type": "percentage",
      "rate": 9.0,
      "amount": 90.00,
      "code": "CGST_9",
      "description": "Central GST @ 9%"
    },
    {
      "name": "SGST",
      "type": "percentage",
      "rate": 9.0,
      "amount": 90.00,
      "code": "SGST_9",
      "description": "State GST @ 9%"
    }
  ],
  "total_tax_amount": 180.00,
  "base_amount": 1020.00,
  "total_amount": 1200.00,
  "tax_inclusive": true,
  "currency": "INR",
  "calculation": {
    "gross_amount": 1200.00,
    "net_amount": 1020.00,
    "tax_amount": 180.00
  }
}
```

## Example 4: Fixed Fee + Percentage Tax

```json
{
  "taxes": [
    {
      "name": "Platform Fee",
      "type": "fixed",
      "amount": 25.00,
      "code": "PLATFORM_FEE",
      "description": "Platform Convenience Fee"
    },
    {
      "name": "GST on Platform Fee",
      "type": "percentage",
      "rate": 18.0,
      "amount": 4.50,
      "code": "GST_PLATFORM",
      "description": "GST @ 18% on Platform Fee",
      "applied_on": "platform_fee"
    }
  ],
  "total_tax_amount": 29.50,
  "base_amount": 1000.00,
  "total_amount": 1029.50,
  "tax_inclusive": false,
  "currency": "INR"
}
```

## Example 5: Entertainment Tax with Exemptions

```json
{
  "taxes": [
    {
      "name": "Entertainment Tax",
      "type": "percentage",
      "rate": 12.5,
      "amount": 125.00,
      "code": "ENT_TAX_12.5",
      "description": "Entertainment Tax @ 12.5%",
      "exempt_for": [],
      "special_rate": false
    }
  ],
  "total_tax_amount": 125.00,
  "base_amount": 1000.00,
  "total_amount": 1125.00,
  "tax_inclusive": false,
  "currency": "INR",
  "exemptions": {
    "applied": false,
    "reason": null
  }
}
```

## Example 6: Complex Multi-Tier Tax Structure

```json
{
  "taxes": [
    {
      "name": "CGST",
      "type": "percentage",
      "rate": 9.0,
      "amount": 90.00,
      "code": "CGST_9",
      "description": "Central GST @ 9%",
      "category": "direct_tax"
    },
    {
      "name": "SGST",
      "type": "percentage",
      "rate": 9.0,
      "amount": 90.00,
      "code": "SGST_9",
      "description": "State GST @ 9%",
      "category": "direct_tax"
    },
    {
      "name": "Service Charge",
      "type": "percentage",
      "rate": 5.0,
      "amount": 50.00,
      "code": "SERVICE_CHARGE",
      "description": "Service Charge @ 5%",
      "category": "service_fee"
    },
    {
      "name": "GST on Service Charge",
      "type": "percentage",
      "rate": 18.0,
      "amount": 9.00,
      "code": "GST_SERVICE",
      "description": "GST @ 18% on Service Charge",
      "applied_on": "service_charge",
      "category": "indirect_tax"
    }
  ],
  "total_tax_amount": 239.00,
  "base_amount": 1000.00,
  "total_amount": 1239.00,
  "tax_inclusive": false,
  "currency": "INR",
  "breakdown": {
    "direct_taxes": 180.00,
    "service_fees": 50.00,
    "indirect_taxes": 9.00
  }
}
```

## Example 7: Zero Tax Scenario

```json
{
  "taxes": [],
  "total_tax_amount": 0.00,
  "base_amount": 1000.00,
  "total_amount": 1000.00,
  "tax_inclusive": true,
  "currency": "INR",
  "exemptions": {
    "applied": true,
    "reason": "Tax-exempt ticket category",
    "exemption_code": "TAX_EXEMPT_EDU"
  }
}
```

## Common Field Structure

### Tax Object Structure
```json
{
  "name": "string",           // Tax name (e.g., "GST", "VAT")
  "type": "percentage|fixed", // Tax calculation type
  "rate": number,             // Percentage rate (for percentage type)
  "amount": number,           // Calculated tax amount
  "code": "string",           // Tax code for reference
  "description": "string",    // Human-readable description
  "category": "string?",      // Optional: tax category
  "applied_on": "string?",    // Optional: what this tax applies to
  "exempt_for": "array?"      // Optional: exemption conditions
}
```

### Root Structure
```json
{
  "taxes": "array",           // Array of tax objects
  "total_tax_amount": "number", // Sum of all tax amounts
  "base_amount": "number",    // Base price before tax
  "total_amount": "number",    // Final amount including tax
  "tax_inclusive": "boolean", // Whether tax is included in base
  "currency": "string",       // Currency code (INR, USD, etc.)
  "calculation": "object?",   // Optional: calculation details
  "exemptions": "object?",    // Optional: exemption information
  "breakdown": "object?"      // Optional: categorized breakdown
}
```

## Usage Notes

1. **tax_inclusive field**: When `tax_inclusive: true`, the `base_amount` represents the price after taxes are extracted. When `false`, taxes are added to `base_amount`.

2. **Currency**: Always specify currency to ensure proper formatting and calculations.

3. **Tax Codes**: Use standardized tax codes for easier reporting and compliance.

4. **Exemptions**: Use exemptions object to track special cases like educational discounts, senior citizen exemptions, etc.

5. **Validation**: Ensure `total_amount = base_amount + total_tax_amount` when `tax_inclusive: false`, or appropriate calculation when `tax_inclusive: true`.

