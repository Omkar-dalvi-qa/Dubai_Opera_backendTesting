# Promotion Time-Based Rules

The `promotion` model now includes comprehensive time-based rules to control when promotions are applicable. This document explains how to use these fields effectively.

## New Time-Based Fields

```prisma
model promotion {
  // ... other fields ...
  
  day_of_week         Json?    // Array of days when promotion is valid
  time_of_day_start   String?  // Start time of day (e.g., "09:00")
  time_of_day_end     String?  // End time of day (e.g., "18:00")
  booking_time_from   DateTime? // Minimum booking time
  booking_time_until  DateTime? // Maximum booking time
  show_time_from      DateTime? // Minimum show time
  show_time_until     DateTime? // Maximum show time
  
  // ... other fields ...
}
```

## Field Descriptions

### 1. `day_of_week` (Json)
**Purpose**: Specifies which days of the week the promotion is valid.

**Format**: JSON array of day abbreviations
```json
["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
```

**Example Values**:
- `["MON", "TUE", "WED", "THU", "FRI"]` - Weekdays only
- `["SAT", "SUN"]` - Weekends only
- `["MON"]` - Mondays only
- `null` - Valid on all days (if combined with other time restrictions)

### 2. `time_of_day_start` (String?)
**Purpose**: Start time of day when promotion becomes valid (24-hour format).

**Format**: "HH:MM" in 24-hour format
**Examples**: `"09:00"`, `"14:30"`, `"00:00"`

### 3. `time_of_day_end` (String?)
**Purpose**: End time of day when promotion expires (24-hour format).

**Format**: "HH:MM" in 24-hour format
**Examples**: `"18:00"`, `"23:59"`, `"00:00"`

**Note**: If promotion spans midnight (e.g., 22:00 to 02:00), handle this in your application logic.

### 4. `booking_time_from` (DateTime?)
**Purpose**: Minimum booking timestamp. Promotion is valid only if booking is made after this time.

**Format**: Full DateTime (ISO 8601)
**Example**: `"2024-06-01T00:00:00Z"`

### 5. `booking_time_until` (DateTime?)
**Purpose**: Maximum booking timestamp. Promotion is valid only if booking is made before this time.

**Format**: Full DateTime (ISO 8601)
**Example**: `"2024-12-31T23:59:59Z"`

### 6. `show_time_from` (DateTime?)
**Purpose**: Minimum show time. Promotion is valid only for shows scheduled after this time.

**Format**: Full DateTime (ISO 8601)
**Example**: `"2024-06-15T10:00:00Z"`

### 7. `show_time_until` (DateTime?)
**Purpose**: Maximum show time. Promotion is valid only for shows scheduled before this time.

**Format**: Full DateTime (ISO 8601)
**Example**: `"2024-12-31T22:00:00Z"`

## Usage Examples

### Example 1: Weekend Morning Promotion

**Scenario**: 10% discount valid only on weekends (Saturday & Sunday) between 9 AM and 12 PM.

```typescript
const promotion = await prisma.promotion.create({
  data: {
    code: "WEEKEND_MORNING",
    name: "Weekend Morning Special",
    discount_type: "PERCENTAGE",
    discount_value: 10,
    day_of_week: ["SAT", "SUN"],           // Weekends only
    time_of_day_start: "09:00",            // From 9 AM
    time_of_day_end: "12:00",              // Until 12 PM
    start_date: new Date("2024-06-01"),
    end_date: new Date("2024-12-31"),
    active: true
  }
});
```

### Example 2: Early Bird Booking Promotion

**Scenario**: 15% discount for bookings made at least 7 days before the show.

```typescript
const promotion = await prisma.promotion.create({
  data: {
    code: "EARLY_BIRD",
    name: "Early Bird Discount",
    discount_type: "PERCENTAGE",
    discount_value: 15,
    booking_time_until: new Date("2024-12-31T23:59:59Z"), // Book before year end
    start_date: new Date("2024-01-01"),
    end_date: new Date("2024-12-31"),
    active: true
  }
});
```

### Example 3: Weekday Afternoon Promotion

**Scenario**: 20% discount on weekdays (Mon-Fri) between 2 PM and 6 PM.

```typescript
const promotion = await prisma.promotion.create({
  data: {
    code: "WEEKDAY_AFTERNOON",
    name: "Weekday Afternoon Special",
    discount_type: "PERCENTAGE",
    discount_value: 20,
    day_of_week: ["MON", "TUE", "WED", "THU", "FRI"], // Weekdays
    time_of_day_start: "14:00",                        // 2 PM
    time_of_day_end: "18:00",                          // 6 PM
    start_date: new Date("2024-06-01"),
    end_date: new Date("2024-12-31"),
    active: true
  }
});
```

### Example 4: Holiday Season Show Promotion

**Scenario**: Flat ₹100 discount for shows scheduled between Dec 20, 2024 and Jan 5, 2025.

```typescript
const promotion = await prisma.promotion.create({
  data: {
    code: "HOLIDAY_SHOWS",
    name: "Holiday Season Special",
    discount_type: "FLAT",
    discount_value: 100,
    show_time_from: new Date("2024-12-20T00:00:00Z"),  // Shows from Dec 20
    show_time_until: new Date("2025-01-05T23:59:59Z"), // Shows until Jan 5
    start_date: new Date("2024-11-01"),
    end_date: new Date("2025-01-05"),
    active: true
  }
});
```

### Example 5: Combined Time Restrictions

**Scenario**: 25% discount on weekend evenings (Sat-Sun, 6 PM-10 PM) for bookings made in November for shows in December.

```typescript
const promotion = await prisma.promotion.create({
  data: {
    code: "WEEKEND_EVE_DEC",
    name: "Weekend Evening December Special",
    discount_type: "PERCENTAGE",
    discount_value: 25,
    day_of_week: ["SAT", "SUN"],                       // Weekends
    time_of_day_start: "18:00",                         // 6 PM
    time_of_day_end: "22:00",                           // 10 PM
    booking_time_from: new Date("2024-11-01T00:00:00Z"), // Book in November
    booking_time_until: new Date("2024-11-30T23:59:59Z"),
    show_time_from: new Date("2024-12-01T00:00:00Z"),   // Shows in December
    show_time_until: new Date("2024-12-31T23:59:59Z"),
    start_date: new Date("2024-11-01"),
    end_date: new Date("2024-12-31"),
    active: true
  }
});
```

## Validation Logic

### Check if Promotion is Valid for Current Booking

```typescript
/**
 * Validate if a promotion is applicable based on time rules
 * @param promotion - Promotion object
 * @param bookingTime - When the booking is being made (DateTime)
 * @param showTime - When the show is scheduled (DateTime)
 * @returns boolean
 */
function isPromotionValid(
  promotion: any,
  bookingTime: Date,
  showTime: Date
): boolean {
  const now = new Date();
  const currentDay = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()];
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  // Check date range
  if (promotion.start_date > now || promotion.end_date < now) {
    return false;
  }

  // Check day of week
  if (promotion.day_of_week && Array.isArray(promotion.day_of_week)) {
    if (!promotion.day_of_week.includes(currentDay)) {
      return false;
    }
  }

  // Check time of day
  if (promotion.time_of_day_start && promotion.time_of_day_end) {
    if (currentTime < promotion.time_of_day_start || currentTime > promotion.time_of_day_end) {
      return false;
    }
  }

  // Check booking time window
  if (promotion.booking_time_from && bookingTime < promotion.booking_time_from) {
    return false;
  }
  if (promotion.booking_time_until && bookingTime > promotion.booking_time_until) {
    return false;
  }

  // Check show time window
  if (promotion.show_time_from && showTime < promotion.show_time_from) {
    return false;
  }
  if (promotion.show_time_until && showTime > promotion.show_time_until) {
    return false;
  }

  return true;
}
```

### Query Eligible Promotions

```typescript
/**
 * Get all promotions valid for a given booking and show time
 * @param bookingTime - When booking is made
 * @param showTime - When show is scheduled
 * @returns Array of eligible promotions
 */
async function getEligiblePromotions(
  bookingTime: Date,
  showTime: Date
): Promise<any[]> {
  const currentDay = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][new Date().getDay()];
  const currentTime = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;

  const promotions = await prisma.promotion.findMany({
    where: {
      active: true,
      is_deleted: false,
      start_date: { lte: new Date() },
      end_date: { gte: new Date() },
      OR: [
        { day_of_week: null },
        { day_of_week: { array_contains: [currentDay] } }
      ]
    }
  });

  // Filter by time rules (client-side filtering for complex logic)
  return promotions.filter(promo => {
    // Check time of day
    if (promo.time_of_day_start && promo.time_of_day_end) {
      if (currentTime < promo.time_of_day_start || currentTime > promo.time_of_day_end) {
        return false;
      }
    }

    // Check booking time
    if (promo.booking_time_from && bookingTime < promo.booking_time_from) {
      return false;
    }
    if (promo.booking_time_until && bookingTime > promo.booking_time_until) {
      return false;
    }

    // Check show time
    if (promo.show_time_from && showTime < promo.show_time_from) {
      return false;
    }
    if (promo.show_time_until && showTime > promo.show_time_until) {
      return false;
    }

    return true;
  });
}
```

## Common Patterns

### Pattern 1: Happy Hours
```json
{
  "day_of_week": ["MON", "TUE", "WED", "THU", "FRI"],
  "time_of_day_start": "17:00",
  "time_of_day_end": "20:00"
}
```

### Pattern 2: Morning Specials
```json
{
  "day_of_week": ["SAT", "SUN"],
  "time_of_day_start": "09:00",
  "time_of_day_end": "12:00"
}
```

### Pattern 3: Last-Minute Deals
```json
{
  "booking_time_from": null,
  "booking_time_until": "2024-12-25T23:59:59Z",
  "show_time_from": "2024-12-26T00:00:00Z",
  "show_time_until": "2024-12-31T23:59:59Z"
}
```

### Pattern 4: Advance Booking Rewards
```json
{
  "booking_time_from": "2024-11-01T00:00:00Z",
  "booking_time_until": "2024-11-30T23:59:59Z",
  "show_time_from": "2024-12-01T00:00:00Z"
}
```

## Implementation Notes

1. **Day of Week Format**: Store as JSON array: `["MON", "TUE", "WED"]`
2. **Time Format**: Always use "HH:MM" format (24-hour)
3. **DateTime Format**: Use ISO 8601 format for DateTime fields
4. **Null Handling**: `null` values mean "no restriction" for that field
5. **Timezone**: Consider timezone handling in your application logic
6. **Midnight Spanning**: Handle promotions that span midnight (e.g., 22:00 to 02:00) separately

## Edge Cases

### Midnight Spanning (e.g., 22:00 to 02:00)
```typescript
function isTimeOfDayValid(start: string, end: string, current: string): boolean {
  if (start > end) {
    // Spans midnight
    return current >= start || current <= end;
  } else {
    // Normal range
    return current >= start && current <= end;
  }
}
```

### Multiple Day Restrictions
The `day_of_week` field supports multiple days. If you need "all days except X", store all days except the excluded ones.

### Timezone Considerations
Always store times in UTC or include timezone information in your application logic.

