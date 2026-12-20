// HaryAI HTTP calls made by the worker (panels have no network). Reading the balance costs
// nothing. Nothing is sent anywhere but the HaryAI API.
import { BASE_URL } from './haryai.generated'

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function call(path: string, key: string | null): Promise<any> {
  const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': 'orca-plugin-haryai' }
  if (key) headers.Authorization = `Bearer ${key}`
  let response: Response
  try {
    response = await fetch(BASE_URL + path, { headers, signal: AbortSignal.timeout(15000) })
  } catch (error) {
    throw new ApiError(0, `Could not reach ${BASE_URL}: ${(error as Error).message}`)
  }
  let body: any = null
  try {
    body = await response.json()
  } catch {}
  if (!response.ok || body?.success === false) {
    throw new ApiError(response.status, String(body?.error?.message || body?.message || `HTTP ${response.status}`))
  }
  return body
}

let quotaPerUnit: number | null = null

/** The wallet balance in US dollars behind a key, or null when the key may not read it. Throws
 *  ApiError 401 when the gateway doesn't know the key. */
export async function fetchBalance(key: string): Promise<number | null> {
  const usage = await call('/api/usage/token/', key)
  const units = usage?.data?.user_quota?.total_available
  if (typeof units !== 'number') return null
  if (!quotaPerUnit) {
    const status = await call('/api/status', null)
    const perUnit = Number(status?.data?.quota_per_unit)
    if (!(perUnit > 0)) return null
    quotaPerUnit = perUnit
  }
  return units / quotaPerUnit
}

export function formatUsd(value: number): string {
  return value >= 100 ? `$${value.toFixed(0)}` : `$${value.toFixed(2)}`
}
