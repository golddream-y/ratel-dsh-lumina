/** One source for rendering budgets and the settings explanations. */
export const PERFORMANCE_PROFILES = ['performance', 'balanced', 'quality', 'ultra'] as const
export type PerformanceProfile = typeof PERFORMANCE_PROFILES[number]
export interface RenderBudget {
  readonly backgroundFps: number
  readonly interactionFps: number
  readonly galaxyDpr: number
  readonly stars: number
  readonly filaments: number
  readonly cloudResolution: number
  readonly cloudSteps: number
  readonly ribbonIdleFps: number
  readonly ribbonDpr: number
  readonly ribbonPixels: number
  readonly heroParticles: number
  readonly heroDpr: number
}
export const RENDER_BUDGETS: Readonly<Record<PerformanceProfile, Readonly<RenderBudget>>> = {
  performance: { backgroundFps: 30, interactionFps: 60, galaxyDpr: 1, stars: 28, filaments: 6, cloudResolution: 32, cloudSteps: 24, ribbonIdleFps: 6, ribbonDpr: 1, ribbonPixels: 1_000_000, heroParticles: 1000, heroDpr: 1 },
  balanced: { backgroundFps: 40, interactionFps: 60, galaxyDpr: 1.25, stars: 44, filaments: 10, cloudResolution: 40, cloudSteps: 32, ribbonIdleFps: 8, ribbonDpr: 1.5, ribbonPixels: 1_600_000, heroParticles: 1600, heroDpr: 1.5 },
  quality: { backgroundFps: 60, interactionFps: 90, galaxyDpr: 1.5, stars: 56, filaments: 12, cloudResolution: 48, cloudSteps: 40, ribbonIdleFps: 10, ribbonDpr: 2, ribbonPixels: 2_300_000, heroParticles: 2400, heroDpr: 1.5 },
  ultra: { backgroundFps: 90, interactionFps: 120, galaxyDpr: 2, stars: 72, filaments: 14, cloudResolution: 64, cloudSteps: 48, ribbonIdleFps: 12, ribbonDpr: 2, ribbonPixels: 2_300_000, heroParticles: 3000, heroDpr: 2 },
}
export function readPerformanceProfile(value: unknown): PerformanceProfile {
  return PERFORMANCE_PROFILES.includes(value as PerformanceProfile) ? value as PerformanceProfile : 'balanced'
}
let current: Readonly<RenderBudget> = RENDER_BUDGETS.balanced
export const renderBudget = () => current
export function setRenderBudget(profile: PerformanceProfile) { current = RENDER_BUDGETS[profile] }

/** One small GPU target shared by all visible running rows. */
export const SESSION_CLOUD_RESOURCE_BUDGET = { maxTextureSize: 64 } as const
/** Running rows have priority. Status marks take the remaining moving slots. */
export const SESSION_VISIBLE_LIMIT = 8

/** CSS tool decoration shares the same small concurrency cap in all profiles. */
export const TOOL_MOTION_BUDGET = { visible: 2, tracked: 128 } as const

/** V57 surface topology is shared by all tiers. */
export const RIBBON_GLASS = { samples: 4, columns: 156, rows: 72, layers: 10, bloomLevels: 5 } as const
