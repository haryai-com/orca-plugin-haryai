// The panel <-> worker contract, read by src/panel.tsx and src/worker.ts.
export {}

declare module 'orca' {
  interface PluginRequests {
    /** Whether a key is saved (never the key itself) and the wallet balance. */
    'state.get': {
      output: {
        hasKey: boolean
        keyHint: string | null
        balance: number | null
        error: string | null
        dashboard: string
      }
    }
    /** Checks the key against the HaryAI API, then keeps it in Orca's encrypted secrets. */
    'key.save': { input: { key: string }; output: { ok: boolean; error: string | null } }
    'key.clear': { output: { ok: boolean } }
  }
  interface PluginPanelEvents {
    'state.changed': {}
  }
}
