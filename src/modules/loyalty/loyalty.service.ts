import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  CreateTierPayload,
  UpdateTierPayload,
  CreateEarnRulePayload,
  UpdateEarnRulePayload,
  CreateRedemptionRulePayload,
  UpdateRedemptionRulePayload,
  AdjustPointsPayload,
  MembersQuery,
  PointLedgerQuery,
} from './loyalty.types';
import { LoyaltyPointType } from '@prisma/client';

export class LoyaltyService {
  // ============================================
  // DASHBOARD METHODS
  // ============================================

  async getLoyaltyMetrics(startDate?: Date, endDate?: Date) {
    const whereClause: any = {};
    if (startDate || endDate) {
      whereClause.created_at = {};
      if (startDate) whereClause.created_at.gte = startDate;
      if (endDate) whereClause.created_at.lte = endDate;
    }

    const [
      totalMembers,
      activeTiers,
      totalPointsEarned,
      totalPointsRedeemed,
      totalEarnRules,
      totalRedemptionRules,
    ] = await Promise.all([
      prisma.loyalty_member.count(),
      prisma.loyalty_tier.count({ where: { is_active: true } }),
      prisma.loyalty_point_ledger.aggregate({
        where: {
          ...whereClause,
          type: 'EARN',
          points: { gt: 0 },
        },
        _sum: { points: true },
      }),
      prisma.loyalty_point_ledger.aggregate({
        where: {
          ...whereClause,
          type: 'REDEEM',
          points: { lt: 0 },
        },
        _sum: { points: true },
      }),
      prisma.loyalty_earn_rule.count({ where: { is_active: true } }),
      prisma.loyalty_redemption_rule.count({ where: { is_active: true } }),
    ]);

    const totalPoints = await prisma.loyalty_member.aggregate({
      _sum: { total_points: true },
    });

    return {
      total_members: totalMembers,
      active_tiers: activeTiers,
      total_points_earned: totalPointsEarned._sum.points || 0,
      total_points_redeemed: Math.abs(totalPointsRedeemed._sum.points || 0),
      total_points_outstanding: totalPoints._sum.total_points || 0,
      active_earn_rules: totalEarnRules,
      active_redemption_rules: totalRedemptionRules,
    };
  }

  async getRecentActivity(limit: number = 10) {
    const activities = await prisma.loyalty_point_ledger.findMany({
      take: limit,
      orderBy: { created_at: 'desc' },
      include: {
        member: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
            tier: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        transaction: {
          select: {
            id: true,
          },
        },
      },
    });

    return activities.map((activity) => ({
      id: activity.id,
      member_id: activity.member_id,
      member_name: activity.member.customer.name,
      member_email: activity.member.customer.email,
      points: activity.points,
      type: activity.type,
      description: activity.description,
      transaction_id: activity.transaction_id,
      transaction_number: null, // Transaction number not available in schema
      created_at: activity.created_at,
    }));
  }

  // ============================================
  // TIER METHODS
  // ============================================

  async getAllTiers() {
    const tiers = await prisma.loyalty_tier.findMany({
      orderBy: { min_points: 'asc' },
      include: {
        _count: {
          select: {
            loyalty_members: true,
            loyaltyEarnRules: true,
          },
        },
      },
    });

    return tiers.map((tier) => ({
      id: tier.id,
      name: tier.name,
      min_points: tier.min_points,
      max_points: tier.max_points,
      multiplier: Number(tier.earn_multiplier),
      redemption_cap: tier.redemption_cap ? Number(tier.redemption_cap) : null,
      perks_json: tier.perks_json,
      is_active: tier.is_active,
      member_count: tier._count.loyalty_members,
      earn_rule_count: tier._count.loyaltyEarnRules,
      created_at: tier.created_at,
      updated_at: tier.updated_at,
    }));
  }

  async getTierById(id: string) {
    if (id === 'new') {
      return null;
    }

    const tier = await prisma.loyalty_tier.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            loyalty_members: true,
            loyaltyEarnRules: true,
          },
        },
      },
    });

    if (!tier) {
      throw new Error('Tier not found');
    }

    return {
      id: tier.id,
      name: tier.name,
      min_points: tier.min_points,
      max_points: tier.max_points,
      multiplier: Number(tier.earn_multiplier),
      redemption_cap: tier.redemption_cap ? Number(tier.redemption_cap) : null,
      perks_json: tier.perks_json,
      is_active: tier.is_active,
      member_count: tier._count.loyalty_members,
      earn_rule_count: tier._count.loyaltyEarnRules,
      created_at: tier.created_at,
      updated_at: tier.updated_at,
    };
  }

  async createTier(payload: CreateTierPayload) {
    // Check if tier name already exists
    const existingTier = await prisma.loyalty_tier.findUnique({
      where: { name: payload.name },
    });

    if (existingTier) {
      throw new Error('Tier with this name already exists');
    }

    // Validate point ranges
    if (payload.max_points !== null && payload.max_points !== undefined) {
      if (payload.max_points <= payload.min_points) {
        throw new Error('max_points must be greater than min_points');
      }
    }

    const tier = await prisma.loyalty_tier.create({
      data: {
        name: payload.name,
        min_points: payload.min_points,
        max_points: payload.max_points ?? 999999999, // Schema requires Int, using large number for "unlimited"
        earn_multiplier: payload.earn_multiplier ?? 1.0,
        redemption_cap: payload.redemption_cap ?? null,
        perks_json: payload.perks_json ? (payload.perks_json as any) : null,
        is_active: payload.is_active ?? true,
      },
    });

    return {
      id: tier.id,
      name: tier.name,
      min_points: tier.min_points,
      max_points: tier.max_points,
      multiplier: Number(tier.earn_multiplier),
      redemption_cap: tier.redemption_cap ? Number(tier.redemption_cap) : null,
      perks_json: tier.perks_json,
      is_active: tier.is_active,
      created_at: tier.created_at,
      updated_at: tier.updated_at,
    };
  }

  async updateTier(id: string, payload: UpdateTierPayload) {
    const existingTier = await prisma.loyalty_tier.findUnique({
      where: { id },
    });

    if (!existingTier) {
      throw new Error('Tier not found');
    }

    // Check if name is being updated and if it conflicts
    if (payload.name && payload.name !== existingTier.name) {
      const nameConflict = await prisma.loyalty_tier.findUnique({
        where: { name: payload.name },
      });
      if (nameConflict) {
        throw new Error('Tier with this name already exists');
      }
    }

    // Validate point ranges
    const minPoints = payload.min_points ?? existingTier.min_points;
    const maxPoints = payload.max_points !== undefined ? payload.max_points : existingTier.max_points;

    if (maxPoints !== null && maxPoints <= minPoints) {
      throw new Error('max_points must be greater than min_points');
    }

    const updateData: any = {};
    if (payload.name) updateData.name = payload.name;
    if (payload.min_points !== undefined) updateData.min_points = payload.min_points;
    if (payload.max_points !== undefined) updateData.max_points = payload.max_points ?? null;
    if (payload.earn_multiplier !== undefined) updateData.earn_multiplier = payload.earn_multiplier;
    if (payload.redemption_cap !== undefined) updateData.redemption_cap = payload.redemption_cap ?? null;
    if (payload.perks_json !== undefined) updateData.perks_json = payload.perks_json ? (payload.perks_json as any) : null;
    if (payload.is_active !== undefined) updateData.is_active = payload.is_active;

    const tier = await prisma.loyalty_tier.update({
      where: { id },
      data: updateData,
    });

    // Reassign members to appropriate tiers based on new ranges
    await this.reassignMembersToTiers();

    return {
      id: tier.id,
      name: tier.name,
      min_points: tier.min_points,
      max_points: tier.max_points,
      multiplier: Number(tier.earn_multiplier),
      redemption_cap: tier.redemption_cap ? Number(tier.redemption_cap) : null,
      perks_json: tier.perks_json,
      is_active: tier.is_active,
      created_at: tier.created_at,
      updated_at: tier.updated_at,
    };
  }

  async deleteTier(id: string) {
    const tier = await prisma.loyalty_tier.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            loyalty_members: true,
          },
        },
      },
    });

    if (!tier) {
      throw new Error('Tier not found');
    }

    if (tier._count.loyalty_members > 0) {
      throw new Error('Cannot delete tier with existing members. Please reassign members first.');
    }

    await prisma.loyalty_tier.delete({
      where: { id },
    });

    return { message: 'Tier deleted successfully' };
  }

  // Helper method to reassign members to appropriate tiers
  private async reassignMembersToTiers() {
    const tiers = await prisma.loyalty_tier.findMany({
      where: { is_active: true },
      orderBy: { min_points: 'desc' }, // Start from highest tier
    });

    const members = await prisma.loyalty_member.findMany({
      include: {
        tier: true,
      },
    });

    for (const member of members) {
      const appropriateTier = tiers.find(
        (tier) =>
          member.total_points >= tier.min_points &&
          (tier.max_points === null || member.total_points <= tier.max_points),
      );

      if (appropriateTier && member.tier_id !== appropriateTier.id) {
        await prisma.loyalty_member.update({
          where: { id: member.id },
          data: { tier_id: appropriateTier.id },
        });
      } else if (!appropriateTier && member.tier_id) {
        // Remove tier if no appropriate tier found
        await prisma.loyalty_member.update({
          where: { id: member.id },
          data: { tier_id: null },
        });
      }
    }
  }

  // ============================================
  // MEMBER METHODS
  // ============================================

  async getAllMembers(query: MembersQuery) {
    const {
      page = 1,
      limit = 10,
      search = '',
      tier_id,
      min_points,
      max_points,
      sortBy = 'created_at',
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;
    const take = limit;

    const where: any = {};

    if (search) {
      where.customer = {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    if (tier_id) {
      where.tier_id = tier_id;
    }

    if (min_points !== undefined) {
      where.total_points = { ...where.total_points, gte: min_points };
    }

    if (max_points !== undefined) {
      where.total_points = { ...where.total_points, lte: max_points };
    }

    const orderBy: any = {};
    if (sortBy === 'total_points') {
      orderBy.total_points = sortOrder;
    } else if (sortBy === 'updated_at') {
      orderBy.updated_at = sortOrder;
    } else {
      orderBy.created_at = sortOrder;
    }

    const [members, total] = await Promise.all([
      prisma.loyalty_member.findMany({
        skip,
        take,
        where,
        orderBy,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          tier: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.loyalty_member.count({ where }),
    ]);

    return {
      members: members.map((member) => ({
        id: member.id,
        customer_id: member.customer_id,
        customer_name: member.customer.name,
        customer_email: member.customer.email,
        customer_phone: member.customer.phone,
        total_points: member.total_points,
        tier_id: member.tier_id,
        tier_name: member.tier?.name,
        created_at: member.created_at,
        updated_at: member.updated_at,
      })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  async getMemberById(id: string) {
    const member = await prisma.loyalty_member.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        tier: {
          select: {
            id: true,
            name: true,
            min_points: true,
            max_points: true,
            earn_multiplier: true,
          },
        },
        point_ledger: {
          take: 50,
          orderBy: { created_at: 'desc' },
          include: {
            transaction: {
              select: {
                id: true,
              },
            },
          },
        },
        loyaltyManualAdjustments: {
          take: 10,
          orderBy: { created_at: 'desc' },
          include: {
            admin: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!member) {
      throw new Error('Member not found');
    }

    return {
      id: member.id,
      customer_id: member.customer_id,
      customer_name: member.customer.name,
      customer_email: member.customer.email,
      customer_phone: member.customer.phone,
      total_points: member.total_points,
      tier_id: member.tier_id,
      tier: member.tier
        ? {
            id: member.tier.id,
            name: member.tier.name,
            min_points: member.tier.min_points,
            max_points: member.tier.max_points,
            multiplier: Number(member.tier.earn_multiplier),
          }
        : null,
      point_ledger: member.point_ledger.map((entry) => ({
        id: entry.id,
        points: entry.points,
        type: entry.type,
        description: entry.description,
        transaction_id: entry.transaction_id,
        transaction_number: null, // Transaction number not available in schema
        expires_at: entry.expires_at,
        created_at: entry.created_at,
      })),
      manual_adjustments: member.loyaltyManualAdjustments.map((adj) => ({
        id: adj.id,
        points: adj.points,
        reason: adj.reason,
        admin_name: adj.admin.email || 'System',
        created_at: adj.created_at,
      })),
      created_at: member.created_at,
      updated_at: member.updated_at,
    };
  }

  async adjustMemberPoints(
    user: AuthenticatedRequest['user'],
    memberId: string,
    payload: AdjustPointsPayload,
  ) {
    const member = await prisma.loyalty_member.findUnique({
      where: { id: memberId },
    });

    if (!member) {
      throw new Error('Member not found');
    }

    const pointsToAdjust = payload.type === 'ADJUST_ADD' ? payload.points : -payload.points;
    const newTotalPoints = member.total_points + pointsToAdjust;

    if (newTotalPoints < 0) {
      throw new Error('Cannot adjust points below zero');
    }

    // Start transaction
    await prisma.$transaction(async (tx) => {
      // Update member points
      const updatedMember = await tx.loyalty_member.update({
        where: { id: memberId },
        data: { total_points: newTotalPoints },
      });

      // Create ledger entry
      await tx.loyalty_point_ledger.create({
        data: {
          member_id: memberId,
          points: pointsToAdjust,
          type: payload.type === 'ADJUST_ADD' ? LoyaltyPointType.ADJUST_ADD : LoyaltyPointType.ADJUST_DEDUCT,
          description: payload.reason,
        },
      });

      // Create manual adjustment record
      await tx.loyalty_manual_adjustment.create({
        data: {
          member_id: memberId,
          admin_id: user.id,
          points: pointsToAdjust,
          reason: payload.reason,
        },
      });

      // Reassign tier if needed
      await this.reassignMemberToTier(memberId, newTotalPoints);

      return updatedMember;
    });

    return this.getMemberById(memberId);
  }

  private async reassignMemberToTier(memberId: string, totalPoints: number) {
    const tiers = await prisma.loyalty_tier.findMany({
      where: { is_active: true },
      orderBy: { min_points: 'desc' },
    });

    const appropriateTier = tiers.find(
      (tier) =>
        totalPoints >= tier.min_points && (tier.max_points === null || totalPoints <= tier.max_points),
    );

    await prisma.loyalty_member.update({
      where: { id: memberId },
      data: { tier_id: appropriateTier?.id ?? null },
    });
  }

  // ============================================
  // EARN RULE METHODS
  // ============================================

  async getAllEarnRules() {
    const rules = await prisma.loyalty_earn_rule.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return rules.map((rule) => {
      return {
        id: rule.id,
        name: rule.name,
        min_spend_amount: Number(rule.min_spend_amount),
        spend_per_point: Number(rule.spend_per_point),
        base_points: rule.base_points,
        is_first_time_only: rule.is_first_time_only,
        tier_id: rule.tier_id,
        tier_name: rule.tier?.name,
        valid_from: rule.valid_from,
        valid_until: rule.valid_until,
        expiry_days: null, // TODO: Add expiry_days column to schema
        is_active: rule.is_active,
        created_at: rule.created_at,
        updated_at: rule.updated_at,
      };
    });
  }

  async getEarnRuleById(id: string) {
    if (id === 'new') {
      return null;
    }

    const rule = await prisma.loyalty_earn_rule.findUnique({
      where: { id },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!rule) {
      throw new Error('Earn rule not found');
    }

    return {
      id: rule.id,
      name: rule.name,
      min_spend_amount: Number(rule.min_spend_amount),
      spend_per_point: Number(rule.spend_per_point),
      base_points: rule.base_points,
      is_first_time_only: rule.is_first_time_only,
      tier_id: rule.tier_id,
      tier_name: rule.tier?.name,
      valid_from: rule.valid_from,
      valid_until: rule.valid_until,
      is_active: rule.is_active,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    };
  }

  async createEarnRule(payload: CreateEarnRulePayload) {
    // Validate tier if provided
    if (payload.tier_id) {
      const tier = await prisma.loyalty_tier.findUnique({
        where: { id: payload.tier_id },
      });
      if (!tier) {
        throw new Error('Tier not found');
      }
    }

    // Validate date range
    if (payload.valid_from && payload.valid_until) {
      const from = payload.valid_from instanceof Date ? payload.valid_from : new Date(payload.valid_from);
      const until = payload.valid_until instanceof Date ? payload.valid_until : new Date(payload.valid_until);
      if (until <= from) {
        throw new Error('valid_until must be after valid_from');
      }
    }

    // Validate expiry_days
    if (payload.expiry_days !== null && payload.expiry_days !== undefined && payload.expiry_days < 0) {
      throw new Error('expiry_days must be a positive number or null');
    }

    const rule = await prisma.loyalty_earn_rule.create({
      data: {
        name: payload.name,
        min_spend_amount: payload.min_spend_amount ?? 0,
        spend_per_point: payload.spend_per_point,
        base_points: payload.base_points,
        is_first_time_only: payload.is_first_time_only ?? false,
        tier_id: payload.tier_id ?? null,
        valid_from: payload.valid_from ? (payload.valid_from instanceof Date ? payload.valid_from : new Date(payload.valid_from)) : null,
        valid_until: payload.valid_until ? (payload.valid_until instanceof Date ? payload.valid_until : new Date(payload.valid_until)) : null,
        is_active: payload.is_active ?? true,
      },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return {
      id: rule.id,
      name: rule.name,
      min_spend_amount: Number(rule.min_spend_amount),
      spend_per_point: Number(rule.spend_per_point),
      base_points: rule.base_points,
      is_first_time_only: rule.is_first_time_only,
      tier_id: rule.tier_id,
      tier_name: rule.tier?.name,
      valid_from: rule.valid_from,
      valid_until: rule.valid_until,
      expiry_days: payload.expiry_days ?? null, // TODO: Add expiry_days column to schema
      is_active: rule.is_active,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    };
  }

  async updateEarnRule(id: string, payload: UpdateEarnRulePayload) {
    const existingRule = await prisma.loyalty_earn_rule.findUnique({
      where: { id },
    });

    if (!existingRule) {
      throw new Error('Earn rule not found');
    }

    // Validate tier if provided
    if (payload.tier_id !== undefined && payload.tier_id) {
      const tier = await prisma.loyalty_tier.findUnique({
        where: { id: payload.tier_id },
      });
      if (!tier) {
        throw new Error('Tier not found');
      }
    }

    // Validate expiry_days
    if (payload.expiry_days !== null && payload.expiry_days !== undefined && payload.expiry_days < 0) {
      throw new Error('expiry_days must be a positive number or null');
    }

    // Validate date range
    if (payload.valid_from && payload.valid_until) {
      const from = payload.valid_from instanceof Date ? payload.valid_from : new Date(payload.valid_from);
      const until = payload.valid_until instanceof Date ? payload.valid_until : new Date(payload.valid_until);
      if (until <= from) {
        throw new Error('valid_until must be after valid_from');
      }
    }

    const rule = await prisma.loyalty_earn_rule.update({
      where: { id },
      data: {
        ...(payload.name && { name: payload.name }),
        ...(payload.min_spend_amount !== undefined && { min_spend_amount: payload.min_spend_amount }),
        ...(payload.spend_per_point !== undefined && { spend_per_point: payload.spend_per_point }),
        ...(payload.base_points !== undefined && { base_points: payload.base_points }),
        ...(payload.is_first_time_only !== undefined && { is_first_time_only: payload.is_first_time_only }),
        ...(payload.tier_id !== undefined && { tier_id: payload.tier_id ?? null }),
        ...(payload.valid_from !== undefined && {
          valid_from: payload.valid_from ? (payload.valid_from instanceof Date ? payload.valid_from : new Date(payload.valid_from)) : null,
        }),
        ...(payload.valid_until !== undefined && {
          valid_until: payload.valid_until ? (payload.valid_until instanceof Date ? payload.valid_until : new Date(payload.valid_until)) : null,
        }),
        ...(payload.is_active !== undefined && { is_active: payload.is_active }),
      },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return {
      id: rule.id,
      name: rule.name,
      min_spend_amount: Number(rule.min_spend_amount),
      spend_per_point: Number(rule.spend_per_point),
      base_points: rule.base_points,
      is_first_time_only: rule.is_first_time_only,
      tier_id: rule.tier_id,
      tier_name: rule.tier?.name,
      valid_from: rule.valid_from,
      valid_until: rule.valid_until,
      expiry_days: null, // TODO: Add expiry_days column to schema
      is_active: rule.is_active,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    };
  }

  async deleteEarnRule(id: string) {
    const rule = await prisma.loyalty_earn_rule.findUnique({
      where: { id },
    });

    if (!rule) {
      throw new Error('Earn rule not found');
    }

    await prisma.loyalty_earn_rule.delete({
      where: { id },
    });

    return { message: 'Earn rule deleted successfully' };
  }

  // ============================================
  // REDEMPTION RULE METHODS
  // ============================================

  async getAllRedemptionRules() {
    const rules = await prisma.loyalty_redemption_rule.findMany({
      include: {
        tier: {
          select: {
            id: true,
            name: true,
            min_points: true,
            max_points: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return rules.map((rule) => ({
      id: rule.id,
      name: rule.name,
      tier_id: rule.tier_id,
      tier: rule.tier ? {
        id: rule.tier.id,
        name: rule.tier.name,
        min_points: rule.tier.min_points,
        max_points: rule.tier.max_points,
      } : null,
      point_value_in_inr: Number(rule.point_value_in_inr),
      min_redeem_points: rule.min_redeem_points,
      max_redeem_points: rule.max_redeem_points,
      daily_cap_points: rule.daily_cap_points,
      weekly_cap_points: rule.weekly_cap_points,
      monthly_cap_points: rule.monthly_cap_points,
      yearly_cap_points: rule.yearly_cap_points,
      is_active: rule.is_active,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    }));
  }

  async getRedemptionRuleById(id: string) {
    if (id === 'new') {
      return null;
    }

    const rule = await prisma.loyalty_redemption_rule.findUnique({
      where: { id },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
            min_points: true,
            max_points: true,
          },
        },
      },
    });

    if (!rule) {
      throw new Error('Redemption rule not found');
    }

    return {
      id: rule.id,
      name: rule.name,
      tier_id: rule.tier_id,
      tier: rule.tier ? {
        id: rule.tier.id,
        name: rule.tier.name,
        min_points: rule.tier.min_points,
        max_points: rule.tier.max_points,
      } : null,
      point_value_in_inr: Number(rule.point_value_in_inr),
      min_redeem_points: rule.min_redeem_points,
      max_redeem_points: rule.max_redeem_points,
      daily_cap_points: rule.daily_cap_points,
      weekly_cap_points: rule.weekly_cap_points,
      monthly_cap_points: rule.monthly_cap_points,
      yearly_cap_points: rule.yearly_cap_points,
      is_active: rule.is_active,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    };
  }

  async createRedemptionRule(payload: CreateRedemptionRulePayload) {
    const rule = await prisma.loyalty_redemption_rule.create({
      data: {
        name: payload.name,
        tier_id: payload.tier_id ?? null,
        point_value_in_inr: payload.point_value_in_inr,
        min_redeem_points: payload.min_redeem_points ?? null,
        max_redeem_points: payload.max_redeem_points ?? null,
        daily_cap_points: payload.daily_cap_points ?? null,
        weekly_cap_points: payload.weekly_cap_points ?? null,
        monthly_cap_points: payload.monthly_cap_points ?? null,
        yearly_cap_points: payload.yearly_cap_points ?? null,
        is_active: payload.is_active ?? true,
      },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
            min_points: true,
            max_points: true,
          },
        },
      },
    });

    return {
      id: rule.id,
      name: rule.name,
      tier_id: rule.tier_id,
      tier: rule.tier ? {
        id: rule.tier.id,
        name: rule.tier.name,
        min_points: rule.tier.min_points,
        max_points: rule.tier.max_points,
      } : null,
      point_value_in_inr: Number(rule.point_value_in_inr),
      min_redeem_points: rule.min_redeem_points,
      max_redeem_points: rule.max_redeem_points,
      daily_cap_points: rule.daily_cap_points,
      weekly_cap_points: rule.weekly_cap_points,
      monthly_cap_points: rule.monthly_cap_points,
      yearly_cap_points: rule.yearly_cap_points,
      is_active: rule.is_active,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    };
  }

  async updateRedemptionRule(id: string, payload: UpdateRedemptionRulePayload) {
    const existingRule = await prisma.loyalty_redemption_rule.findUnique({
      where: { id },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
            min_points: true,
            max_points: true,
          },
        },
      },
    });

    if (!existingRule) {
      throw new Error('Redemption rule not found');
    }

    const rule = await prisma.loyalty_redemption_rule.update({
      where: { id },
      data: {
        ...(payload.name && { name: payload.name }),
        ...(payload.tier_id !== undefined && { tier_id: payload.tier_id ?? null }),
        ...(payload.point_value_in_inr !== undefined && { point_value_in_inr: payload.point_value_in_inr }),
        ...(payload.min_redeem_points !== undefined && { min_redeem_points: payload.min_redeem_points ?? null }),
        ...(payload.max_redeem_points !== undefined && { max_redeem_points: payload.max_redeem_points ?? null }),
        ...(payload.daily_cap_points !== undefined && { daily_cap_points: payload.daily_cap_points ?? null }),
        ...(payload.weekly_cap_points !== undefined && { weekly_cap_points: payload.weekly_cap_points ?? null }),
        ...(payload.monthly_cap_points !== undefined && {
          monthly_cap_points: payload.monthly_cap_points ?? null,
        }),
        ...(payload.yearly_cap_points !== undefined && { yearly_cap_points: payload.yearly_cap_points ?? null }),
        ...(payload.is_active !== undefined && { is_active: payload.is_active }),
      },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
            min_points: true,
            max_points: true,
          },
        },
      },
    });

    return {
      id: rule.id,
      name: rule.name,
      tier_id: rule.tier_id,
      tier: rule.tier ? {
        id: rule.tier.id,
        name: rule.tier.name,
        min_points: rule.tier.min_points,
        max_points: rule.tier.max_points,
      } : null,
      point_value_in_inr: Number(rule.point_value_in_inr),
      min_redeem_points: rule.min_redeem_points,
      max_redeem_points: rule.max_redeem_points,
      daily_cap_points: rule.daily_cap_points,
      weekly_cap_points: rule.weekly_cap_points,
      monthly_cap_points: rule.monthly_cap_points,
      yearly_cap_points: rule.yearly_cap_points,
      is_active: rule.is_active,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    };
  }

  async getEarnRuleAuditLogs(ruleId: string) {
    const logs = await prisma.loyalty_earn_rule_audit_log.findMany({
      where: { rule_id: ruleId },
      orderBy: { created_at: 'desc' },
      include: {
        rule: {
          select: {
            name: true,
          },
        },
      },
    });

    return logs.map((log) => ({
      id: log.id,
      rule_id: log.rule_id,
      rule_name: log.rule.name,
      action: log.action,
      before: log.before,
      after: log.after,
      changed_by: log.changed_by,
      created_at: log.created_at,
    }));
  }

  async getRedemptionRuleAuditLogs(ruleId: string) {
    const logs = await prisma.loyalty_redemption_rule_audit_log.findMany({
      where: { rule_id: ruleId },
      orderBy: { created_at: 'desc' },
      include: {
        rule: {
          select: {
            name: true,
          },
        },
      },
    });

    return logs.map((log) => ({
      id: log.id,
      rule_id: log.rule_id,
      rule_name: log.rule.name,
      action: log.action,
      before: log.before,
      after: log.after,
      changed_by: log.changed_by,
      created_at: log.created_at,
    }));
  }

  async deleteRedemptionRule(id: string) {
    const rule = await prisma.loyalty_redemption_rule.findUnique({
      where: { id },
    });

    if (!rule) {
      throw new Error('Redemption rule not found');
    }

    await prisma.loyalty_redemption_rule.delete({
      where: { id },
    });

    return { message: 'Redemption rule deleted successfully' };
  }

  // ============================================
  // POINT LEDGER METHODS
  // ============================================

  async getPointLedger(memberId: string, query: PointLedgerQuery) {
    const {
      page = 1,
      limit = 10,
      type,
      start_date,
      end_date,
    } = query;

    const skip = (page - 1) * limit;
    const take = limit;

    const where: any = {
      member_id: memberId,
    };

    if (type) {
      where.type = type;
    }

    if (start_date || end_date) {
      where.created_at = {};
      if (start_date) where.created_at.gte = new Date(start_date);
      if (end_date) where.created_at.lte = new Date(end_date);
    }

    const [entries, total] = await Promise.all([
      prisma.loyalty_point_ledger.findMany({
        skip,
        take,
        where,
        orderBy: { created_at: 'desc' },
        include: {
          transaction: {
            select: {
              id: true,
            },
          },
        },
      }),
      prisma.loyalty_point_ledger.count({ where }),
    ]);

    return {
      entries: entries.map((entry) => ({
        id: entry.id,
        points: entry.points,
        type: entry.type,
        description: entry.description,
        transaction_id: entry.transaction_id,
        transaction_number: null, // Transaction number not available in schema
        expires_at: entry.expires_at,
        created_at: entry.created_at,
      })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }
}
