import * as React from "react"
import { ChevronLeft, ChevronRight, Play } from "lucide-react"

export interface ReadingStat {
  value: string
  label: string
  /** Se muestra solo en la cara inmersiva (en reposo). */
  restOnly?: boolean
}

export interface ReadingScene {
  src: string
  alt: string
}

export interface ReadingMorphCardProps {
  title?: string
  author?: string
  synopsis?: string
  stats?: ReadingStat[]
  /** La primera escena es la portada principal; el resto forma el carrusel. */
  scenes?: ReadingScene[]
  resumeLabel?: string
  onResume?: () => void
  /** Fuerza una cara: true = expandida, false = inmersiva. */
  open?: boolean
  width?: string
  height?: string
  fontHref?: string | null
  className?: string
}

const FONT_HREF = "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&display=swap"

const DEFAULT_SCENES: ReadingScene[] = [
  { src: "/covers/entre_balas_y_besos.jpg", alt: "Portada principal de Entre Balas y Besos" },
  { src: "/covers/bailando_en_el_caos.jpg", alt: "Portada de Bailando en el Caos" },
  { src: "/covers/cicatrices_de_fuego.jpg", alt: "Portada de Cicatrices de Fuego" },
  { src: "/covers/ritmo_prohibido.jpg", alt: "Portada de Ritmo Prohibido" },
  { src: "/covers/un_mundo_contigo.jpg", alt: "Portada de Un Mundo Contigo" },
]

const DEFAULT_STATS: ReadingStat[] = [
  { value: "03:42", label: "Duración" },
  { value: "24", label: "Reproducciones" },
  { value: "SynthPop", label: "Género" },
  { value: "Hoy", label: "Última vez", restOnly: true },
]

// #region motion
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function seg(x: number, a: number, b: number) {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function springStep(x: number, v: number, target: number, omega: number, dt: number) {
  const d = x - target
  const c = v + omega * d
  const e = Math.exp(-omega * dt)
  return [target + (d + c * dt) * e, (c - omega * (d + c * dt)) * e]
}

export function ringOffset(j: number, s: number, n: number) {
  const k = j + n * Math.round((s - j) / n)
  return k - s
}

export const lead = (p: number, k: number) => 1 - Math.pow(1 - clamp01(p), k)

export function inkCut(y: number, h: number, fb: number) {
  const cut = Math.min(Math.max(fb - y, 0), h)
  return [h - cut, cut]
}
// #endregion motion

type Box = { x: number; y: number; w: number; h: number }
type Geo = {
  frame: [Box, Box]
  title: [Box, Box]
  author: [Box, Box]
  btn: [Box, Box]
  stats: [Box, Box][]
  dividers: Box[]
  synopsis: Box
}

const R_OUT = 22
const INSET = 7
const R_IN = R_OUT - INSET
const OMEGA = 6

const css =
  ".rmc-card{position:relative;flex:none;max-width:100%;overflow:hidden;border-radius:22px;contain:layout paint;isolation:isolate;background:linear-gradient(165deg,#18192e 0%,#0f101d 100%);font-family:Geist,'Inter',ui-sans-serif,system-ui,sans-serif;-webkit-tap-highlight-color:transparent;outline:none;box-shadow:0 28px 60px -24px rgba(0,0,0,.75),0 0 0 1px rgba(255,255,255,.12)}" +
  ".rmc-card *,.rmc-card *::before,.rmc-card *::after{box-sizing:border-box}" +
  ".rmc-card img{max-width:none}" +
  ".rmc-card:focus-visible{box-shadow:0 28px 60px -24px rgba(0,0,0,.75),0 0 0 2px #ff4ecd}" +
  ".rmc-ghost{position:absolute;inset:0;visibility:hidden;pointer-events:none;display:flex;flex-direction:column}" +
  ".rmc-ghost-a{padding:22px 24px 22px;container-type:inline-size}" +
  ".rmc-ghost-a .rmc-head{display:flex;align-items:center;gap:14px}" +
  ".rmc-ghost-a .rmc-headtxt{flex:1;min-width:0}" +
  ".rmc-ghost-a .rmc-gstats{margin-top:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}" +
  ".rmc-ghost-a .rmc-gstat{padding:0 10px 0 14px}" +
  ".rmc-ghost-a .rmc-gstat:first-child{padding-left:0}" +
  ".rmc-ghost-b{padding:7px;container-type:inline-size}" +
  ".rmc-ghost-b .rmc-gframe{flex:1 1 auto;min-height:96px}" +
  ".rmc-ghost-b .rmc-body{flex:none;padding:16px 12px 10px 12px}" +
  ".rmc-ghost-b .rmc-foot{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-top:16px}" +
  ".rmc-ghost-b .rmc-gstats{display:flex;gap:17px}" +
  ".rmc-ghost-b .rmc-gbtn{margin-left:auto}" +
  ".rmc-t{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500;letter-spacing:-.02em;line-height:1.18}" +
  ".rmc-a{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;line-height:1.3;margin-top:3px}" +
  ".rmc-ghost-b .rmc-a{margin-top:4px}" +
  ".rmc-syn{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;font-size:13px;line-height:1.5;margin:14px 0 0;color:rgba(255,255,255,.68);font-weight:400}" +
  ".rmc-gs{display:inline-block;vertical-align:top}" +
  ".rmc-sv{display:block;font-size:16.5px;line-height:1.2;letter-spacing:-.01em;white-space:nowrap}" +
  ".rmc-sl{display:block;font-size:12px;line-height:1.3;margin-top:3px;white-space:nowrap}" +
  ".rmc-gbtn{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:999px;font-size:13px;line-height:1;white-space:nowrap}" +
  ".rmc-ghost-a .rmc-gbtn{height:38px;padding:0 20px}" +
  ".rmc-ghost-b .rmc-gbtn{height:42px;padding:0 20px}" +
  ".rmc-live{position:absolute;left:0;top:0;will-change:transform}" +
  ".rmc-ink>span{display:block}" +
  ".rmc-ink>.rmc-inkd{position:absolute;left:0;top:0;width:100%}" +
  ".rmc-inkl .rmc-t,.rmc-inkl .rmc-sv{color:#ffffff}.rmc-inkd .rmc-t,.rmc-inkd .rmc-sv{color:#f8f7ff}" +
  ".rmc-inkl .rmc-a{color:rgba(255,255,255,.78)}.rmc-inkd .rmc-a{color:#ff4ecd}" +
  ".rmc-inkl .rmc-sl{color:rgba(255,255,255,.68)}.rmc-inkd .rmc-sl{color:rgba(255,255,255,.55)}" +
  ".rmc-div{background:rgba(255,255,255,.24)}" +
  ".rmc-frame{position:absolute;left:0;top:0;overflow:hidden;background:#090a12;z-index:0}" +
  ".rmc-slide{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 50%;display:block;user-select:none;-webkit-user-drag:none}" +
  ".rmc-scrim{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(9,10,18,.68) 0%,rgba(9,10,18,.08) 32%,rgba(9,10,18,.12) 56%,rgba(9,10,18,.86) 100%)}" +
  ".rmc-ctl{position:absolute;inset:0;pointer-events:none}" +
  ".rmc-arrow{position:absolute;top:50%;width:30px;height:30px;margin-top:-15px;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(9,10,18,.48);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;transition:background-color .2s,border-color .2s}" +
  ".rmc-arrow:hover{background:rgba(127,92,255,.45);border-color:rgba(255,78,205,.6)}" +
  ".rmc-dots{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:2px}" +
  ".rmc-dot{width:16px;height:16px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}" +
  ".rmc-dot::before{content:'';width:6px;height:6px;border-radius:999px;background:rgba(255,255,255,.42);transition:background-color .3s}" +
  ".rmc-dot[aria-current=true]::before{background:#ff4ecd}" +
  ".rmc-btn{position:absolute;left:0;top:0;border:0;padding:0;border-radius:999px;cursor:pointer;font:inherit;font-size:13px;font-weight:500;line-height:1;white-space:nowrap;display:grid;place-items:center;overflow:hidden;background:none;z-index:3}" +
  ".rmc-btn>.rmc-glass{position:absolute;inset:0;border-radius:inherit;background:rgba(18,18,33,.45);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28),inset 0 1px 0 rgba(255,255,255,.25);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2)}" +
  ".rmc-btn>.rmc-solid{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(135deg,#ff4ecd 0%,#7f5cff 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.32)}" +
  ".rmc-btn>.rmc-bl{position:absolute;inset:0;display:inline-flex;align-items:center;justify-content:center;gap:6px}.rmc-btn>.rmc-bl-l{color:#ffffff}.rmc-btn>.rmc-bl-d{color:#ffffff}" +
  ".rmc-btn:focus-visible,.rmc-arrow:focus-visible,.rmc-dot:focus-visible{outline:2px solid #ff4ecd;outline-offset:2px}" +
  ".rmc-btnshadow{position:absolute;left:0;top:0;border-radius:999px;pointer-events:none;box-shadow:0 12px 26px -6px rgba(255,78,205,.45);z-index:2}" +
  "@container (max-width:340px){.rmc-ghost-a .rmc-gstats{grid-template-columns:repeat(4,auto);justify-content:space-between}.rmc-ghost-a .rmc-gstat{padding:0 0 0 10px}}" +
  "@container (max-width:380px){.rmc-ghost-b .rmc-gbtn{flex:1 1 100%;margin-left:0}}"

type Live = {
  frame: HTMLDivElement | null
  scrim: HTMLDivElement | null
  ctl: HTMLDivElement | null
  title: HTMLDivElement | null
  author: HTMLDivElement | null
  btn: HTMLButtonElement | null
  btnShadow: HTMLDivElement | null
  glass: HTMLSpanElement | null
  solid: HTMLSpanElement | null
  labelL: HTMLSpanElement | null
  labelD: HTMLSpanElement | null
  syn: HTMLParagraphElement | null
  slides: (HTMLImageElement | null)[]
  stats: (HTMLDivElement | null)[]
  dividers: (HTMLDivElement | null)[]
}

export default function ReadingMorphCard({
  title = "Entre Balas y Besos",
  author = "Arata69",
  synopsis = "Tu pista destacada en Spotyspy. Desliza por las portadas de tu colección, revisa sus métricas en tiempo real y retoma la reproducción exactamente donde la dejaste.",
  stats = DEFAULT_STATS,
  scenes = DEFAULT_SCENES,
  resumeLabel = "Reproducir",
  onResume,
  open,
  width = "460px",
  height = "544px",
  fontHref = FONT_HREF,
  className,
}: ReadingMorphCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null)
  const ghostA = React.useRef<HTMLDivElement>(null)
  const ghostB = React.useRef<HTMLDivElement>(null)
  const live = React.useRef<Live>({
    frame: null, scrim: null, ctl: null, title: null, author: null, btn: null, btnShadow: null,
    glass: null, solid: null, labelL: null, labelD: null, syn: null, slides: [], stats: [], dividers: [],
  })
  const geo = React.useRef<Geo | null>(null)
  const anim = React.useRef({ m: 0, mv: 0, s: 0, sv: 0, raf: 0, last: 0, reduced: false })
  const target = React.useRef({ m: 0, s: 0 })

  const [hovered, setHovered] = React.useState(false)
  const [focusOpen, setFocusOpen] = React.useState(false)
  const [tapped, setTapped] = React.useState(false)
  const [index, setIndex] = React.useState(0)
  const isOpen = open ?? (hovered || focusOpen || tapped)
  const n = Math.max(scenes.length, 1)
  const shownStats = stats.filter((s) => !s.restOnly)

  const draw = React.useCallback(() => {
    const g = geo.current
    const L = live.current
    const card = cardRef.current
    if (!g || !card) return
    const { s } = anim.current
    const m = seg(anim.current.m, 0, 1)
    const mf = lead(m, 1.5)
    const mt = lead(m, 2.4)
    const mb = lead(m, 3)
    const at = (p: [Box, Box], k: number) => ({
      x: lerp(p[0].x, p[1].x, k), y: lerp(p[0].y, p[1].y, k),
      w: lerp(p[0].w, p[1].w, k), h: lerp(p[0].h, p[1].h, k),
    })
    const place = (el: HTMLElement, b: Box) => {
      el.style.transform = `translate3d(${b.x}px,${b.y}px,0)`
    }
    const ink = (el: HTMLElement, b: Box, fb: number) => {
      const c = inkCut(b.y, b.h, fb)
      const l = el.children[0] as HTMLElement
      const d = el.children[1] as HTMLElement
      if (l) l.style.clipPath = `inset(0 -40px ${c[0]}px -40px)`
      if (d) d.style.clipPath = `inset(${c[1]}px -40px 0 -40px)`
    }

    const f = at(g.frame, mf)
    const fb = f.y + f.h
    if (L.frame) {
      place(L.frame, f)
      L.frame.style.width = `${f.w}px`
      L.frame.style.height = `${f.h}px`
      L.frame.style.borderRadius = `${lerp(R_OUT + 1, R_IN, mf)}px`
    }
    if (L.scrim) L.scrim.style.opacity = String(1 - seg(m, 0, 0.5))
    const ctl = seg(m, 0.9, 1)
    if (L.ctl) {
      L.ctl.style.opacity = String(ctl)
      L.ctl.style.pointerEvents = ctl > 0.6 ? "auto" : "none"
    }
    L.slides.forEach((img, j) => {
      if (!img) return
      const o = ringOffset(j, s, n)
      const near = Math.abs(o) < 0.999
      img.style.transform = `translate3d(${near ? o * f.w : 2 * f.w}px,0,0)`
      img.style.visibility = near ? "visible" : "hidden"
    })

    const t = at(g.title, mt)
    if (L.title) {
      place(L.title, t)
      L.title.style.width = `${t.w + 1}px`
      L.title.style.fontSize = `${lerp(24, 28, mt)}px`
      ink(L.title, t, fb)
    }
    const a = at(g.author, mt)
    if (L.author) {
      place(L.author, a)
      L.author.style.width = `${a.w + 1}px`
      ink(L.author, a, fb)
    }
    const b = at(g.btn, mb)
    const cut = inkCut(b.y, b.h, fb)
    if (L.btn) {
      place(L.btn, b)
      L.btn.style.width = `${b.w}px`
      L.btn.style.height = `${b.h}px`
    }
    if (L.btnShadow) {
      place(L.btnShadow, b)
      L.btnShadow.style.width = `${b.w}px`
      L.btnShadow.style.height = `${b.h}px`
      L.btnShadow.style.opacity = String(cut[1] / Math.max(b.h, 1))
    }
    const top = `inset(0 0 ${cut[0]}px 0)`
    const bottom = `inset(${cut[1]}px 0 0 0)`
    if (L.glass) L.glass.style.clipPath = top
    if (L.labelL) L.labelL.style.clipPath = top
    if (L.solid) L.solid.style.clipPath = bottom
    if (L.labelD) L.labelD.style.clipPath = bottom

    g.stats.forEach((p, i) => {
      const el = L.stats[i]
      if (!el) return
      const r = at(p, m)
      place(el, r)
      el.style.opacity = String(stats[i]?.restOnly ? 1 - seg(m, 0, 0.25) : 1)
      ink(el, r, fb)
    })
    g.dividers.forEach((d, i) => {
      const el = L.dividers[i]
      if (!el) return
      place(el, d)
      el.style.height = `${d.h}px`
      el.style.opacity = String(1 - seg(m, 0, 0.2))
    })
    const syn = seg(m, 0.84, 1)
    if (L.syn) {
      L.syn.style.transform = `translate3d(${g.synopsis.x}px,${g.synopsis.y + (1 - syn) * 8}px,0)`
      L.syn.style.width = `${g.synopsis.w}px`
      L.syn.style.opacity = String(syn)
    }
  }, [n, stats])

  const measure = React.useCallback(() => {
    const card = cardRef.current
    const A = ghostA.current
    const B = ghostB.current
    if (!card || !A || !B) return
    const cr = card.getBoundingClientRect()
    const r = (el: Element | null): Box => {
      if (!el) return { x: 0, y: 0, w: 0, h: 0 }
      const q = el.getBoundingClientRect()
      return { x: q.left - cr.left, y: q.top - cr.top, w: q.width, h: q.height }
    }
    const q = (root: HTMLElement, sel: string) => root.querySelector(sel)
    const qa = (root: HTMLElement, sel: string) => Array.from(root.querySelectorAll(sel))
    const statsA = qa(A, ".rmc-gs").map(r)
    const statsBEls = qa(B, ".rmc-gs").map(r)
    let bi = 0
    const pairs: [Box, Box][] = statsA.map((sa, i) => {
      if (stats[i]?.restOnly) {
        const prev = statsBEls[Math.max(bi - 1, 0)] || sa
        const prevA = statsA[Math.max(i - 1, 0)]
        return [sa, { x: prev.x + (sa.x - prevA.x), y: prev.y, w: sa.w, h: sa.h }]
      }
      const sb = statsBEls[bi++] || sa
      return [sa, sb]
    })
    const dividers = qa(A, ".rmc-gdiv").map(r)
    geo.current = {
      frame: [{ x: -1, y: -1, w: cr.width + 2, h: cr.height + 2 }, r(q(B, ".rmc-gframe"))],
      title: [r(q(A, ".rmc-t")), r(q(B, ".rmc-t"))],
      author: [r(q(A, ".rmc-a")), r(q(B, ".rmc-a"))],
      btn: [r(q(A, ".rmc-gbtn")), r(q(B, ".rmc-gbtn"))],
      stats: pairs,
      dividers,
      synopsis: r(q(B, ".rmc-syn")),
    }
    draw()
  }, [draw, stats])

  const kick = React.useCallback(() => {
    const st = anim.current
    if (st.raf) return
    st.last = 0
    const step = (now: number) => {
      const dt = st.last ? Math.min((now - st.last) / 1000, 1 / 30) : 1 / 60
      st.last = now
      const tg = target.current
      if (st.reduced) {
        st.m = tg.m; st.mv = 0; st.s = tg.s; st.sv = 0
      } else {
        const mm = springStep(st.m, st.mv, tg.m, OMEGA, dt)
        st.m = mm[0]; st.mv = mm[1]
        const ss = springStep(st.s, st.sv, tg.s, 7.5, dt)
        st.s = ss[0]; st.sv = ss[1]
      }
      const settled =
        Math.abs(st.m - tg.m) < 5e-4 && Math.abs(st.mv) < 5e-3 && Math.abs(st.s - tg.s) < 5e-4 && Math.abs(st.sv) < 5e-3
      if (settled) {
        st.m = tg.m; st.mv = 0; st.s = tg.s; st.sv = 0
      }
      draw()
      st.raf = settled ? 0 : requestAnimationFrame(step)
    }
    st.raf = requestAnimationFrame(step)
  }, [draw])

  React.useEffect(() => {
    target.current.m = isOpen ? 1 : 0
    kick()
  }, [isOpen, kick])

  React.useEffect(() => {
    target.current.s = index
    kick()
  }, [index, kick])

  React.useLayoutEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onMq = () => { anim.current.reduced = mq.matches }
    onMq()
    mq.addEventListener("change", onMq)
    if (open) { anim.current.m = 1; target.current.m = 1 }
    measure()

    const ro = new ResizeObserver(() => measure())
    if (cardRef.current) ro.observe(cardRef.current)
    for (const gh of [ghostA.current, ghostB.current]) {
      if (gh) gh.querySelectorAll(".rmc-t,.rmc-a,.rmc-gbtn,.rmc-gs,.rmc-syn,.rmc-gframe").forEach((el) => ro.observe(el))
    }
    let alive = true
    const onFonts = () => { if (alive) measure() }
    if (document.fonts?.ready) document.fonts.ready.then(onFonts)
    document.fonts?.addEventListener("loadingdone", onFonts)
    const st = anim.current
    return () => {
      alive = false
      ro.disconnect()
      document.fonts?.removeEventListener("loadingdone", onFonts)
      mq.removeEventListener("change", onMq)
      if (st.raf) cancelAnimationFrame(st.raf)
      st.raf = 0
    }
  }, [measure, open])

  React.useEffect(() => {
    if (!tapped) return
    const onDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) setTapped(false)
    }
    document.addEventListener("pointerdown", onDown)
    return () => document.removeEventListener("pointerdown", onDown)
  }, [tapped])

  const go = (d: number) => setIndex((i) => i + d)
  const goTo = (j: number) =>
    setIndex((i) => {
      const cur = ((i % n) + n) % n
      let d = j - cur
      if (d > n / 2) d -= n
      if (d < -n / 2) d += n
      return i + d
    })
  const current = ((index % n) + n) % n
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  const L = live.current
  const statBlock = (s: ReadingStat) => (
    <>
      <span className="rmc-sv">{s.value}</span>
      <span className="rmc-sl">{s.label}</span>
    </>
  )

  return (
    <div
      ref={cardRef}
      className={"rmc-card" + (className ? " " + className : "")}
      style={{ width, height }}
      tabIndex={0}
      role="group"
      aria-roledescription="music card"
      aria-label={`${title}, ${author}`}
      data-open={isOpen ? "true" : "false"}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(true) }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setHovered(false) }}
      onPointerUp={(e) => {
        if (e.pointerType === "mouse") return
        if ((e.target as Element).closest("button")) return
        setTapped((v) => !v)
      }}
      onFocus={(e) => {
        let visible = false
        try { visible = (e.target as Element).matches(":focus-visible") } catch { visible = true }
        if (visible) setFocusOpen(true)
      }}
      onBlur={(e) => {
        if (!cardRef.current?.contains(e.relatedTarget as Node)) setFocusOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") { setFocusOpen(false); setTapped(false); return }
        if (!isOpen) return
        if (e.key === "ArrowRight") { e.preventDefault(); go(1) }
        if (e.key === "ArrowLeft") { e.preventDefault(); go(-1) }
      }}
    >
      <style>{css}</style>
      {fontHref ? <link rel="stylesheet" href={fontHref} /> : null}

      <div ref={ghostA} className="rmc-ghost rmc-ghost-a" aria-hidden="true">
        <div className="rmc-head">
          <div className="rmc-headtxt">
            <span className="rmc-t" style={{ fontSize: 24 }}>{title}</span>
            <span className="rmc-a">{author}</span>
          </div>
          <span className="rmc-gbtn"><Play className="size-3.5 fill-current" />{resumeLabel}</span>
        </div>
        <div className="rmc-gstats">
          {stats.map((s, i) => (
            <div key={i} style={{ position: "relative" }}>
              {i > 0 ? <span className="rmc-gdiv" style={{ position: "absolute", left: 0, top: 2, bottom: 2, width: 1 }} /> : null}
              <div className="rmc-gstat"><span className="rmc-gs">{statBlock(s)}</span></div>
            </div>
          ))}
        </div>
      </div>

      <div ref={ghostB} className="rmc-ghost rmc-ghost-b" aria-hidden="true">
        <div className="rmc-gframe" />
        <div className="rmc-body">
          <span className="rmc-t" style={{ fontSize: 28 }}>{title}</span>
          <span className="rmc-a">{author}</span>
          <p className="rmc-syn">{synopsis}</p>
          <div className="rmc-foot">
            <div className="rmc-gstats">
              {shownStats.map((s, i) => (
                <div key={i} className="rmc-gstat"><span className="rmc-gs">{statBlock(s)}</span></div>
              ))}
            </div>
            <span className="rmc-gbtn"><Play className="size-3.5 fill-current" />{resumeLabel}</span>
          </div>
        </div>
      </div>

      <div className="rmc-frame" ref={(el) => { L.frame = el }}>
        {scenes.map((sc, j) => (
          <img
            key={sc.src + j}
            ref={(el) => { L.slides[j] = el }}
            className="rmc-slide"
            src={sc.src}
            alt={j === current ? sc.alt : ""}
            aria-hidden={j === current ? undefined : true}
            loading="eager"
            decoding="async"
            draggable={false}
          />
        ))}
        <div className="rmc-scrim" ref={(el) => { L.scrim = el }} />
        <div className="rmc-ctl" ref={(el) => { L.ctl = el }} style={{ opacity: 0 }}>
          <button type="button" className="rmc-arrow" style={{ left: 10 }} aria-label="Portada anterior" onClick={() => go(-1)} onPointerUp={stop}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" className="rmc-arrow" style={{ right: 10 }} aria-label="Siguiente portada" onClick={() => go(1)} onPointerUp={stop}>
            <ChevronRight className="size-4" />
          </button>
          <div className="rmc-dots">
            {scenes.map((_, j) => (
              <button
                key={j}
                type="button"
                className="rmc-dot"
                aria-label={`Mostrar portada ${j + 1} de ${n}`}
                aria-current={j === current ? "true" : "false"}
                onClick={() => goTo(j)}
                onPointerUp={stop}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="rmc-live rmc-ink" ref={(el) => { L.title = el }} style={{ zIndex: 2 }}>
        <span className="rmc-inkl"><span className="rmc-t" style={{ fontSize: "inherit" }}>{title}</span></span>
        <span className="rmc-inkd" aria-hidden="true"><span className="rmc-t" style={{ fontSize: "inherit" }}>{title}</span></span>
      </div>
      <div className="rmc-live rmc-ink" ref={(el) => { L.author = el }} style={{ zIndex: 2 }}>
        <span className="rmc-inkl"><span className="rmc-a" style={{ marginTop: 0 }}>{author}</span></span>
        <span className="rmc-inkd" aria-hidden="true"><span className="rmc-a" style={{ marginTop: 0 }}>{author}</span></span>
      </div>
      <p className="rmc-live rmc-syn" ref={(el) => { L.syn = el }} style={{ margin: 0, opacity: 0, zIndex: 1 }}>{synopsis}</p>
      {stats.map((s, i) => (
        <div key={i} className="rmc-live rmc-ink" ref={(el) => { L.stats[i] = el }} style={{ zIndex: 2 }}>
          <span className="rmc-inkl">{statBlock(s)}</span>
          <span className="rmc-inkd" aria-hidden="true">{statBlock(s)}</span>
        </div>
      ))}
      {stats.slice(1).map((_, i) => (
        <div key={i} className="rmc-live rmc-div" ref={(el) => { L.dividers[i] = el }} style={{ width: 1, zIndex: 2 }} aria-hidden="true" />
      ))}
      <div className="rmc-btnshadow" ref={(el) => { L.btnShadow = el }} aria-hidden="true" />
      <button
        type="button"
        className="rmc-btn"
        ref={(el) => { L.btn = el }}
        onClick={() => onResume?.()}
        onPointerUp={stop}
      >
        <span className="rmc-glass" ref={(el) => { L.glass = el }} />
        <span className="rmc-solid" ref={(el) => { L.solid = el }} />
        <span className="rmc-bl rmc-bl-l" ref={(el) => { L.labelL = el }}>
          <Play className="size-3.5 fill-current" />{resumeLabel}
        </span>
        <span className="rmc-bl rmc-bl-d" ref={(el) => { L.labelD = el }} aria-hidden="true">
          <Play className="size-3.5 fill-current" />{resumeLabel}
        </span>
      </button>
    </div>
  )
}