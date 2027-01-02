/**
 * Every change gets the short round: each room on a computer and on a phone,
 * with the three languages taking turns. Before a release, NML_E2E_TIER=release
 * runs the whole round: every room in every language, every control, the
 * keyboard from end to end and the three motion modes.
 */
export const WHOLE_ROUND = process.env.NML_E2E_TIER === 'release';

export const ONLY_BEFORE_A_RELEASE = 'Part of the release round: NML_E2E_TIER=release.';
