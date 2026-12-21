// Cloudflare Pages Function: every /api/* request goes to the cloud saving API.
// It needs a D1 database bound as DB (Pages project → Settings → Bindings).
import { handleSyncRequest, type SyncEnv } from '../../src/server/syncApi'

export const onRequest = (context: { request: Request; env: SyncEnv }) =>
  handleSyncRequest(context.request, context.env)
