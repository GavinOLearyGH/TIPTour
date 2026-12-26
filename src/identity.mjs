// Reserved locally; NOT registered in TIPCore, Activity Status or Daily Touch.
// V0.1B reads and writes only the isolated career key; never migrates legacy data.
export const PROPOSED_PRODUCT_ID = 'tiptour';
export const SAVE_NAMESPACE = 'tiptour.';
export const CAREER_SAVE_KEY = SAVE_NAMESPACE + 'career.v1';
export const RUNTIME_INTEGRATIONS = Object.freeze({
  registry: false, activityStatus: false, dailyTouch: false, sharedCompetition: false
});
