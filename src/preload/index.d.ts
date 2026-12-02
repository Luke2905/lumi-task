import type { LumiApi } from './index'

declare global {
  interface Window {
    api: LumiApi
  }
}
