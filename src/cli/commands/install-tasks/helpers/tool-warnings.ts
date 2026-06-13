import { load } from 'js-yaml';
import type { Skill, Capabilities } from '../../../../types/capabilities';
import { getQualifiedToolName, normalizeToolReference } from '../../../../types/capabilities';

// Tool IDs not exposed to MCP clients because no skill requires them. In
// both expose-all and on-demand modes only tools required by at least one
// skill are exposed; plugin tools follow the same rule.
export function getUnexposedToolIds(capabilities: Capabilities): string[] {
  const requiredBySkills = new Set<string>();
  for (const skill of capabilities.skills) {
    if (skill.def?.requires) {
      for (const ref of skill.def.requires) {
        requiredBySkills.add(normalizeToolReference(ref));
      }
    }
  }
  return capabilities.tools
    .map((t) => getQualifiedToolName(t))
    .filter((id) => !requiredBySkills.has(id));
}

// Warn for each user-declared `type: plugin` skill whose id is not exposed
// by any resolved plugin manifest — typo / stale reference detector.
export function collectPluginSkillWarnings(capabilities: Capabilities): string[] {
  const pluginSkills = capabilities.skills.filter((s) => s.type === 'plugin');
  if (pluginSkills.length === 0) return [];

  const exposedSkillIds = new Set<string>();
  for (const plugin of capabilities.resolvedPlugins ?? []) {
    for (const id of plugin.skills ?? []) {
      exposedSkillIds.add(id);
    }
  }

  const warnings: string[] = [];
  for (const skill of pluginSkills) {
    if (!skill.sourcePlugin && !exposedSkillIds.has(skill.id)) {
      const available = exposedSkillIds.size > 0
        ? `Plugin skills available: ${Array.from(exposedSkillIds).sort().join(', ')}`
        : 'No plugin currently exposes any skill.';
      warnings.push(
        `Plugin skill "${skill.id}" is declared but no configured plugin exposes a skill with that id. ${available}`,
      );
    }
  }
  return warnings;
}

// Warn when a plugin server contributes tools but no user-declared tool
// references it. An unreferenced plugin server is almost always a misconfig.
export function collectUnreferencedPluginServerWarnings(capabilities: Capabilities): string[] {
  const resolved = capabilities.resolvedPlugins ?? [];
  if (resolved.length === 0) return [];

  const referencedServerIds = new Set<string>();
  for (const tool of capabilities.tools) {
    if (tool.type !== 'mcp') continue;
    const mcpDef = tool.def as { server?: string };
    if (mcpDef.server) {
      referencedServerIds.add(mcpDef.server.replace(/^@/, ''));
    }
  }

  const warnings: string[] = [];
  for (const plugin of resolved) {
    const orphanServers = (plugin.serverIds ?? []).filter((id) => !referencedServerIds.has(id));
    if (orphanServers.length === 0) continue;
    warnings.push(
      `Plugin "${plugin.id}" exposes server(s) [${orphanServers.join(', ')}] but no user-declared tool references them. ` +
        `Add entries in the \`tools\` section to expose them, e.g.: tools: - id: my_tool, type: mcp, def: { server: "@${orphanServers[0]}", tool: <remote_tool_name> }`,
    );
  }
  return warnings;
}

// Validate quality of inline skills: frontmatter presence, description length, content size.
export function collectInlineSkillQualityWarnings(capabilities: Capabilities): string[] {
  const warnings: string[] = [];
  for (const skill of capabilities.skills) {
    if (skill.type !== 'inline' || !skill.def?.content) continue;
    const content = skill.def.content;
    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n/);
    if (!frontmatterMatch) {
      warnings.push(`Skill "${skill.id}" is inline but missing frontmatter. Add a YAML frontmatter block with a 'description' field.`);
      continue;
    }
    try {
      const frontmatter = load(frontmatterMatch[1]) as Record<string, unknown>;
      const description = frontmatter?.description;
      if (!description || typeof description !== 'string') {
        warnings.push(`Skill "${skill.id}" is missing a description in its frontmatter. Add a 'description' field to help the agent trigger the skill correctly.`);
      } else if (description.length < 50) {
        warnings.push(`Skill "${skill.id}" has a very short description (${description.length} chars). Descriptions under 50 characters may cause undertriggering.`);
      }
    } catch (e) {
      warnings.push(`Skill "${skill.id}" has invalid frontmatter YAML: ${e}`);
    }
    // Check line count (excluding frontmatter)
    const cleanContent = content.replace(/---[\s\S]*?---\n/, '');
    const totalLines = cleanContent.split('\n').length;
    if (totalLines > 200) {
      warnings.push(`Skill "${skill.id}" has ${totalLines} lines of content (excluding frontmatter). Large skills may waste context window tokens.`);
    }
  }
  return warnings;
}
