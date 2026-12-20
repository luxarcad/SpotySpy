import { useEffect, useState } from 'react'
import {
  Disc3,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  FavouriteIcon,
  Home01Icon,
  MusicNote03Icon,
  Playlist01Icon,
  Settings02Icon,
} from '@hugeicons/core-free-icons'
import { AudioEngine } from '@/components/player/AudioEngine'
import { NeonVisualizer } from '@/components/player/NeonVisualizer'
import BranchedMenu from '@/components/ui/BranchedMenu'
import { Header, type NavRoute } from '@/components/ui/header-3'
import Loader from '@/components/ui/loader'
import ReadingMorphCard from '@/components/ui/reading-morph-card'
import { SplitField } from '@/components/ui/split-field'
import { useAuthStore } from '@/stores/useAuthStore'
import { EQ_FREQUENCIES, EQ_PRESETS, usePlayerStore } from '@/stores/usePlayerStore'

const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function App() {
  const { user, isBootstrapping, isPreparingWorkspace, bootstrap, login, register, finishPreparing, logout } =
    useAuthStore()
  const {
    tracks,
    playlists,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    eqGains,
    eqPreset,
    visualizerMode,
    loadWorkspace,
    playTrack,
    togglePlay,
    next,
    prev,
    requestSeek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setEqBand,
    applyEqPreset,
    setVisualizerMode,
    toggleFavorite,
  } = usePlayerStore()

  const [route, setRoute] = useState<NavRoute>('home')
  const [socialNotice, setSocialNotice] = useState('')

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => {
    if (!user) return
    void loadWorkspace().finally(() => {
      setTimeout(() => finishPreparing(), 650)
    })
  }, [user, loadWorkspace, finishPreparing])

  if (isBootstrapping) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader title="Verificando sesión..." subtitle="Conectando con Spotyspy" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="relative grid min-h-dvh place-items-center px-4 py-10">
        {socialNotice ? (
          <div className="fixed top-5 z-20 rounded-full border border-white/15 bg-[#141526]/95 px-4 py-2 text-xs text-white shadow-lg backdrop-blur-md">
            {socialNotice}
          </div>
        ) : null}
        <SplitField
          onLogin={({ identifier, password }) => login(identifier, password)}
          onRegister={({ username, email, password }) => register(username, email, password)}
          onSocialLogin={(provider) => {
            setSocialNotice(`Inicio con ${provider === 'google' ? 'Google' : 'Meta'} pendiente de configurar en FastAPI OAuth.`)
            setTimeout(() => setSocialNotice(''), 3000)
          }}
        />
      </div>
    )
  }

  if (isPreparingWorkspace) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader
          title={`Hola, ${user.username}`}
          subtitle="Cargando tus canciones, portadas y ecualizador..."
          size="lg"
        />
      </div>
    )
  }

  const featured = currentTrack ?? tracks[0]
  const visibleTracks = route === 'favorites' ? tracks.filter((t) => t.is_favorite) : tracks

  return (
    <div className="flex min-h-dvh flex-col pb-24 text-white">
      <AudioEngine />

      <Header
        username={user.username}
        activeRoute={route}
        onNavigate={setRoute}
        onLogout={logout}
      />

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden rounded-2xl border border-white/10 bg-[#121321]/70 p-4 backdrop-blur-xl lg:block">
          <BranchedMenu
            defaultOpen={[0, 1]}
            defaultActive={route}
            accentColor="#ff4ecd"
            lineColor="rgba(255,255,255,0.14)"
            onSelect={(value) => {
              if (value.startsWith('pl:')) return
              setRoute(value as NavRoute)
            }}
            items={[
              {
                label: 'Explorar',
                children: [
                  { value: 'home', label: 'Mi música', icon: Home01Icon },
                  { value: 'favorites', label: 'Favoritas', icon: FavouriteIcon },
                  { value: 'playlists', label: 'Playlists', icon: Playlist01Icon },
                ],
              },
              {
                label: 'Audio & Estudio',
                children: [
                  { value: 'equalizer', label: 'Ecualizador', icon: Settings02Icon },
                  { value: 'upload', label: 'Subir MP3', icon: MusicNote03Icon },
                ],
              },
              ...(playlists.length
                ? [
                    {
                      label: 'Tus Playlists',
                      children: playlists.map((p) => ({
                        value: `pl:${p.id}`,
                        label: `${p.name} (${p.track_count})`,
                        icon: <ListMusic className="size-4" />,
                      })),
                    },
                  ]
                : []),
            ]}
          />
        </aside>

        <main className="space-y-6">
          {route === 'equalizer' ? (
            <section className="space-y-5 rounded-3xl border border-white/10 bg-[#121321]/75 p-6 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-5 text-[#ff4ecd]" />
                  <h2 className="text-xl font-semibold">Ecualizador de 5 Bandas</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(EQ_PRESETS).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => applyEqPreset(preset)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        eqPreset === preset
                          ? 'bg-gradient-to-r from-[#ff4ecd] to-[#7f5cff] text-white'
                          : 'border border-white/10 bg-white/5 text-white/70 hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-4 pt-2">
                {EQ_FREQUENCIES.map((freq, idx) => (
                  <div key={freq} className="flex flex-col items-center gap-2">
                    <span className="text-xs font-medium text-[#58e6a9] tabular-nums">
                      {eqGains[idx] > 0 ? `+${eqGains[idx]}` : eqGains[idx]} dB
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={eqGains[idx]}
                      onChange={(e) => setEqBand(idx, Number(e.target.value))}
                      className="h-28 accent-[#ff4ecd] [writing-mode:vertical-lr] [direction:rtl]"
                    />
                    <span className="text-xs text-white/60">
                      {freq >= 1000 ? `${freq / 1000}kHz` : `${freq}Hz`}
                    </span>
                  </div>
                ))}
              </div>

              <NeonVisualizer height={130} />
            </section>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[auto_1fr]">
              {featured ? (
                <ReadingMorphCard
                  width="min(420px, 100%)"
                  height="490px"
                  title={featured.title}
                  author={featured.artist}
                  resumeLabel={isPlaying && currentTrack?.id === featured.id ? 'Pausar' : 'Reproducir'}
                  scenes={[
                    { src: featured.cover_url || '/covers/cover1.png', alt: featured.title },
                    ...tracks
                      .filter((t) => t.id !== featured.id && t.cover_url)
                      .slice(0, 4)
                      .map((t) => ({ src: t.cover_url, alt: t.title })),
                  ]}
                  stats={[
                    { value: formatTime(featured.duration_seconds), label: 'Duración' },
                    { value: featured.genre || 'Music', label: 'Género' },
                    { value: featured.is_favorite ? 'Sí ♥' : 'No', label: 'Favorita' },
                    { value: featured.album || 'Single', label: 'Álbum', restOnly: true },
                  ]}
                  onResume={() =>
                    currentTrack?.id === featured.id ? togglePlay() : playTrack(featured, visibleTracks)
                  }
                />
              ) : null}

              <section className="space-y-4 rounded-3xl border border-white/10 bg-[#121321]/75 p-5 backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <Disc3 className="size-5 text-[#ff4ecd]" />
                    {route === 'favorites' ? 'Tus Favoritas' : 'Catálogo'} ({visibleTracks.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setVisualizerMode(visualizerMode === 'bars' ? 'wave' : 'bars')}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80 hover:bg-white/10"
                  >
                    Modo: {visualizerMode === 'bars' ? 'Barras' : 'Onda'}
                  </button>
                </div>

                <NeonVisualizer height={96} />

                <ul className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
                  {visibleTracks.map((track) => {
                    const active = currentTrack?.id === track.id
                    return (
                      <li
                        key={track.id}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2 transition ${
                          active ? 'bg-white/12 ring-1 ring-[#ff4ecd]/40' : 'hover:bg-white/8'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => playTrack(track, visibleTracks)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <img
                            src={track.cover_url || '/covers/cover1.png'}
                            alt={track.title}
                            className="size-11 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className={`truncate text-sm font-medium ${active ? 'text-[#ff4ecd]' : 'text-white'}`}>
                              {track.title}
                            </p>
                            <p className="truncate text-xs text-white/55">{track.artist}</p>
                          </div>
                        </button>
                        <span className="text-xs text-white/50 tabular-nums">
                          {formatTime(track.duration_seconds)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void toggleFavorite(track.id)}
                          aria-label="Favorita"
                          className="p-1.5 text-white/60 transition hover:text-[#ff4ecd]"
                        >
                          <Heart className={`size-4 ${track.is_favorite ? 'fill-[#ff4ecd] text-[#ff4ecd]' : ''}`} />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Barra Reproductora Persistente */}
      <footer className="fixed right-0 bottom-0 left-0 z-40 border-t border-white/10 bg-[#090a12]/90 px-4 py-3 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {currentTrack?.cover_url ? (
              <img src={currentTrack.cover_url} alt={currentTrack.title} className="size-12 rounded-xl object-cover" />
            ) : null}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{currentTrack?.title ?? 'Sin reproducción'}</p>
              <p className="truncate text-xs text-white/55">{currentTrack?.artist ?? 'Spotyspy'}</p>
            </div>
          </div>

          <div className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex items-center gap-4">
              <button type="button" onClick={toggleShuffle} className={shuffle ? 'text-[#ff4ecd]' : 'text-white/60'}>
                <Shuffle className="size-4" />
              </button>
              <button type="button" onClick={prev} className="text-white/80 hover:text-white">
                <SkipBack className="size-5" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="grid size-10 place-items-center rounded-full bg-gradient-to-r from-[#ff4ecd] to-[#7f5cff] text-white shadow-[0_6px_20px_rgba(255,78,205,0.45)]"
              >
                {isPlaying ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}
              </button>
              <button type="button" onClick={next} className="text-white/80 hover:text-white">
                <SkipForward className="size-5" />
              </button>
              <button type="button" onClick={cycleRepeat} className={repeat !== 'off' ? 'text-[#58e6a9]' : 'text-white/60'}>
                <Repeat className="size-4" />
              </button>
            </div>

            <div className="flex w-full max-w-md items-center gap-2 text-[11px] text-white/55 tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={duration || 1}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => requestSeek(Number(e.target.value))}
                className="h-1 flex-1 accent-[#ff4ecd]"
              />
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="hidden flex-1 items-center justify-end gap-2 sm:flex">
            <button type="button" onClick={toggleMute} className="text-white/70 hover:text-white">
              {muted || volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-24 accent-[#7f5cff]"
            />
          </div>
        </div>
      </footer>
    </div>
  )
}