import { Router } from 'express';
import { LoyaltyController } from './loyalty.controller';
import {
  tierIdParamsSchema,
  createTierBodySchema,
  updateTierBodySchema,
  memberIdParamsSchema,
  membersQuerySchema,
  adjustPointsBodySchema,
  earnRuleIdParamsSchema,
  createEarnRuleBodySchema,
  updateEarnRuleBodySchema,
  redemptionRuleIdParamsSchema,
  createRedemptionRuleBodySchema,
  updateRedemptionRuleBodySchema,
  dashboardMetricsQuerySchema,
  recentActivityQuerySchema,
  pointLedgerQuerySchema,
} from './loyalty.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const loyaltyController = new LoyaltyController();

const router = Router();

// ============================================
// DASHBOARD ROUTES
// ============================================
router.get(
  '/dashboard/metrics',
  verifyUserToken,
  validateRequest({
    query: dashboardMetricsQuerySchema,
  }),
  loyaltyController.getLoyaltyMetrics,
);

router.get(
  '/dashboard/recent-activity',
  verifyUserToken,
  validateRequest({
    query: recentActivityQuerySchema,
  }),
  loyaltyController.getRecentActivity,
);

// ============================================
// TIER ROUTES
// ============================================
router.get(
  '/tiers',
  verifyUserToken,
  loyaltyController.getAllTiers,
);

router.get(
  '/tiers/:id',
  verifyUserToken,
  validateRequest({
    params: tierIdParamsSchema,
  }),
  loyaltyController.getTierById,
);

router.post(
  '/tiers',
  verifyUserToken,
  validateRequest({
    body: createTierBodySchema,
  }),
  loyaltyController.createTier,
);

router.put(
  '/tiers/:id',
  verifyUserToken,
  validateRequest({
    params: tierIdParamsSchema,
    body: updateTierBodySchema,
  }),
  loyaltyController.updateTier,
);

router.delete(
  '/tiers/:id',
  verifyUserToken,
  validateRequest({
    params: tierIdParamsSchema,
  }),
  loyaltyController.deleteTier,
);

// ============================================
// MEMBER ROUTES
// ============================================
router.get(
  '/members',
  verifyUserToken,
  validateRequest({
    query: membersQuerySchema,
  }),
  loyaltyController.getAllMembers,
);

router.get(
  '/members/:id',
  verifyUserToken,
  validateRequest({
    params: memberIdParamsSchema,
  }),
  loyaltyController.getMemberById,
);

router.post(
  '/members/:id/adjust-points',
  verifyUserToken,
  validateRequest({
    params: memberIdParamsSchema,
    body: adjustPointsBodySchema,
  }),
  loyaltyController.adjustMemberPoints,
);

// ============================================
// EARN RULE ROUTES
// ============================================
router.get(
  '/earn-rules',
  verifyUserToken,
  loyaltyController.getAllEarnRules,
);

router.get(
  '/earn-rules/:id',
  verifyUserToken,
  validateRequest({
    params: earnRuleIdParamsSchema,
  }),
  loyaltyController.getEarnRuleById,
);

router.post(
  '/earn-rules',
  verifyUserToken,
  validateRequest({
    body: createEarnRuleBodySchema,
  }),
  loyaltyController.createEarnRule,
);

router.put(
  '/earn-rules/:id',
  verifyUserToken,
  validateRequest({
    params: earnRuleIdParamsSchema,
    body: updateEarnRuleBodySchema,
  }),
  loyaltyController.updateEarnRule,
);

router.delete(
  '/earn-rules/:id',
  verifyUserToken,
  validateRequest({
    params: earnRuleIdParamsSchema,
  }),
  loyaltyController.deleteEarnRule,
);

// ============================================
// REDEMPTION RULE ROUTES
// ============================================
router.get(
  '/redemption-rules',
  verifyUserToken,
  loyaltyController.getAllRedemptionRules,
);

router.get(
  '/redemption-rules/:id',
  verifyUserToken,
  validateRequest({
    params: redemptionRuleIdParamsSchema,
  }),
  loyaltyController.getRedemptionRuleById,
);

router.post(
  '/redemption-rules',
  verifyUserToken,
  validateRequest({
    body: createRedemptionRuleBodySchema,
  }),
  loyaltyController.createRedemptionRule,
);

router.put(
  '/redemption-rules/:id',
  verifyUserToken,
  validateRequest({
    params: redemptionRuleIdParamsSchema,
    body: updateRedemptionRuleBodySchema,
  }),
  loyaltyController.updateRedemptionRule,
);

router.delete(
  '/redemption-rules/:id',
  verifyUserToken,
  validateRequest({
    params: redemptionRuleIdParamsSchema,
  }),
  loyaltyController.deleteRedemptionRule,
);

// ============================================
// POINT LEDGER ROUTES
// ============================================
router.get(
  '/members/:id/point-ledger',
  verifyUserToken,
  validateRequest({
    params: memberIdParamsSchema,
    query: pointLedgerQuerySchema,
  }),
  loyaltyController.getPointLedger,
);

export default router;
