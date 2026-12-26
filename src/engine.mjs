// TIPTour's V0.1A simulation boundary. All rules remain the pinned TIPWars rules.
// Do not add persistence, tour scheduling, UI or registry integration here.
export * from '../vendor/tipwars-engine-0.1.0/src/rules.js';
export * as conditions from '../vendor/tipwars-engine-0.1.0/src/conditions.js';
export * as readiness from '../vendor/tipwars-engine-0.1.0/src/readiness.js';
export * as consolidation from '../vendor/tipwars-engine-0.1.0/src/consolidation.js';
export * as specialists from '../vendor/tipwars-engine-0.1.0/src/specialists.js';
export * as tournament from '../vendor/tipwars-engine-0.1.0/src/championship.js';
export * as courseLayouts from '../vendor/tipwars-engine-0.1.0/src/course-layouts.js';
export * as externalEvents from '../vendor/tipwars-engine-0.1.0/src/external.js';
export { simulateTournament, hashSeed, randomNext, confidenceAfter } from '../vendor/tipwars-engine-0.1.0/src/engine.js?v=0.25';
export const EXTRACTED_ENGINE_VERSION = '0.1.0';
