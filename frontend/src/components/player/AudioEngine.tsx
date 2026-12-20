import { useEffect, useRef } from 'react'
import { getAuthorizedStreamUrl, libraryApi } from '@/lib/api'
import { EQ_FREQUENCIES, usePlayerStore } from '@/stores/usePlayerStore'

export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const filtersRef = useRef<BiquadFilterNode[]>([])
  const countedTrackRef = useRef<number | null>(null)
  const lastSavedSecRef = useRef<number>(0)

  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const volume = usePlayerStore((s) => s.volume)
  const muted = usePlayerStore((s) => s.muted)
  const seekRequest = usePlayerStore((s) => s.seekRequest)
  const eqGains = usePlayerStore((s) => s.eqGains)
  const setProgress = usePlayerStore((s) => s.setProgress)
  const clearSeekRequest = usePlayerStore((s) => s.clearSeekRequest)
  const next = usePlayerStore((s) => s.next)
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying)
  const setAnalyser = usePlayerStore((s) => s.setAnalyser)

  const ensureWebAudio = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (!ctxRef.current) {
      const ctx = new AudioContext()
      const source = ctx.createMediaElementSource(audio)
      const filters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = ctx.createBiquadFilter()
        filter.type =
          idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking'
        filter.frequency.value = freq
        filter.Q.value = 1.1
        filter.gain.value = eqGains[idx] ?? 0
        return filter
      })
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.82

      source.connect(filters[0])
      for (let i = 0; i < filters.length - 1; i++) {
        filters[i].connect(filters[i + 1])
      }
      filters[filters.length - 1].connect(analyser)
      analyser.connect(ctx.destination)

      ctxRef.current = ctx
      filtersRef.current = filters
      setAnalyser(analyser)
    }

    if (ctxRef.current.state === 'suspended') {
      await ctxRef.current.resume()
    }
  }

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return

    const streamSrc = getAuthorizedStreamUrl(currentTrack.stream_url)
    if (audio.dataset.trackId !== String(currentTrack.id)) {
      audio.dataset.trackId = String(currentTrack.id)
      audio.src = streamSrc
      countedTrackRef.current = null
      lastSavedSecRef.current = 0
    }

    if (isPlaying) {
      void ensureWebAudio().then(() =>
        audio.play().catch(() => {
          setIsPlaying(false)
        }),
      )
    } else {
      audio.pause()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id, isPlaying])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = muted ? 0 : volume
  }, [volume, muted])

  useEffect(() => {
    if (seekRequest === null || !audioRef.current) return
    audioRef.current.currentTime = seekRequest
    clearSeekRequest()
  }, [seekRequest, clearSeekRequest])

  useEffect(() => {
    filtersRef.current.forEach((filter, idx) => {
      filter.gain.value = eqGains[idx] ?? 0
    })
  }, [eqGains])

  return (
    <audio
      ref={audioRef}
      crossOrigin="anonymous"
      preload="metadata"
      onTimeUpdate={(e) => {
        const audio = e.currentTarget
        const sec = Math.floor(audio.currentTime)
        setProgress(audio.currentTime, Number.isFinite(audio.duration) ? audio.duration : 0)

        if (!currentTrack) return
        if (sec >= 5 && countedTrackRef.current !== currentTrack.id) {
          countedTrackRef.current = currentTrack.id
          lastSavedSecRef.current = sec
          void libraryApi.recordHistory(currentTrack.id, sec, true).catch(() => {})
        } else if (sec - lastSavedSecRef.current >= 15) {
          lastSavedSecRef.current = sec
          void libraryApi.recordHistory(currentTrack.id, sec, false).catch(() => {})
        }
      }}
      onEnded={() => next()}
    />
  )
}