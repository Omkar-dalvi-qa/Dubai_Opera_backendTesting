# Ticket Type Rules JSON Format (`rules_json`)

The `rules_json` field in the `ticket_type` model stores custom business rules and constraints for each ticket type. This document defines the standard structure and provides comprehensive examples.

## Standard Structure

```json
{
  "refund": {
    "allowed": boolean,
    "conditions": {
      "max_hours_before_event": number,
      "max_hours_after_purchase": number,
      "refund_percentage": number,
      "fee_percentage": number,
      "blackout_periods": array
    },
    "restrictions": array
  },
  "transfer": {
    "allowed": boolean,
    "max_transfers": number,
    "transfer_fee": number,
    "transfer_fee_type": "fixed|percentage",
    "conditions": object
  },
  "reschedule": {
    "allowed": boolean,
    "max_reschedules": number,
    "reschedule_fee": number,
    "advance_notice_hours": number,
    "allowed_date_ranges": array
  },
  "age_restrictions": {
    "min_age": number,
    "max_age": number,
    "child_age_limit": number,
    "senior_age_limit": number,
    "require_id_proof": boolean
  },
  "quantity_limits": {
    "min_per_transaction": number,
    "max_per_transaction": number,
    "max_per_user": number,
    "max_per_event": number,
    "group_discount_threshold": number
  },
  "validity": {
    "valid_from_hours_before": number,
    "valid_until_hours_after": number,
    "valid_on_days": array,
    "blackout_dates": array
  },
  "access_control": {
    "require_reservation": boolean,
    "allow_walk_in": boolean,
    "priority_access": boolean,
    "vip_access": boolean,
    "special_requirements": array
  },
  "pricing": {
    "dynamic_pricing": boolean,
    "early_bird_discount": object,
    "group_discounts": array,
    "member_discount": object
  },
  "terms": {
    "cancellation_policy": string,
    "terms_and_conditions": string,
    "refund_policy": string,
    "special_notes": string
  }
}
```

## Example 1: Standard Adult Ticket (Basic Rules)

```json
{
  "refund": {
    "allowed": true,
    "conditions": {
      "max_hours_before_event": 24,
      "max_hours_after_purchase": 72,
      "refund_percentage": 90,
      "fee_percentage": 10,
      "blackout_periods": []
    },
    "restrictions": []
  },
  "transfer": {
    "allowed": true,
    "max_transfers": 1,
    "transfer_fee": 50,
    "transfer_fee_type": "fixed",
    "conditions": {
      "require_notification": true,
      "advance_notice_hours": 2
    }
  },
  "reschedule": {
    "allowed": true,
    "max_reschedules": 2,
    "reschedule_fee": 100,
    "advance_notice_hours": 24,
    "allowed_date_ranges": []
  },
  "age_restrictions": {
    "min_age": null,
    "max_age": null,
    "child_age_limit": null,
    "senior_age_limit": null,
    "require_id_proof": false
  },
  "quantity_limits": {
    "min_per_transaction": 1,
    "max_per_transaction": 10,
    "max_per_user": 20,
    "max_per_event": null,
    "group_discount_threshold": 5
  },
  "validity": {
    "valid_from_hours_before": 2,
    "valid_until_hours_after": 24,
    "valid_on_days": ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
    "blackout_dates": []
  },
  "access_control": {
    "require_reservation": false,
    "allow_walk_in": true,
    "priority_access": false,
    "vip_access": false,
    "special_requirements": []
  },
  "pricing": {
    "dynamic_pricing": false,
    "early_bird_discount": null,
    "group_discounts": [
      {
        "min_quantity": 5,
        "discount_percentage": 5
      },
      {
        "min_quantity": 10,
        "discount_percentage": 10
      }
    ],
    "member_discount": null
  },
  "terms": {
    "cancellation_policy": "Cancellation allowed up to 24 hours before event with 90% refund",
    "terms_and_conditions": "Standard terms apply",
    "refund_policy": "Refund processing takes 5-7 business days",
    "special_notes": "Please arrive 15 minutes before event start time"
  }
}
```

## Example 2: Child Ticket (Age Restrictions)

```json
{
  "refund": {
    "allowed": true,
    "conditions": {
      "max_hours_before_event": 48,
      "max_hours_after_purchase": 168,
      "refund_percentage": 100,
      "fee_percentage": 0,
      "blackout_periods": []
    },
    "restrictions": []
  },
  "transfer": {
    "allowed": false,
    "max_transfers": 0,
    "transfer_fee": 0,
    "transfer_fee_type": "fixed",
    "conditions": {}
  },
  "reschedule": {
    "allowed": true,
    "max_reschedules": 3,
    "reschedule_fee": 0,
    "advance_notice_hours": 12,
    "allowed_date_ranges": []
  },
  "age_restrictions": {
    "min_age": 2,
    "max_age": 12,
    "child_age_limit": 12,
    "senior_age_limit": null,
    "require_id_proof": true
  },
  "quantity_limits": {
    "min_per_transaction": 1,
    "max_per_transaction": 4,
    "max_per_user": 10,
    "max_per_event": null,
    "group_discount_threshold": null
  },
  "validity": {
    "valid_from_hours_before": 2,
    "valid_until_hours_after": 24,
    "valid_on_days": ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
    "blackout_dates": []
  },
  "access_control": {
    "require_reservation": false,
    "allow_walk_in": true,
    "priority_access": false,
    "vip_access": false,
    "special_requirements": [
      "Must be accompanied by an adult",
      "Child ID or birth certificate required"
    ]
  },
  "pricing": {
    "dynamic_pricing": false,
    "early_bird_discount": null,
    "group_discounts": [],
    "member_discount": null
  },
  "terms": {
    "cancellation_policy": "Full refund available up to 48 hours before event",
    "terms_and_conditions": "Child must be between 2-12 years. Adult supervision required.",
    "refund_policy": "Full refund processing takes 3-5 business days",
    "special_notes": "Please bring valid ID proof for age verification"
  }
}
```

## Example 3: VIP Ticket (Premium Access)

```json
{
  "refund": {
    "allowed": true,
    "conditions": {
      "max_hours_before_event": 72,
      "max_hours_after_purchase": 168,
      "refund_percentage": 95,
      "fee_percentage": 5,
      "blackout_periods": []
    },
    "restrictions": []
  },
  "transfer": {
    "allowed": true,
    "max_transfers": 2,
    "transfer_fee": 0,
    "transfer_fee_type": "fixed",
    "conditions": {
      "require_notification": true,
      "advance_notice_hours": 4
    }
  },
  "reschedule": {
    "allowed": true,
    "max_reschedules": 3,
    "reschedule_fee": 0,
    "advance_notice_hours": 48,
    "allowed_date_ranges": []
  },
  "age_restrictions": {
    "min_age": 18,
    "max_age": null,
    "child_age_limit": null,
    "senior_age_limit": null,
    "require_id_proof": true
  },
  "quantity_limits": {
    "min_per_transaction": 1,
    "max_per_transaction": 4,
    "max_per_user": 8,
    "max_per_event": 50,
    "group_discount_threshold": null
  },
  "validity": {
    "valid_from_hours_before": 4,
    "valid_until_hours_after": 48,
    "valid_on_days": ["FRI", "SAT", "SUN"],
    "blackout_dates": []
  },
  "access_control": {
    "require_reservation": true,
    "allow_walk_in": false,
    "priority_access": true,
    "vip_access": true,
    "special_requirements": [
      "VIP lounge access",
      "Priority entry",
      "Complimentary refreshments"
    ]
  },
  "pricing": {
    "dynamic_pricing": true,
    "early_bird_discount": {
      "enabled": true,
      "discount_percentage": 15,
      "valid_until_days_before": 30
    },
    "group_discounts": [],
    "member_discount": {
      "enabled": true,
      "discount_percentage": 10
    }
  },
  "terms": {
    "cancellation_policy": "VIP tickets can be cancelled up to 72 hours before event with 95% refund",
    "terms_and_conditions": "VIP access includes premium seating and lounge access",
    "refund_policy": "Refund processing takes 5-7 business days",
    "special_notes": "VIP entry opens 1 hour before general admission"
  }
}
```

## Example 4: Non-Refundable Event Ticket

```json
{
  "refund": {
    "allowed": false,
    "conditions": {
      "max_hours_before_event": 0,
      "max_hours_after_purchase": 0,
      "refund_percentage": 0,
      "fee_percentage": 0,
      "blackout_periods": []
    },
    "restrictions": [
      "No refunds under any circumstances",
      "Ticket transfer only available"
    ]
  },
  "transfer": {
    "allowed": true,
    "max_transfers": 2,
    "transfer_fee": 100,
    "transfer_fee_type": "fixed",
    "conditions": {
      "require_notification": true,
      "advance_notice_hours": 24
    }
  },
  "reschedule": {
    "allowed": false,
    "max_reschedules": 0,
    "reschedule_fee": 0,
    "advance_notice_hours": 0,
    "allowed_date_ranges": []
  },
  "age_restrictions": {
    "min_age": null,
    "max_age": null,
    "child_age_limit": null,
    "senior_age_limit": null,
    "require_id_proof": false
  },
  "quantity_limits": {
    "min_per_transaction": 1,
    "max_per_transaction": 8,
    "max_per_user": 16,
    "max_per_event": null,
    "group_discount_threshold": 5
  },
  "validity": {
    "valid_from_hours_before": 1,
    "valid_until_hours_after": 6,
    "valid_on_days": ["SAT", "SUN"],
    "blackout_dates": []
  },
  "access_control": {
    "require_reservation": true,
    "allow_walk_in": false,
    "priority_access": false,
    "vip_access": false,
    "special_requirements": []
  },
  "pricing": {
    "dynamic_pricing": false,
    "early_bird_discount": {
      "enabled": true,
      "discount_percentage": 20,
      "valid_until_days_before": 60
    },
    "group_discounts": [
      {
        "min_quantity": 5,
        "discount_percentage": 10
      }
    ],
    "member_discount": null
  },
  "terms": {
    "cancellation_policy": "This ticket is non-refundable. Transfer to another person allowed with fee.",
    "terms_and_conditions": "Once purchased, this ticket cannot be refunded. Please review before purchase.",
    "refund_policy": "N/A - Non-refundable ticket",
    "special_notes": "Ticket transfer available with processing fee of ₹100"
  }
}
```

## Example 5: Season Pass (Multi-Entry)

```json
{
  "refund": {
    "allowed": true,
    "conditions": {
      "max_hours_before_event": 168,
      "max_hours_after_purchase": 720,
      "refund_percentage": 80,
      "fee_percentage": 20,
      "blackout_periods": [
        "Holiday seasons",
        "Special events"
      ]
    },
    "restrictions": []
  },
  "transfer": {
    "allowed": true,
    "max_transfers": 1,
    "transfer_fee": 500,
    "transfer_fee_type": "fixed",
    "conditions": {
      "require_notification": true,
      "advance_notice_hours": 48
    }
  },
  "reschedule": {
    "allowed": false,
    "max_reschedules": 0,
    "reschedule_fee": 0,
    "advance_notice_hours": 0,
    "allowed_date_ranges": []
  },
  "age_restrictions": {
    "min_age": null,
    "max_age": null,
    "child_age_limit": null,
    "senior_age_limit": null,
    "require_id_proof": true
  },
  "quantity_limits": {
    "min_per_transaction": 1,
    "max_per_transaction": 5,
    "max_per_user": 10,
    "max_per_event": null,
    "group_discount_threshold": null
  },
  "validity": {
    "valid_from_hours_before": 0,
    "valid_until_hours_after": 8760,
    "valid_on_days": ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
    "blackout_dates": [
      "2024-12-25",
      "2025-01-01",
      "2025-04-14"
    ]
  },
  "access_control": {
    "require_reservation": false,
    "allow_walk_in": true,
    "priority_access": false,
    "vip_access": false,
    "special_requirements": [
      "Photo ID required",
      "Season pass card must be presented"
    ]
  },
  "pricing": {
    "dynamic_pricing": false,
    "early_bird_discount": null,
    "group_discounts": [],
    "member_discount": {
      "enabled": true,
      "discount_percentage": 15
    }
  },
  "terms": {
    "cancellation_policy": "Season passes can be cancelled within 30 days of purchase with 80% refund",
    "terms_and_conditions": "Valid for entire season. Subject to blackout dates. Non-transferable after first use.",
    "refund_policy": "Refund processing takes 10-14 business days",
    "special_notes": "Season pass holders enjoy priority booking for special events"
  }
}
```

## Example 6: Group Booking (Special Rules)

```json
{
  "refund": {
    "allowed": true,
    "conditions": {
      "max_hours_before_event": 168,
      "max_hours_after_purchase": 336,
      "refund_percentage": 85,
      "fee_percentage": 15,
      "blackout_periods": []
    },
    "restrictions": []
  },
  "transfer": {
    "allowed": false,
    "max_transfers": 0,
    "transfer_fee": 0,
    "transfer_fee_type": "fixed",
    "conditions": {}
  },
  "reschedule": {
    "allowed": true,
    "max_reschedules": 1,
    "reschedule_fee": 200,
    "advance_notice_hours": 168,
    "allowed_date_ranges": []
  },
  "age_restrictions": {
    "min_age": null,
    "max_age": null,
    "child_age_limit": null,
    "senior_age_limit": null,
    "require_id_proof": false
  },
  "quantity_limits": {
    "min_per_transaction": 10,
    "max_per_transaction": 100,
    "max_per_user": null,
    "max_per_event": 500,
    "group_discount_threshold": 10
  },
  "validity": {
    "valid_from_hours_before": 24,
    "valid_until_hours_after": 48,
    "valid_on_days": ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
    "blackout_dates": []
  },
  "access_control": {
    "require_reservation": true,
    "allow_walk_in": false,
    "priority_access": false,
    "vip_access": false,
    "special_requirements": [
      "Minimum 10 tickets required",
      "Group coordinator contact required",
      "Advance booking mandatory"
    ]
  },
  "pricing": {
    "dynamic_pricing": false,
    "early_bird_discount": null,
    "group_discounts": [
      {
        "min_quantity": 10,
        "discount_percentage": 10
      },
      {
        "min_quantity": 25,
        "discount_percentage": 15
      },
      {
        "min_quantity": 50,
        "discount_percentage": 20
      }
    ],
    "member_discount": null
  },
  "terms": {
    "cancellation_policy": "Group bookings can be cancelled up to 7 days before event with 85% refund",
    "terms_and_conditions": "Minimum 10 tickets required. Full payment required at booking.",
    "refund_policy": "Refund processing takes 7-10 business days",
    "special_notes": "Group bookings include dedicated coordinator support"
  }
}
```

## Field Descriptions

### Refund Rules
- **allowed**: Boolean indicating if refunds are permitted
- **max_hours_before_event**: Latest time before event that refund is allowed
- **max_hours_after_purchase**: Maximum time after purchase to request refund
- **refund_percentage**: Percentage of ticket price refunded
- **fee_percentage**: Percentage deducted as cancellation fee
- **blackout_periods**: Array of periods where refunds are not allowed

### Transfer Rules
- **allowed**: Whether ticket can be transferred to another person
- **max_transfers**: Maximum number of times ticket can be transferred
- **transfer_fee**: Fee charged for transfer
- **transfer_fee_type**: "fixed" or "percentage"
- **conditions**: Additional conditions for transfer

### Reschedule Rules
- **allowed**: Whether ticket can be rescheduled
- **max_reschedules**: Maximum number of reschedules allowed
- **reschedule_fee**: Fee charged for rescheduling
- **advance_notice_hours**: Minimum notice required for rescheduling
- **allowed_date_ranges**: Date ranges when rescheduling is allowed

### Age Restrictions
- **min_age**: Minimum age required
- **max_age**: Maximum age allowed
- **child_age_limit**: Age cutoff for child pricing
- **senior_age_limit**: Age cutoff for senior pricing
- **require_id_proof**: Whether ID proof is mandatory

### Quantity Limits
- **min_per_transaction**: Minimum tickets per purchase
- **max_per_transaction**: Maximum tickets per purchase
- **max_per_user**: Maximum tickets per user
- **max_per_event**: Maximum tickets for entire event
- **group_discount_threshold**: Minimum quantity for group discount

### Validity Rules
- **valid_from_hours_before**: Hours before event ticket becomes valid
- **valid_until_hours_after**: Hours after event ticket remains valid
- **valid_on_days**: Array of valid days (e.g., ["MON", "TUE"])
- **blackout_dates**: Array of dates when ticket is not valid

### Access Control
- **require_reservation**: Whether advance reservation is required
- **allow_walk_in**: Whether walk-in purchases are allowed
- **priority_access**: Whether ticket includes priority access
- **vip_access**: Whether ticket includes VIP access
- **special_requirements**: Array of special requirements

### Pricing Rules
- **dynamic_pricing**: Whether price changes based on demand
- **early_bird_discount**: Early booking discount configuration
- **group_discounts**: Array of group discount tiers
- **member_discount**: Member discount configuration

### Terms & Conditions
- **cancellation_policy**: Text describing cancellation policy
- **terms_and_conditions**: General terms and conditions
- **refund_policy**: Text describing refund processing
- **special_notes**: Additional important notes

## Implementation Notes

1. **Validation**: Always validate the JSON structure before saving
2. **Defaults**: Use sensible defaults for optional fields
3. **Null Values**: Use `null` for non-applicable rules (e.g., age restrictions for adult tickets)
4. **Arrays**: Empty arrays `[]` indicate no restrictions
5. **Dates**: Use ISO 8601 format for date strings (YYYY-MM-DD)
6. **Days**: Use uppercase 3-letter abbreviations (MON, TUE, WED, etc.)

## Common Day Abbreviations
- MON, TUE, WED, THU, FRI, SAT, SUN
- WEEKDAY (Monday-Friday)
- WEEKEND (Saturday-Sunday)

