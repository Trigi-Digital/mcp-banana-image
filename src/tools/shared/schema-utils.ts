/**
 * Schema Utilities
 *
 * Provides utilities for converting Zod schemas to MCP-compatible JSON schemas.
 * Uses Zod v4's built-in toJSONSchema for proper schema conversion.
 *
 * @module tools/shared/schema-utils
 */

import type { Tool } from '@modelcontextprotocol/sdk/types.js'
import { type ZodSchema, z } from 'zod'

/**
 * Converts a Zod schema to an MCP-compatible inputSchema
 *
 * Uses Zod v4's built-in toJSONSchema function which properly handles
 * schemas with .refine() and other advanced features.
 *
 * @param zodSchema - The Zod schema to convert
 * @param _name - Name of the schema (kept for API compatibility, not used in Zod v4)
 * @returns MCP Tool inputSchema format
 */
export function zodToMcpInputSchema(zodSchema: ZodSchema, _name: string): Tool['inputSchema'] {
  // Use Zod v4's built-in toJSONSchema
  const jsonSchema = z.toJSONSchema(zodSchema)

  // zodToJSONSchema returns an object with the schema properties
  if (typeof jsonSchema !== 'object' || jsonSchema === null) {
    return { type: 'object' } as Tool['inputSchema']
  }

  const schemaObj = jsonSchema as Record<string, unknown>

  // Remove metadata fields that MCP doesn't need
  const { $schema: _schema, additionalProperties: _ap, ...rest } = schemaObj

  // Ensure we have the required fields for MCP
  const result: Record<string, unknown> = {
    type: rest['type'] ?? 'object',
    ...rest,
  }

  return result as Tool['inputSchema']
}
