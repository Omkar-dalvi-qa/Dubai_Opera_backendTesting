# Bank Offer BIN Range Association

The `bank_offer_bin_range` model associates bank offers with specific BIN (Bank Identification Number) ranges. This allows offers to be applicable only to specific card numbers based on their first 6 digits (BIN).

## Overview

A BIN (Bank Identification Number) is the first 6 digits of a payment card number that identify the issuing bank and card type. By associating BIN ranges with bank offers, you can:

- Target specific bank cards (e.g., only HDFC credit cards)
- Support multiple BIN ranges per offer
- Enable or disable specific BIN ranges without affecting the entire offer
- Track which cards are eligible for specific offers

## Model Structure

```prisma
model bank_offer_bin_range {
  id                  String   @id @default(uuid())
  bank_offer_id      String
  bin_start           String   // First 6 digits (BIN start range)
  bin_end             String?  // Last BIN in range (if null, single BIN)
  card_type           String?  // CREDIT | DEBIT | BOTH
  is_active           Boolean  @default(true)
  is_deleted          Boolean  @default(false)
  created_at          DateTime @default(now())
  updated_at          DateTime @updatedAt

  bank_offer          bank_offer @relation(...)
}
```

## BIN Range Scenarios

### Scenario 1: Single BIN (Specific Card Type)

For a specific BIN number (e.g., HDFC Credit Card starting with "403203"):

```typescript
await prisma.bank_offer_bin_range.create({
  data: {
    bank_offer_id: "offer-123",
    bin_start: "403203",
    bin_end: null,        // null = single BIN
    card_type: "CREDIT",
    is_active: true
  }
});
```

### Scenario 2: BIN Range (Multiple Consecutive BINs)

For a range of BINs (e.g., all HDFC cards from 403200 to 403299):

```typescript
await prisma.bank_offer_bin_range.create({
  data: {
    bank_offer_id: "offer-123",
    bin_start: "403200",
    bin_end: "403299",    // Range from 403200 to 403299
    card_type: "BOTH",    // Both credit and debit
    is_active: true
  }
});
```

### Scenario 3: Multiple BIN Ranges for Same Offer

An offer can have multiple BIN ranges (e.g., multiple bank cards):

```typescript
// Range 1: HDFC Credit Cards
await prisma.bank_offer_bin_range.create({
  data: {
    bank_offer_id: "offer-123",
    bin_start: "403200",
    bin_end: "403299",
    card_type: "CREDIT",
    is_active: true
  }
});

// Range 2: ICICI Credit Cards
await prisma.bank_offer_bin_range.create({
  data: {
    bank_offer_id: "offer-123",
    bin_start: "451044",
    bin_end: "451055",
    card_type: "CREDIT",
    is_active: true
  }
});

// Range 3: SBI Debit Cards
await prisma.bank_offer_bin_range.create({
  data: {
    bank_offer_id: "offer-123",
    bin_start: "607384",
    bin_end: null,
    card_type: "DEBIT",
    is_active: true
  }
});
```

## Validation Logic

When processing a payment, check if the card BIN matches any active ranges:

```typescript
/**
 * Check if a card number is eligible for a bank offer
 * @param cardNumber - Full card number (or first 6-8 digits)
 * @param bankOfferId - Bank offer ID
 * @returns boolean
 */
async function isCardEligibleForOffer(
  cardNumber: string,
  bankOfferId: string
): Promise<boolean> {
  // Extract BIN (first 6 digits)
  const bin = cardNumber.substring(0, 6);
  
  // Get all active BIN ranges for this offer
  const binRanges = await prisma.bank_offer_bin_range.findMany({
    where: {
      bank_offer_id: bankOfferId,
      is_active: true,
      is_deleted: false,
      // Check if BIN falls within range
      OR: [
        // Single BIN match
        { bin_start: bin, bin_end: null },
        // Range match
        {
          bin_start: { lte: bin },
          bin_end: { gte: bin }
        }
      ]
    }
  });

  return binRanges.length > 0;
}

/**
 * Get eligible offers for a card number
 * @param cardNumber - Full card number
 * @param cardType - CREDIT | DEBIT
 * @returns Array of eligible bank offers
 */
async function getEligibleOffers(
  cardNumber: string,
  cardType: "CREDIT" | "DEBIT" | "BOTH"
): Promise<any[]> {
  const bin = cardNumber.substring(0, 6);
  
  // Find all BIN ranges that match
  const matchingRanges = await prisma.bank_offer_bin_range.findMany({
    where: {
      is_active: true,
      is_deleted: false,
      bin_start: { lte: bin },
      OR: [
        { bin_end: { gte: bin } },
        { bin_end: null, bin_start: bin }
      ],
      OR: [
        { card_type: cardType },
        { card_type: "BOTH" },
        { card_type: null }
      ]
    },
    include: {
      bank_offer: {
        where: {
          active: true,
          is_deleted: false,
          start_date: { lte: new Date() },
          end_date: { gte: new Date() }
        }
      }
    }
  });

  return matchingRanges
    .map(range => range.bank_offer)
    .filter(offer => offer !== null);
}
```

## Common BIN Examples

### Indian Banks - Credit Cards

| Bank | BIN Range Start | Network |
|------|----------------|---------|
| HDFC | 403200-403299 | Visa |
| HDFC | 552600-552699 | Mastercard |
| ICICI | 451044-451055 | Visa |
| ICICI | 534675-534690 | Mastercard |
| SBI | 521491-521500 | Mastercard |
| Axis | 401478-401485 | Visa |

### Indian Banks - Debit Cards

| Bank | BIN Range Start | Network |
|------|----------------|---------|
| SBI | 607384 | Visa |
| HDFC | 607384 | Visa |
| ICICI | 607384 | Visa |

## Query Examples

### Example 1: Get all BIN ranges for an offer

```typescript
const binRanges = await prisma.bank_offer_bin_range.findMany({
  where: {
    bank_offer_id: "offer-123",
    is_active: true,
    is_deleted: false
  },
  orderBy: {
    bin_start: "asc"
  }
});
```

### Example 2: Check if card matches any offer

```typescript
const cardNumber = "4032031234567890";
const bin = cardNumber.substring(0, 6); // "403203"

const matchingOffer = await prisma.bank_offer_bin_range.findFirst({
  where: {
    is_active: true,
    is_deleted: false,
    OR: [
      // Exact match
      { bin_start: bin, bin_end: null },
      // Range match
      {
        bin_start: { lte: bin },
        bin_end: { gte: bin }
      }
    ]
  },
  include: {
    bank_offer: true
  }
});
```

### Example 3: Get all offers for a specific card type

```typescript
const creditCardOffers = await prisma.bank_offer_bin_range.findMany({
  where: {
    card_type: { in: ["CREDIT", "BOTH"] },
    is_active: true,
    is_deleted: false
  },
  include: {
    bank_offer: {
      where: {
        active: true,
        start_date: { lte: new Date() },
        end_date: { gte: new Date() }
      }
    }
  }
});
```

## Implementation Notes

1. **BIN Format**: Always store BIN as a 6-digit string (zero-padded if needed)
2. **Range Logic**: If `bin_end` is null, it's a single BIN; otherwise it's a range
3. **Validation**: When checking ranges, ensure `bin_start <= bin_end`
4. **Indexes**: The schema includes indexes on `bin_start` and `bank_offer_id` for fast lookups
5. **Case Sensitivity**: BIN comparisons should be string-based numeric comparisons
6. **Performance**: For high-volume lookups, consider caching BIN-to-offer mappings

## Best Practices

1. **Always validate BIN ranges**: Ensure `bin_start <= bin_end` when both are provided
2. **Use indexes**: The schema includes indexes for optimal query performance
3. **Soft delete**: Use `is_deleted` instead of hard deleting to maintain audit trail
4. **Card type filtering**: Use `card_type` to restrict offers to credit/debit cards
5. **Range size**: Keep BIN ranges reasonable; very large ranges may impact performance
6. **Test with real BINs**: Validate with actual card BINs from your payment processor

## Error Handling

```typescript
async function validateBINRange(binStart: string, binEnd: string | null): Promise<void> {
  // Validate BIN format (6 digits)
  if (!/^\d{6}$/.test(binStart)) {
    throw new Error("BIN start must be exactly 6 digits");
  }
  
  if (binEnd && !/^\d{6}$/.test(binEnd)) {
    throw new Error("BIN end must be exactly 6 digits");
  }
  
  // Validate range
  if (binEnd && binStart > binEnd) {
    throw new Error("BIN start must be less than or equal to BIN end");
  }
}
```

