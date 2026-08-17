import { useCallback, useEffect, useRef, useState } from 'react'
import SignatureCanvas from 'react-signature-canvas'
import { Eraser, PenLine } from 'lucide-react'

/**
 * Mobile-first signature pad (finger / stylus / mouse).
 * Uses react-signature-canvas (signature_pad) which already binds touch + mouse.
 * Extra hardening: touch-action none, scroll lock while drawing, no resize wipe mid-stroke.
 */
export default function SignaturePad({
  onChange,
  disabled = false,
  height = 180,
  penColor = '#0f172a',
}) {
  const padRef = useRef(null)
  const wrapRef = useRef(null)
  const onChangeRef = useRef(onChange)
  const drawingRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [hasInk, setHasInk] = useState(false)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const emitSignature = useCallback(() => {
    const pad = padRef.current
    if (!pad || pad.isEmpty()) {
      setHasInk(false)
      onChangeRef.current?.(null)
      return
    }
    setHasInk(true)
    // Prefer trimmed canvas for cleaner PDF embed when available
    try {
      const trimmed = pad.getTrimmedCanvas?.()
      if (trimmed) {
        onChangeRef.current?.(trimmed.toDataURL('image/png'))
        return
      }
    } catch {
      // fall through
    }
    onChangeRef.current?.(pad.toDataURL('image/png'))
  }, [])

  const syncSize = useCallback(() => {
    const pad = padRef.current
    const wrap = wrapRef.current
    if (!pad || !wrap || drawingRef.current) return

    const ratio = Math.max(window.devicePixelRatio || 1, 1)
    const width = Math.max(wrap.clientWidth, 280)
    const canvas = pad.getCanvas()
    const ctx = canvas.getContext('2d')
    const hadInk = !pad.isEmpty()
    const snapshot = hadInk ? pad.toDataURL('image/png') : null

    canvas.width = Math.floor(width * ratio)
    canvas.height = Math.floor(height * ratio)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    canvas.style.touchAction = 'none'
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.scale(ratio, ratio)

    if (snapshot) {
      const img = new Image()
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height)
        emitSignature()
      }
      img.src = snapshot
    } else {
      pad.clear()
      setHasInk(false)
      onChangeRef.current?.(null)
    }
    setReady(true)
  }, [emitSignature, height])

  useEffect(() => {
    const t = window.setTimeout(syncSize, 40)
    const wrap = wrapRef.current
    if (!wrap || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', syncSize)
      return () => {
        window.clearTimeout(t)
        window.removeEventListener('resize', syncSize)
      }
    }
    let lastW = wrap.clientWidth
    const ro = new ResizeObserver(() => {
      if (drawingRef.current) return
      const next = wrap.clientWidth
      if (Math.abs(next - lastW) < 12) return
      lastW = next
      syncSize()
    })
    ro.observe(wrap)
    return () => {
      window.clearTimeout(t)
      ro.disconnect()
    }
  }, [syncSize])

  // Prevent page/modal scroll while finger is on the pad (iOS/Android)
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return undefined

    const onTouchMove = (e) => {
      if (drawingRef.current) e.preventDefault()
    }
    wrap.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => wrap.removeEventListener('touchmove', onTouchMove)
  }, [ready])

  const lockScroll = () => {
    document.body.dataset.signing = '1'
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overscrollBehavior = 'none'
  }

  const unlockScroll = () => {
    delete document.body.dataset.signing
    document.body.style.overflow = ''
    document.documentElement.style.overscrollBehavior = ''
  }

  useEffect(() => () => unlockScroll(), [])

  const handleBegin = () => {
    drawingRef.current = true
    lockScroll()
  }

  const handleEnd = () => {
    drawingRef.current = false
    unlockScroll()
    emitSignature()
  }

  const clear = () => {
    padRef.current?.clear()
    setHasInk(false)
    onChangeRef.current?.(null)
  }

  return (
    <div className="space-y-2 select-none">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
          <PenLine className="h-3.5 w-3.5 text-amber-400" />
          Client signature
        </p>
        <button
          type="button"
          onClick={clear}
          disabled={disabled || !hasInk}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-400 transition hover:bg-slate-800 hover:text-rose-300 disabled:opacity-40"
        >
          <Eraser className="h-3.5 w-3.5" />
          Clear
        </button>
      </div>

      <div
        ref={wrapRef}
        className={`relative overflow-hidden rounded-xl border-2 border-dashed touch-none overscroll-none ${
          disabled
            ? 'border-slate-700 bg-slate-900/50 opacity-60'
            : 'border-amber-500/40 bg-white'
        }`}
        style={{ touchAction: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
      >
        <SignatureCanvas
          ref={padRef}
          penColor={penColor}
          backgroundColor="#ffffff"
          minWidth={0.8}
          maxWidth={2.6}
          throttle={8}
          velocityFilterWeight={0.7}
          onBegin={handleBegin}
          onEnd={handleEnd}
          canvasProps={{
            className: 'touch-none block w-full',
            style: {
              width: '100%',
              height: `${height}px`,
              touchAction: 'none',
              cursor: disabled ? 'not-allowed' : 'crosshair',
              pointerEvents: disabled ? 'none' : 'auto',
              WebkitUserSelect: 'none',
              userSelect: 'none',
            },
            'aria-label': 'Sign here with finger, stylus, or mouse',
          }}
        />
        {!hasInk && ready && !disabled ? (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[11px] font-medium text-slate-400">
            Draw with finger or stylus
          </p>
        ) : null}
      </div>

      <p className="text-[10px] text-slate-500">
        {ready
          ? 'Touch, stylus, and mouse are supported. Sign above to accept this quote.'
          : 'Preparing signature pad…'}
      </p>
    </div>
  )
}
