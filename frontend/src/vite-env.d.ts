/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The admin URL as the browser reaches it; set in docker-compose.yml. */
  readonly VITE_ADMIN_URL?: string
}
