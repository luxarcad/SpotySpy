import { useState } from 'react'
import { Header, type NavRoute } from '@/components/ui/header-3'
import ReadingMorphCard from '@/components/ui/reading-morph-card'

export default function App() {
  const [route, setRoute] = useState<NavRoute>('home')

  return (
    <div className="min-h-dvh text-white">
      <Header 
        username="Arata69"
        activeRoute={route}
        onNavigate={setRoute}
        onOpenAuth={(mode) => console.log('Abrir modal', mode)}
        onLogout={() => console.log('Cerrar sesion')}/>

        <main className='mx-auto flex max-w-6xl flex-col items-center justify-center gap-8 px-4 py-12'>
          <div className='text-center'>
            <span className="text-xs font-bold tracking-[0.2em] text-[#ff4ecd] uppercase">
              Vista actual: {route}
            </span>
            <h1 className='mt-2 text-3xl font-bold tracking-tight sm:text-4xl'>
              Tu biblioteca privada, al siguiente nivel
            </h1>
          </div>

          <ReadingMorphCard 
            height='min(520px, calc(100svh - 190px))'
            onResume={() => console.log('Reproducir pista destacada')}/>
        </main>
    </div>
  )
}