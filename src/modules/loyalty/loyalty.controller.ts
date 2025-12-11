import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { Response } from 'express';
import { LoyaltyService } from './loyalty.service';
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

const loyaltyService = new LoyaltyService();

export class LoyaltyController {
  // ============================================
  // DASHBOARD METHODS
  // ============================================

  async getLoyaltyMetrics(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { start_date, end_date } = req.query;
      const startDate = start_date ? new Date(start_date as string) : undefined;
      const endDate = end_date ? new Date(end_date as string) : undefined;

      const metrics = await loyaltyService.getLoyaltyMetrics(startDate, endDate);
      res.success(metrics, 'Loyalty metrics fetched successfully');
    } catch (error) {
      console.log('getLoyaltyMetrics error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getRecentActivity(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { limit } = req.query;
      const activityLimit = limit ? Number(limit) : 10;
      const activities = await loyaltyService.getRecentActivity(activityLimit);
      res.success(activities, 'Recent activity fetched successfully');
    } catch (error) {
      console.log('getRecentActivity error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // ============================================
  // TIER METHODS
  // ============================================

  async getAllTiers(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const tiers = await loyaltyService.getAllTiers();
      res.success(tiers, 'Tiers fetched successfully');
    } catch (error) {
      console.log('getAllTiers error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTierById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tier = await loyaltyService.getTierById(String(id));
      if (tier === null) {
        res.success(null, 'New tier form');
      } else {
        res.success(tier, 'Tier fetched successfully');
      }
    } catch (error) {
      console.log('getTierById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTier(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: CreateTierPayload = req.body;
      const tier = await loyaltyService.createTier(payload);
      res.created(tier, 'Tier created successfully');
    } catch (error) {
      console.log('createTier error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTier(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTierPayload = req.body;
      const tier = await loyaltyService.updateTier(String(id), payload);
      res.success(tier, 'Tier updated successfully');
    } catch (error) {
      console.log('updateTier error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTier(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await loyaltyService.deleteTier(String(id));
      res.success(result, 'Tier deleted successfully');
    } catch (error) {
      console.log('deleteTier error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // ============================================
  // MEMBER METHODS
  // ============================================

  async getAllMembers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const query: MembersQuery = {
        page: req.query['page'] ? Number(req.query['page']) : undefined,
        limit: req.query['limit'] ? Number(req.query['limit']) : undefined,
        search: req.query['search'] as string | undefined,
        tier_id: req.query['tier_id'] as string | undefined,
        min_points: req.query['min_points'] ? Number(req.query['min_points']) : undefined,
        max_points: req.query['max_points'] ? Number(req.query['max_points']) : undefined,
        sortBy: req.query['sortBy'] as string | undefined,
        sortOrder: req.query['sortOrder'] as 'asc' | 'desc' | undefined,
      };

      const result = await loyaltyService.getAllMembers(query);
      res.paginated(
        result.members,
        result.page,
        result.limit,
        result.total,
        'Members fetched successfully',
      );
    } catch (error) {
      console.log('getAllMembers error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getMemberById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const member = await loyaltyService.getMemberById(String(id));
      res.success(member, 'Member fetched successfully');
    } catch (error) {
      console.log('getMemberById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async adjustMemberPoints(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: AdjustPointsPayload = req.body;
      const member = await loyaltyService.adjustMemberPoints(req.user, String(id), payload);
      res.success(member, 'Points adjusted successfully');
    } catch (error) {
      console.log('adjustMemberPoints error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // ============================================
  // EARN RULE METHODS
  // ============================================

  async getAllEarnRules(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rules = await loyaltyService.getAllEarnRules();
      res.success(rules, 'Earn rules fetched successfully');
    } catch (error) {
      console.log('getAllEarnRules error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getEarnRuleById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const rule = await loyaltyService.getEarnRuleById(String(id));
      if (rule === null) {
        res.success(null, 'New earn rule form');
      } else {
        res.success(rule, 'Earn rule fetched successfully');
      }
    } catch (error) {
      console.log('getEarnRuleById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createEarnRule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: CreateEarnRulePayload = req.body;
      const rule = await loyaltyService.createEarnRule(payload);
      res.created(rule, 'Earn rule created successfully');
    } catch (error) {
      console.log('createEarnRule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateEarnRule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateEarnRulePayload = req.body;
      const rule = await loyaltyService.updateEarnRule(String(id), payload);
      res.success(rule, 'Earn rule updated successfully');
    } catch (error) {
      console.log('updateEarnRule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteEarnRule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await loyaltyService.deleteEarnRule(String(id));
      res.success(result, 'Earn rule deleted successfully');
    } catch (error) {
      console.log('deleteEarnRule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // ============================================
  // REDEMPTION RULE METHODS
  // ============================================

  async getAllRedemptionRules(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rules = await loyaltyService.getAllRedemptionRules();
      res.success(rules, 'Redemption rules fetched successfully');
    } catch (error) {
      console.log('getAllRedemptionRules error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getRedemptionRuleById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const rule = await loyaltyService.getRedemptionRuleById(String(id));
      if (rule === null) {
        res.success(null, 'New redemption rule form');
      } else {
        res.success(rule, 'Redemption rule fetched successfully');
      }
    } catch (error) {
      console.log('getRedemptionRuleById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createRedemptionRule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: CreateRedemptionRulePayload = req.body;
      const rule = await loyaltyService.createRedemptionRule(payload);
      res.created(rule, 'Redemption rule created successfully');
    } catch (error) {
      console.log('createRedemptionRule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateRedemptionRule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateRedemptionRulePayload = req.body;
      const rule = await loyaltyService.updateRedemptionRule(String(id), payload);
      res.success(rule, 'Redemption rule updated successfully');
    } catch (error) {
      console.log('updateRedemptionRule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteRedemptionRule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await loyaltyService.deleteRedemptionRule(String(id));
      res.success(result, 'Redemption rule deleted successfully');
    } catch (error) {
      console.log('deleteRedemptionRule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // ============================================
  // POINT LEDGER METHODS
  // ============================================

  async getPointLedger(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const query: PointLedgerQuery = {
        page: req.query['page'] ? Number(req.query['page']) : undefined,
        limit: req.query['limit'] ? Number(req.query['limit']) : undefined,
        type: req.query['type'] as PointLedgerQuery['type'],
        start_date: req.query['start_date'] as string | undefined,
        end_date: req.query['end_date'] as string | undefined,
      };

      const result = await loyaltyService.getPointLedger(String(id), query);
      res.paginated(
        result.entries,
        result.page,
        result.limit,
        result.total,
        'Point ledger fetched successfully',
      );
    } catch (error) {
      console.log('getPointLedger error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
