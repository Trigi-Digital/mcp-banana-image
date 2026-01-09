/**
 * Shared type definitions
 *
 * This file contains common types used across the shared layer.
 * Types here should be fundamental and reusable.
 */

/**
 * Branded type for nominal typing in TypeScript
 * Allows creating distinct types from primitives
 *
 * @example
 * type UserId = Branded<string, 'UserId'>
 * type OrderId = Branded<string, 'OrderId'>
 *
 * const userId: UserId = 'user-123' as UserId
 * const orderId: OrderId = 'order-456' as OrderId
 * // userId and orderId are not assignable to each other
 */
export type Branded<T, Brand extends string> = T & { readonly __brand: Brand }

/**
 * Type guard for checking if a value is defined (not null or undefined)
 * @param value - The value to check
 * @returns True if value is not null or undefined, with type narrowing
 */
export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined
}

/**
 * Type for JSON-serializable values
 */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue }

/**
 * Type for record with string keys and unknown values
 * Use for metadata or context objects
 */
export type Metadata = Record<string, unknown>
