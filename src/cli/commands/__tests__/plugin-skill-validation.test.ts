import { describe, it, expect } from 'bun:test';
import type { Capabilities } from '../../../types/capabilities';
import {
  collectPluginSkillWarnings,
  collectOrphanPluginServerWarnings,
  collectInlineSkillQualityWarnings,
} from '../../install-tasks/helpers/tool-warnings';

// The tests below cover the exported quality validation.

describe('plugin skill validation', () => {
  it('does not warn when a plugin skill id matches a resolved plugin manifest skill', () => {
    const caps: Capabilities = {
      skills: [
        { id: 'slack-messaging', type: 'plugin', def: { requires: ['@slack.send_message'] } },
      ],
      servers: [],
      tools: [],
      resolvedPlugins: [
        {
          id: 'slack-mcp',
          name: 'Slack',
          provider: 'claude',
          repository: 'https://github.com/slackapi/slack-mcp-plugin',
          skills: ['slack-messaging'],
          serverIds: ['slack'],
        },
      ],
    };
    expect(collectPluginSkillWarnings(caps)).toEqual([]);
  });

  it('warns when a plugin skill id is not exposed by any plugin', () => {
    const caps: Capabilities = {
      skills: [
        { id: 'ghost-skill', type: 'plugin', def: { requires: ['@slack.send_message'] } },
      ],
      servers: [],
      tools: [],
      resolvedPlugins: [
        {
          id: 'slack-mcp',
          name: 'Slack',
          provider: 'claude',
          repository: 'https://github.com/slackapi/slack-mcp-plugin',
          skills: ['slack-messaging'],
          serverIds: ['slack'],
        },
      ],
    };
    expect(collectPluginSkillWarnings(caps)).toEqual(['ghost-skill']);
  });

  it('suppresses the warning when the plugin entry was attached via sourcePlugin', () => {
    const caps: Capabilities = {
      skills: [
        {
          id: 'slack-messaging',
          type: 'plugin',
          def: { requires: ['@slack.send_message'] },
          sourcePlugin: { id: 'slack-mcp', name: 'Slack', provider: 'claude' },
        },
      ],
      servers: [],
      tools: [],
      resolvedPlugins: [],
    };
    expect(collectPluginSkillWarnings(caps)).toEqual([]);
  });

  it('returns no warnings when no plugin skills are declared', () => {
    const caps: Capabilities = {
      skills: [{ id: 'local', type: 'inline', def: { content: '# Local' } }],
      servers: [],
      tools: [],
    };
    expect(collectPluginSkillWarnings(caps)).toEqual([]);
  });
});

describe('orphan plugin server detection', () => {
  it('flags plugin servers that no user-declared tool references', () => {
    const caps: Capabilities = {
      skills: [],
      servers: [
        { id: 'slack', type: 'mcp', def: { cmd: 'node x.js' } },
      ],
      tools: [],
      resolvedPlugins: [
        {
          id: 'slack-mcp', name: 'Slack', provider: 'claude',
          repository: 'https://example', skills: [], serverIds: ['slack'],
        },
      ],
    };
    expect(collectOrphanPluginServerWarnings(caps)).toEqual({ 'slack-mcp': ['slack'] });
  });

  it('does not flag plugin servers that have at least one referencing tool', () => {
    const caps: Capabilities = {
      skills: [],
      servers: [
        { id: 'slack', type: 'mcp', def: { cmd: 'node x.js' } },
      ],
      tools: [
        { id: 'send_message', type: 'mcp', def: { server: '@slack', tool: 'slack_post_message' } },
      ],
      resolvedPlugins: [
        {
          id: 'slack-mcp', name: 'Slack', provider: 'claude',
          repository: 'https://example', skills: [], serverIds: ['slack'],
        },
      ],
    };
    expect(collectOrphanPluginServerWarnings(caps)).toEqual({});
  });

  it('handles multiple plugins independently', () => {
    const caps: Capabilities = {
      skills: [],
      servers: [
        { id: 'slack', type: 'mcp', def: { cmd: 'node a.js' } },
        { id: 'databricks', type: 'mcp', def: { cmd: 'node b.js' } },
      ],
      tools: [
        { id: 'send_message', type: 'mcp', def: { server: '@slack', tool: 'slack_post_message' } },
      ],
      resolvedPlugins: [
        {
          id: 'slack-mcp', name: 'Slack', provider: 'claude',
          repository: 'https://example', skills: [], serverIds: ['slack'],
        },
        {
          id: 'databricks', name: 'Databricks', provider: 'claude',
          repository: 'https://example', skills: [], serverIds: ['databricks'],
        },
      ],
    };
    expect(collectOrphanPluginServerWarnings(caps)).toEqual({ databricks: ['databricks'] });
  });
});

describe('inline skill quality validation', () => {
  it('warns when inline skill has no frontmatter', () => {
    const caps: Capabilities = {
      skills: [
        { id: 'simple', type: 'inline', def: { content: '# Hello\nSome content.' } },
      ],
      servers: [],
      tools: [],
    };
    expect(collectInlineSkillQualityWarnings(caps)).toEqual([
      'Skill "simple" is inline but missing frontmatter. Add a YAML frontmatter block with a \'description\' field.'
    ]);
  });

  it('warns when description is too short', () => {
    const caps: Capabilities = {
      skills: [
        { id: 'short', type: 'inline', def: { content: '---\ndescription: short\n---\n# Content' } },
      ],
      servers: [],
      tools: [],
    };
    const warnings = collectInlineSkillQualityWarnings(caps);
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0]).toMatch(/very short description/);
  });

  it('does not warn when description is adequate', () => {
    const caps: Capabilities = {
      skills: [
        { id: 'good', type: 'inline', def: { content: '---\ndescription: A very long description that is definitely longer than fifty characters to pass the quality check\n---\n# Content' } },
      ],
      servers: [],
      tools: [],
    };
    expect(collectInlineSkillQualityWarnings(caps)).toEqual([]);
  });

  it('warns when skill content is too large', () => {
    const longContent = '---\ndescription: A long skill\n---\n' + Array(250).fill('Line').join('\n');
    const caps: Capabilities = {
      skills: [
        { id: 'large', type: 'inline', def: { content: longContent } },
      ],
      servers: [],
      tools: [],
    };
    const warnings = collectInlineSkillQualityWarnings(caps);
    expect(warnings.some(w => w.includes('200 lines'))).toBeTruthy();
  });
});
