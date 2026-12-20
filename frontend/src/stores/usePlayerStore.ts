import { create } from 'zustand'
import { libraryApi, playlistsApi, tracksApi } from '@/lib/api'
import type { PlaylistSummary, Track } from '@/types/music'

export type RepeatMode = 'off' | 'all' | 'one'

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const
export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0],
  'Aris Neon': [4, 2, -1, 3, 5],
  'Bass Boost': [7, 4, 0, 1, 2],
  Vocal: [-2, 1, 5, 4, 1],
  Electronic: [5, 3, -2, 4, 6],
}

interface PlayerState {
  tracks: Track[]
  playlists: PlaylistSummary[]
  queue: Track[]
  currentTrack: Track | null
  isPlaying: boolean
  currentTime: number
  duration: number
  seekRequest: number | null
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode
  eqGains: number[]
  eqPreset: string
  visualizerMode: 'bars' | 'wave'
  analyser: AnalyserNode | null

  loadWorkspace: () => Promise<void>
  playTrack: (track: Track, customQueue?: Track[]) => void
  togglePlay: () => void
  setIsPlaying: (playing: boolean) => void
  next: () => void
  prev: () => void
  requestSeek: (seconds: number) => void
  clearSeekRequest: () => void
  setProgress: (currentTime: number, duration: number) => void
  setVolume: (volume: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  setEqBand: (index: number, db: number) => void
  applyEqPreset: (presetName: string) => void
  setVisualizerMode: (mode: 'bars' | 'wave') => void
  setAnalyser: (node: AnalyserNode | null) => void
  toggleFavorite: (trackId: number) => Promise<void>
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  tracks: [],
  playlists: [],
  queue: [],
  currentTrack: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  seekRequest: null,
  volume: 0.85,
  muted: false,
  shuffle: false,
  repeat: 'off',
  eqGains: [...EQ_PRESETS['Aris Neon']],
  eqPreset: 'Aris Neon',
  visualizerMode: 'bars',
  analyser: null,

  loadWorkspace: async () => {
    const [tracks, playlists] = await Promise.all([
      tracksApi.list(),
      playlistsApi.list(),
    ])
    set((state) => ({
      tracks,
      playlists,
      queue: state.queue.length ? state.queue : tracks,
      currentTrack: state.currentTrack ?? tracks[0] ?? null,
    }))
  },

  playTrack: (track, customQueue) => {
    const state = get()
    const queue = customQueue ?? (state.queue.length ? state.queue : state.tracks)
    set({
      currentTrack: track,
      queue,
      isPlaying: true,
      currentTime: 0,
      duration: track.duration_seconds || 0,
    })
  },

  togglePlay: () => {
    if (!get().currentTrack) return
    set((s) => ({ isPlaying: !s.isPlaying }))
  },

  setIsPlaying: (playing) => set({ isPlaying: playing }),

  next: () => {
    const { queue, currentTrack, shuffle, repeat } = get()
    if (!queue.length) return
    if (repeat === 'one' && currentTrack) {
      set({ seekRequest: 0, isPlaying: true })
      return
    }
    const idx = currentTrack ? queue.findIndex((t) => t.id === currentTrack.id) : -1
    if (shuffle && queue.length > 1) {
      let rand = Math.floor(Math.random() * queue.length)
      if (rand === idx) rand = (rand + 1) % queue.length
      set({ currentTrack: queue[rand], isPlaying: true, currentTime: 0 })
      return
    }
    const nextIdx = idx + 1
    if (nextIdx >= queue.length) {
      if (repeat === 'all') {
        set({ currentTrack: queue[0], isPlaying: true, currentTime: 0 })
      } else {
        set({ isPlaying: false })
      }
      return
    }
    set({ currentTrack: queue[nextIdx], isPlaying: true, currentTime: 0 })
  },

  prev: () => {
    const { queue, currentTrack, currentTime } = get()
    if (!queue.length) return
    if (currentTime > 3) {
      set({ seekRequest: 0 })
      return
    }
    const idx = currentTrack ? queue.findIndex((t) => t.id === currentTrack.id) : 0
    const prevIdx = (idx - 1 + queue.length) % queue.length
    set({ currentTrack: queue[prevIdx], isPlaying: true, currentTime: 0 })
  },

  requestSeek: (seconds) => set({ seekRequest: Math.max(0, seconds) }),
  clearSeekRequest: () => set({ seekRequest: null }),
  setProgress: (currentTime, duration) => set({ currentTime, duration }),
  setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)), muted: volume === 0 }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
  cycleRepeat: () =>
    set((s) => ({
      repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off',
    })),

  setEqBand: (index, db) =>
    set((s) => {
      const next = [...s.eqGains]
      next[index] = Math.max(-12, Math.min(12, db))
      return { eqGains: next, eqPreset: 'Custom' }
    }),

  applyEqPreset: (presetName) => {
    const preset = EQ_PRESETS[presetName]
    if (!preset) return
    set({ eqGains: [...preset], eqPreset: presetName })
  },

  setVisualizerMode: (mode) => set({ visualizerMode: mode }),
  setAnalyser: (node) => set({ analyser: node }),

  toggleFavorite: async (trackId) => {
    const res = await libraryApi.toggleFavorite(trackId)
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, is_favorite: res.is_favorite } : t)),
      queue: s.queue.map((t) => (t.id === trackId ? { ...t, is_favorite: res.is_favorite } : t)),
      currentTrack:
        s.currentTrack?.id === trackId
          ? { ...s.currentTrack, is_favorite: res.is_favorite }
          : s.currentTrack,
    }))
  },
}))