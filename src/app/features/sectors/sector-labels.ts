import {
  CompetitorPosition, CycleStage, EconomicCycle, Effect, ForceName, Level, OpportunityBucket, SectorNature,
} from '../../core/models/sector-research.models';

export const LEVELS: readonly Level[] = ['LOW', 'MEDIUM', 'HIGH'];
export const LEVEL_NAMES: Readonly<Record<Level, string>> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' };
export const LEVEL_STEPS: Readonly<Record<Level, string>> = { LOW: '▮▯▯', MEDIUM: '▮▮▯', HIGH: '▮▮▮' };
export const FORCE_NAMES: Readonly<Record<ForceName, string>> = {
  ENTRY_BARRIERS: 'Barriers to entry', SUPPLIER_POWER: 'Supplier power', BUYER_POWER: 'Buyer power',
  SUBSTITUTES: 'Threat of substitutes', RIVALRY: 'Rivalry',
};
export const POSITION_NAMES: Readonly<Record<CompetitorPosition, string>> = {
  LEADER: 'Leader', CHALLENGER: 'Challenger', NICHE: 'Niche', EMERGING: 'Emerging',
};
export const STAGES: readonly CycleStage[] = ['EMERGING', 'GROWING', 'MATURE', 'DECLINING'];
export const STAGE_NAMES: Readonly<Record<CycleStage, string>> = {
  EMERGING: 'Emerging', GROWING: 'Growing', MATURE: 'Mature', DECLINING: 'Declining',
};
export const NATURE_NAMES: Readonly<Record<SectorNature, string>> = {
  CYCLICAL: 'Cyclical', SECULAR: 'Secular', DEFENSIVE: 'Defensive',
};
export const CYCLE_NAMES: Readonly<Record<EconomicCycle, string>> = {
  EARLY: 'Early cycle', MID: 'Mid cycle', LATE: 'Late cycle', UNCLEAR: 'Unclear',
};
export const DIRECTION_NAMES: Readonly<Record<Effect, string>> = {
  TAILWIND: '▲ Tailwind', HEADWIND: '▼ Headwind', MIXED: '● Mixed',
};
export const BUCKET_NAMES: Readonly<Record<OpportunityBucket, string>> = {
  EARNING_NOW: 'Already earning', IN_DEVELOPMENT: 'In development', SPECULATIVE: 'Speculative',
};
