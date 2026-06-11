/** Base URL of the YouTube Time Coder backend (Netlify deployment). */
export const API_BASE_URL = 'https://timecoder.netlify.app';

/**
 * Path of the summary endpoint added in YTB_Time_Coder PR #9 (X-17).
 * Kept as a constant so it can be adjusted in one place if the released
 * path ever differs.
 */
export const SUMMARY_PATH = '/api/agent/summary';

/**
 * Optional soft-auth token for the /api/agent/* endpoints (same convention as
 * agent/transcript). Public by nature — an empty string omits the parameter.
 */
export const AGENT_API_KEY = '';
