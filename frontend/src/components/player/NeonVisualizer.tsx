import { useEffect, useRef } from 'react'
import { usePlayerStore } from '@/stores/usePlayerStore'

export function NeonVisualizer({ height = 110 }: { height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const analyser = usePlayerStore((s) => s.analyser)
  const mode = usePlayerStore((s) => s.visualizerMode)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    const bufferLength = analyser ? analyser.frequencyBinCount : 64
    const data = new Uint8Array(bufferLength)

    const draw = () => {
      rafId = requestAnimationFrame(draw)
      const dpr = window.devicePixelRatio || 1
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr
        canvas.height = h * dpr
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const grad = ctx.createLinearGradient(0, h, w, 0)
      grad.addColorStop(0, '#ff4ecd')
      grad.addColorStop(0.55, '#7f5cff')
      grad.addColorStop(1, '#58e6a9')

      if (mode === 'wave') {
        if (analyser) analyser.getByteTimeDomainData(data)
        else data.fill(128)

        ctx.lineWidth = 2.5
        ctx.strokeStyle = grad
        ctx.shadowColor = '#ff4ecd'
        ctx.shadowBlur = 14
        ctx.beginPath()
        const slice = w / bufferLength
        for (let i = 0; i < bufferLength; i++) {
          const v = data[i] / 128
          const y = (v * h) / 2
          if (i === 0) ctx.moveTo(0, y)
          else ctx.lineTo(i * slice, y)
        }
        ctx.stroke()
        ctx.shadowBlur = 0
        return
      }

      if (analyser) analyser.getByteFrequencyData(data)
      else data.fill(8)

      const bars = 48
      const step = Math.max(1, Math.floor(bufferLength / bars))
      const barW = w / bars

      ctx.shadowColor = 'rgba(255, 78, 205, 0.45)'
      ctx.shadowBlur = 12
      ctx.fillStyle = grad

      for (let i = 0; i < bars; i++) {
        const val = data[i * step] / 255
        const barH = Math.max(4, val * (h - 8))
        const x = i * barW + 2
        const y = h - barH
        ctx.beginPath()
        ctx.roundRect(x, y, Math.max(2, barW - 4), barH, 4)
        ctx.fill()
      }
      ctx.shadowBlur = 0
    }

    rafId = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafId)
  }, [analyser, mode])

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      className="w-full rounded-2xl border border-white/10 bg-[#090a12]/60"
      aria-label="Visualizador de audio neón"
    />
  )
}