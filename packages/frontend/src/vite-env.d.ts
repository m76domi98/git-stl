/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Set by vite.config.js from AUTH_MODE: 'dev' or 'github'.
  readonly VITE_AUTH_MODE: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
