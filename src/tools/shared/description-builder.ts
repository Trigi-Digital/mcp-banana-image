/**
 * Tool Description Builder
 *
 * Builds ADR-003 compliant tool descriptions for MCP tools.
 * Ensures consistent formatting for AI agent tool selection.
 *
 * @module tools/shared/description-builder
 */

/**
 * Exclusion entry for NOT for section
 */
export interface NotForEntry {
  /** What this tool should NOT be used for */
  scenario: string
  /** Which tool to use instead */
  alternative: string
}

/**
 * Configuration for building a tool description
 * Following ADR-003 template requirements
 */
export interface ToolDescriptionConfig {
  /** One-sentence use case description for AI agent selection */
  useCase: string
  /** List of scenarios when this tool should be used */
  whenToUse: string[]
  /** List of exclusions with alternatives */
  notFor: NotForEntry[]
  /** Sample natural language request */
  example: string
  /** Optional chaining instruction for tool orchestration */
  chainWith?: string
}

/**
 * Builds an ADR-003 compliant tool description string
 *
 * Format:
 * ```
 * {One-sentence use case description}
 *
 * Use this when:
 * - {Scenario 1}
 * - {Scenario 2}
 *
 * NOT for:
 * - {Exclusion 1} (use {alternative} instead)
 *
 * Example: "{Sample request}"
 * ```
 *
 * @param config - The tool description configuration
 * @returns Formatted description string
 */
export function buildToolDescription(config: ToolDescriptionConfig): string {
  const { useCase, whenToUse, notFor, example, chainWith } = config

  const lines: string[] = []

  lines.push(useCase)
  lines.push('')

  lines.push('Use this when:')
  for (const scenario of whenToUse) {
    lines.push(`- ${scenario}`)
  }

  if (notFor.length > 0) {
    lines.push('')
    lines.push('NOT for:')
    for (const entry of notFor) {
      lines.push(`- ${entry.scenario} (use ${entry.alternative} instead)`)
    }
  }

  if (chainWith) {
    lines.push('')
    lines.push('Chain with:')
    lines.push(chainWith)
  }

  lines.push('')
  lines.push(`Example: "${example}"`)

  return lines.join('\n').trim()
}
