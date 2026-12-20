import { create } from 'zustand'
import { authApi, registerSessionExpiredHandler, tokenStorage } from '@/lib/api'
import type { User } from '@/types/music'

interface AuthState {
  user: User | null
  isBootstrapping: boolean
  isPreparingWorkspace: boolean
  bootstrap: () => Promise<void>
  login: (identifier: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<void>
  finishPreparing: () => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set, get) => {
  registerSessionExpiredHandler(() => {
    set({ user: null, isPreparingWorkspace: false })
  })

  return {
    user: null,
    isBootstrapping: true,
    isPreparingWorkspace: false,

    bootstrap: async () => {
      if (!tokenStorage.getAccess() && !tokenStorage.getRefresh()) {
        set({ user: null, isBootstrapping: false })
        return
      }
      try {
        const user = await authApi.me()
        set({ user, isBootstrapping: false })
      } catch {
        tokenStorage.clear()
        set({ user: null, isBootstrapping: false })
      }
    },

    login: async (identifier, password) => {
      const data = await authApi.login(identifier, password)
      tokenStorage.setTokens(data.access_token, data.refresh_token)
      set({ user: data.user, isPreparingWorkspace: true })
    },

    register: async (username, email, password) => {
      const data = await authApi.register(username, email, password)
      tokenStorage.setTokens(data.access_token, data.refresh_token)
      set({ user: data.user, isPreparingWorkspace: true })
    },

    finishPreparing: () => {
      if (get().isPreparingWorkspace) {
        set({ isPreparingWorkspace: false })
      }
    },

    logout: () => {
      tokenStorage.clear()
      set({ user: null, isPreparingWorkspace: false })
    },
  }
})