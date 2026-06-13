import type { Task } from '../../ui';
import type { InstallCtx } from './context';
import {
  collectPluginSkillWarnings,
  collectUnreferencedPluginServerWarnings,
  collectInlineSkillQualityWarnings,
} from './helpers/tool-warnings';

export function validatePluginConfigTask(): Task<InstallCtx> {
  return {
    title: 'Validating plugin configuration',
    enabled: (ctx) =>
      ctx.capabilitiesToUse.skills.length > 0 ||
      (ctx.capabilitiesToUse.resolvedPlugins?.length ?? 0) > 0,
    task: async (ctx) => {
      ctx.warnings.push(...collectPluginSkillWarnings(ctx.capabilitiesToUse));
      ctx.warnings.push(...collectUnreferencedPluginServerWarnings(ctx.capabilitiesToUse));
      ctx.warnings.push(...collectInlineSkillQualityWarnings(ctx.capabilitiesToUse));
    },
  };
}
