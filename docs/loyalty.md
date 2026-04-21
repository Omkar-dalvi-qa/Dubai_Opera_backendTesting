Loyalty Management Module

A complete loyalty system designed for a ticketing and commerce platform.
This module enables earning, redeeming, and managing loyalty points, tiers, and redemption rules for customers.

📘 Overview

This loyalty system supports:

✔ Points earning

Based on:

Spending amount

Tier multiplier (Bronze, Silver, Gold, etc.)

Rules such as first-time-user bonus

Validity periods (campaigns)

✔ Tier management

Tiers are based on lifetime points:

Bronze → Silver → Gold → Platinum
Each tier can modify earn rates and redemption limits.

✔ Points redemption

Define flexible redemption rules:

Point value in currency

Minimum and maximum redeem points

Daily / weekly / monthly / yearly caps

✔ Ledger tracking

Every transaction (earn, redeem, adjust, expire) is stored with full audit history.

✔ Manual adjustment

Admins can add/deduct points with reasons.

✔ Expiry

Points can expire individually based on ledger entries.

🧱 Data Model Summary
customer → loyalty_member → loyalty_point_ledger → transaction_master
                           → loyalty_manual_adjustment

loyalty_tier ← loyalty_member
loyalty_tier ← loyalty_earn_rule

loyalty_redemption_rule (global)

📂 Model-by-Model Explanation
1️⃣ loyalty_member

Represents the customer’s loyalty profile.

model loyalty_member {
  id           String   @id @default(uuid())
  customer_id  Int      @unique
  total_points Int      @default(0)
  tier_id      String?
  updated_at   DateTime @updatedAt
  created_at   DateTime @default(now())

  tier                     loyalty_tier?               @relation(fields: [tier_id], references: [id])
  customer                 customer                    @relation(fields: [customer_id], references: [id])
  point_ledger             loyalty_point_ledger[]
  loyaltyManualAdjustments loyalty_manual_adjustment[]
}

Purpose:

Stores current points.

Stores current tier.

Links customer to loyalty system.

Tracks point history via ledger.

Key Notes:

total_points is updated after every earn/redeem.

Tier updates automatically when points cross thresholds.

2️⃣ loyalty_tier

Defines membership tiers like Bronze, Silver, Gold, Platinum.

model loyalty_tier {
  id              String   @id @default(uuid())
  name            String   @unique
  min_points      Int
  max_points      Int
  earn_multiplier Decimal  @default(1.0)
  redemption_cap  Decimal?
  perks_json      Json?
  is_active       Boolean  @default(true)
  created_at      DateTime @default(now())
  updated_at      DateTime @updatedAt

  loyalty_members  loyalty_member[]
  loyaltyEarnRules loyalty_earn_rule[]
}

Tier Logic:
Tier	Points Range	Earn Multiplier
Bronze	0–5000	1.0x
Silver	5001–10000	1.5x
Gold	10001–20000	2.0x

Multiplier affects points earned:

points = base_points × multiplier


perks_json can hold:

Free upgrades

Birthday promotions

Fast-lane access

Custom UI badges

3️⃣ loyalty_earn_rule

Defines how much money earns how many points.

model loyalty_earn_rule {
  id                 String    @id @default(uuid())
  name               String
  min_spend_amount   Decimal   @default(0)
  spend_per_point    Decimal
  base_points        Int
  is_first_time_only Boolean   @default(false)
  tier_id            String?
  valid_from         DateTime?
  valid_until        DateTime?
  is_active          Boolean   @default(true)
  created_at         DateTime  @default(now())
  updated_at         DateTime  @updatedAt

  tier loyalty_tier? @relation(fields: [tier_id], references: [id])
}

Examples:

Default rule:
₹200 = 2 points

Gold member rule:
₹200 = 4 points (multiplier)

First-time-only bonus:
₹200 = 6 points

Earn Formula:

if spend >= min_spend_amount:
    points = floor(spend / spend_per_point) × base_points
    if member has tier multiplier:
        points *= tier_multiplier

4️⃣ loyalty_redemption_rule

Controls how points convert to currency.

model loyalty_redemption_rule {
  id                 String   @id @default(uuid())
  name               String
  point_value_in_inr Decimal
  min_redeem_points  Int?
  max_redeem_points  Int?
  daily_cap_points   Int?
  weekly_cap_points  Int?
  monthly_cap_points Int?
  yearly_cap_points  Int?
  is_active          Boolean  @default(true)
  created_at         DateTime @default(now())
  updated_at         DateTime @updatedAt
}

Redemption Example:
1 point = ₹0.25
Min redeem: 100 points
Max redeem: 2000 per transaction
Daily cap: 5000 points


Money Formula:

money = redeem_points × point_value_in_inr

5️⃣ loyalty_point_ledger

Tracks every point event.

model loyalty_point_ledger {
  id             String           @id @default(uuid())
  member_id      String
  transaction_id String?
  points         Int
  type           LoyaltyPointType
  description    String?
  expires_at     DateTime?
  created_at     DateTime         @default(now())
  updated_at     DateTime         @updatedAt

  member      loyalty_member      @relation(fields: [member_id], references: [id])
  transaction transaction_master? @relation(fields: [transaction_id], references: [id])
}

Types:
EARN
REDEEM
ADJUST_ADD
ADJUST_DEDUCT
EXPIRED

Purpose:

Full audit history.

Supports expiring individual point batches.

Helps track campaign performance.

6️⃣ loyalty_manual_adjustment

Manual admin operations for correction or campaigns.

model loyalty_manual_adjustment {
  id         String   @id @default(uuid())
  member_id  String
  admin_id   String
  points     Int
  reason     String
  created_at DateTime @default(now())

  member loyalty_member @relation(fields: [member_id], references: [id])
  admin  users          @relation(fields: [admin_id], references: [id])
}


Used for:

Compensation for customer service issues.

Manual bonus points (festive/seasonal).

Removing points for misuse.

🎛️ LoyaltyPointType Enum
enum LoyaltyPointType {
  EARN
  REDEEM
  ADJUST_ADD
  ADJUST_DEDUCT
  EXPIRED
}

⚙️ Loyalty Tier Upgrade/Down Logic
When total points change:
if total_points >= tier.min_points AND total_points <= tier.max_points:
    assign that tier


Tier changes are triggered on:

earning points

redeeming points

adjustments

📈 Points Expiry Logic

Each ledger row stores expires_at.

Recommended policy:

Earned points expire after 365 days.

Bonus points can have shorter expiry.

At expiry job:

if expires_at < now() and ledger.type = EARN:
    create EXPIRED entry (negative points)
    update total_points

🔄 Points Earn Example (Full Flow)

Customer purchases a ticket worth ₹850

Base earn rule: ₹200 = 2 points

Calculation:

850 / 200 = 4 (floor)
4 × 2 = 8 points


If tier multiplier = 1.5x

8 × 1.5 = 12 points


Ledger entry created

loyalty_member.total_points += 12

Tier updated if crossed threshold

💱 Redemption Example (Full Flow)

User chooses to redeem 400 points
Rule:

1 point = ₹0.25

Min: 100

Max: 2000

Money value:

400 × 0.25 = ₹100


Ledger entry:

type = REDEEM

points = -400

Total points decreased accordingly.