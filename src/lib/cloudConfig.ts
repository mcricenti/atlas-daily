/**
 * Where the cloud saving API lives. On the Cloudflare Pages site it is the same
 * site (/api). The GitHub Pages copy has no server of its own, so its build sets
 * VITE_CLOUD_API to the Cloudflare address (see .github/workflows/pages.yml).
 */
export const CLOUD_API: string =
  (import.meta.env.VITE_CLOUD_API as string | undefined) || `${import.meta.env.BASE_URL}api`
