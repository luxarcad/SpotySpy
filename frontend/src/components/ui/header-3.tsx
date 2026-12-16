import React from 'react'
import { createPortal } from 'react-dom'
import {
  AudioWaveform,
  BarChart3,
  Clock,
  Disc3,
  Heart,
  ListMusic,
  Lock,
  LogOut,
  Music2,
  SlidersHorizontal,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MenuToggleIcon } from '@/components/ui/menu-toggle-icon'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu'
import { cn } from '@/lib/utils'

export type NavRoute =
  | 'home'
  | 'favorites'
  | 'playlists'
  | 'history'
  | 'stats'
  | 'upload'
  | 'equalizer'

type LinkItem = {
  title: string
  route: NavRoute
  icon: LucideIcon
  description?: string
}

export interface HeaderProps {
  username?: string | null
  activeRoute?: NavRoute
  onNavigate?: (route: NavRoute) => void
  onOpenAuth?: (mode: 'login' | 'register') => void
  onLogout?: () => void
}

export function Header({
  username,
  activeRoute = 'home',
  onNavigate,
  onOpenAuth,
  onLogout,
}: HeaderProps) {
  const [open, setOpen] = React.useState(false)
  const scrolled = useScroll(10)

  React.useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const handleNav = (route: NavRoute, e?: React.MouseEvent) => {
    e?.preventDefault()
    setOpen(false)
    onNavigate?.(route)
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full border-b border-white/10 bg-[#090a12]/75 backdrop-blur-xl transition-colors',
        scrolled && 'bg-[#090a12]/90 shadow-[0_8px_32px_rgba(0,0,0,0.45)]',
      )}
    >
      <nav className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex cursor-pointer items-center gap-3 rounded-xl p-1.5 text-left transition hover:bg-white/5"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#ff4ecd] to-[#7f5cff] text-white shadow-[0_8px_24px_rgba(127,92,255,0.4)]">
              <Music2 className="size-5" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-base font-bold tracking-tight text-white">Spotyspy</span>
              <span className="text-[10px] font-semibold tracking-widest text-[#ff4ecd] uppercase">
                Aris Edition
              </span>
            </span>
          </button>

          <NavigationMenu className="hidden md:flex">
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuTrigger className="bg-transparent text-white/85 hover:bg-white/10 hover:text-white">
                  Explorar
                </NavigationMenuTrigger>
                <NavigationMenuContent className="border-white/10 bg-[#121321]/95 p-2 backdrop-blur-xl">
                  <ul className="grid w-[460px] grid-cols-2 gap-2">
                    {exploreLinks.map((item) => (
                      <li key={item.route}>
                        <ListItem
                          {...item}
                          active={activeRoute === item.route}
                          onClick={(e) => handleNav(item.route, e)}
                        />
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger className="bg-transparent text-white/85 hover:bg-white/10 hover:text-white">
                  Estudio &amp; Audio
                </NavigationMenuTrigger>
                <NavigationMenuContent className="border-white/10 bg-[#121321]/95 p-2 backdrop-blur-xl">
                  <ul className="grid w-[360px] gap-2">
                    {studioLinks.map((item) => (
                      <li key={item.route}>
                        <ListItem
                          {...item}
                          active={activeRoute === item.route}
                          onClick={(e) => handleNav(item.route, e)}
                        />
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink asChild>
                  <button
                    type="button"
                    onClick={() => handleNav('stats')}
                    className={cn(
                      'rounded-md px-3 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white',
                      activeRoute === 'stats' && 'text-[#ff4ecd]',
                    )}
                  >
                    Tu Resumen
                  </button>
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {username ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#58e6a9]/30 bg-[#58e6a9]/10 px-3 py-1 text-xs font-semibold text-[#9af4ce]">
                <Lock className="size-3" /> Privada
              </span>
              <span className="max-w-[140px] truncate text-sm text-white/70">{username}</span>
              <Button
                variant="outline"
                size="icon"
                onClick={onLogout}
                aria-label="Cerrar sesión"
                className="border-white/15 bg-white/5 text-white hover:border-[#ff4ecd]/50 hover:bg-white/10"
              >
                <LogOut className="size-4" />
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => onOpenAuth?.('login')}
                className="border-white/15 bg-white/5 text-white hover:bg-white/10"
              >
                Iniciar sesión
              </Button>
              <Button
                onClick={() => onOpenAuth?.('register')}
                className="bg-gradient-to-r from-[#ff4ecd] to-[#7f5cff] text-white shadow-[0_6px_20px_rgba(255,78,205,0.35)] hover:opacity-90"
              >
                Crear cuenta
              </Button>
            </>
          )}
        </div>

        <Button
          size="icon"
          variant="outline"
          onClick={() => setOpen(!open)}
          className="border-white/15 bg-white/5 text-white md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label="Abrir menú"
        >
          <MenuToggleIcon open={open} className="size-5" duration={300} />
        </Button>
      </nav>

      <MobileMenu open={open} className="flex flex-col justify-between gap-4 overflow-y-auto">
        <div className="flex flex-col gap-y-2">
          <span className="px-2 text-xs font-bold tracking-wider text-white/50 uppercase">
            Explorar
          </span>
          {exploreLinks.map((link) => (
            <ListItem
              key={link.route}
              {...link}
              active={activeRoute === link.route}
              onClick={(e) => handleNav(link.route, e)}
            />
          ))}
          <span className="mt-2 px-2 text-xs font-bold tracking-wider text-white/50 uppercase">
            Estudio &amp; Audio
          </span>
          {studioLinks.map((link) => (
            <ListItem
              key={link.route}
              {...link}
              active={activeRoute === link.route}
              onClick={(e) => handleNav(link.route, e)}
            />
          ))}
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
          {username ? (
            <Button
              variant="outline"
              onClick={() => {
                setOpen(false)
                onLogout?.()
              }}
              className="w-full border-white/15 bg-white/5 text-white"
            >
              <LogOut className="mr-2 size-4" /> Cerrar sesión ({username})
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setOpen(false)
                  onOpenAuth?.('login')
                }}
                className="w-full border-white/15 bg-white/5 text-white"
              >
                Iniciar sesión
              </Button>
              <Button
                onClick={() => {
                  setOpen(false)
                  onOpenAuth?.('register')
                }}
                className="w-full bg-gradient-to-r from-[#ff4ecd] to-[#7f5cff] text-white"
              >
                Crear cuenta
              </Button>
            </>
          )}
        </div>
      </MobileMenu>
    </header>
  )
}

type MobileMenuProps = React.ComponentProps<'div'> & { open: boolean }

function MobileMenu({ open, children, className, ...props }: MobileMenuProps) {
  if (!open || typeof window === 'undefined') return null

  return createPortal(
    <div
      id="mobile-menu"
      className="fixed top-16 right-0 bottom-0 left-0 z-40 flex flex-col overflow-hidden border-t border-white/10 bg-[#090a12]/95 backdrop-blur-xl md:hidden"
    >
      <div className={cn('size-full p-4', className)} {...props}>
        {children}
      </div>
    </div>,
    document.body,
  )
}

function ListItem({
  title,
  description,
  icon: Icon,
  active,
  onClick,
}: LinkItem & { active?: boolean; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <a
      href={`#${title.toLowerCase()}`}
      onClick={onClick}
      className={cn(
        'flex w-full flex-row items-center gap-x-3 rounded-xl p-2.5 transition hover:bg-white/10',
        active && 'bg-white/10 ring-1 ring-[#ff4ecd]/40',
      )}
    >
      <div className="flex aspect-square size-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#ff4ecd]">
        <Icon className="size-5" />
      </div>
      <div className="flex flex-col items-start justify-center">
        <span className="text-sm font-medium text-white">{title}</span>
        {description ? <span className="text-xs text-white/55">{description}</span> : null}
      </div>
    </a>
  )
}

const exploreLinks: LinkItem[] = [
  {
    title: 'Mi música',
    route: 'home',
    description: 'Catálogo completo y reproducción',
    icon: Disc3,
  },
  {
    title: 'Favoritas',
    route: 'favorites',
    description: 'Tus canciones guardadas con corazón',
    icon: Heart,
  },
  {
    title: 'Playlists',
    route: 'playlists',
    description: 'Colecciones personalizadas y ordenables',
    icon: ListMusic,
  },
  {
    title: 'Historial',
    route: 'history',
    description: 'Retoma justo donde lo dejaste',
    icon: Clock,
  },
]

const studioLinks: LinkItem[] = [
  {
    title: 'Subir MP3',
    route: 'upload',
    description: 'Añade pistas con lectura ID3 automática',
    icon: Upload,
  },
  {
    title: 'Ecualizador & FX',
    route: 'equalizer',
    description: 'Visualizador y bandas de frecuencia',
    icon: SlidersHorizontal,
  },
  {
    title: 'Tu Resumen',
    route: 'stats',
    description: 'Top canciones y minutos escuchados',
    icon: BarChart3,
  },
  {
    title: 'Visualizador Live',
    route: 'home',
    description: 'Espectro reactivo en tiempo real',
    icon: AudioWaveform,
  },
]

function useScroll(threshold: number) {
  const [scrolled, setScrolled] = React.useState(false)

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [threshold])

  return scrolled
}