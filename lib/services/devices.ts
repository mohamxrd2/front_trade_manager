import api from '@/lib/api'

/**
 * Appareils connectés à l'application mobile Waelly (jetons Sanctum, 5 au
 * maximum par utilisateur — MOBILE-DECISIONS §6). Le web lui-même n'en fait
 * pas partie (session par cookie) : `is_current` n'est vrai que dans l'app.
 */
export interface ConnectedDevice {
  id: string
  device_id: string | null
  device_name: string
  platform: string | null
  app_version: string | null
  /** UTC, ISO 8601. */
  last_used_at: string | null
  created_at: string | null
  expires_at: string | null
  is_current: boolean
}

interface ApiResponse<T> {
  success: boolean
  message?: string
  data: T
}

/** GET /api/auth/devices — du plus récemment utilisé au plus ancien. */
export async function getDevices(): Promise<ConnectedDevice[]> {
  const response = await api.get<ApiResponse<ConnectedDevice[]>>('/api/auth/devices')
  return response.data.data ?? []
}

/** DELETE /api/auth/devices/{id} — l'appareil devra se reconnecter (ses ventes en attente sont gardées). */
export async function revokeDevice(id: string): Promise<void> {
  await api.delete(`/api/auth/devices/${encodeURIComponent(id)}`)
}
