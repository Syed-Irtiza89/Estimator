import { useEffect, useRef, useState } from 'react'
import { CheckCircle, CreditCard, Download, LoaderCircle, PenLine, Share2, X } from 'lucide-react'
import { formatCurrency, formatPaintVolume } from '../lib/calc'
import { getRegion } from '../lib/regions'
import {
  buildDepositPaymentUrl,
  isStripeCheckoutProvider,
  resolveDepositPaymentUrl,
} from '../lib/payments'
import { shareToWhatsApp } from '../utils/shareQuote'
import SignaturePad from './SignaturePad'

export default function EstimatePDFModal({ estimateData, onClose, onQuoteSigned }) {
  const pdfRef = useRef(null)
  const [downloading, setDownloading] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [draftSignature, setDraftSignature] = useState(null)
  const [signError, setSignError] = useState('')
  const [payBusy, setPayBusy] = useState(false)
  const [payError, setPayError] = useState('')
  const [liveDepositUrl, setLiveDepositUrl] = useState(null)
  const busy = downloading || sharing || payBusy

  const data = estimateData || {}
  const {
    clientName = 'Client',
    clientAddress = '',
    clientPhone = '',
    companyName = 'CoatCraft Painting',
    companyPhone = '',
    companyLogo = null,
    brandPrimary = '#F59E0B',
    brandAccent = '#3B82F6',
    licenseNumber = '',
    paymentProvider = 'none',
    paypalHandle = '',
    stripePaymentLink = '',
    depositPaymentUrl: savedDepositUrl = null,
    quoteId = 'CC-0000',
    length = 0,
    width = 0,
    height = 0,
    doors = 0,
    windows = 0,
    totalSqFt = 0,
    gallonsNeeded = 0,
    paintNeeded,
    paintCost = 0,
    laborCost = 0,
    addonsCost = 0,
    addonsList = [],
    finalPrice = 0,
    depositRequired = 0,
    marginAmount = 0,
    marginPercent = 0,
    depositPercent = 20,
    taxPercent = 0,
    taxAmount = 0,
    discountAmount = 0,
    coats = 2,
    paintFinish = 'Satin',
    surfaceTexture = 1,
    paintTierName = 'Premium Tier',
    paintTierBrand = '',
    projectNotes = '',
    notes = '',
    rooms = [],
    roomScopes = [],
    roomCount = 1,
    bom = null,
    country = 'US',
    unit,
    areaUnit,
    liquid,
    doorDeduct,
    windowDeduct,
    coverage,
    signatureDataUrl: savedSignature = null,
    signedAt: savedSignedAt = null,
    signedBy: savedSignedBy = null,
    status: savedStatus = 'pending',
    date = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
  } = data

  const [acceptedSignature, setAcceptedSignature] = useState(savedSignature)
  const [signedAt, setSignedAt] = useState(savedSignedAt)
  const [signedBy, setSignedBy] = useState(savedSignedBy)
  const isAccepted = Boolean(acceptedSignature) || savedStatus === 'accepted'

  useEffect(() => {
    setAcceptedSignature(savedSignature)
    setSignedAt(savedSignedAt)
    setSignedBy(savedSignedBy)
    setDraftSignature(null)
    setSignError('')
    setPayError('')
    setLiveDepositUrl(savedDepositUrl || null)
  }, [quoteId, savedSignature, savedSignedAt, savedSignedBy, savedDepositUrl])

  const region = getRegion(country)
  const dimUnit = unit || region.unit
  const displayAreaUnit = areaUnit || region.areaUnit
  const displayLiquid = liquid || region.liquid
  const paintVolume = paintNeeded ?? gallonsNeeded
  const doorArea = doorDeduct ?? region.doorDeduct
  const windowArea = windowDeduct ?? region.windowDeduct
  const paintCoverage = coverage ?? region.coverage
  const scopeNotes = projectNotes || notes

  const syncDepositUrl = buildDepositPaymentUrl({
    provider: paymentProvider,
    paypalHandle,
    stripePaymentLink,
    amount: depositRequired,
    currencyCode: region.currencyCode,
    quoteId,
    clientName,
  })

  const depositPaymentUrl = liveDepositUrl || savedDepositUrl || syncDepositUrl
  const canPayDeposit =
    Boolean(depositPaymentUrl) ||
    (isStripeCheckoutProvider(paymentProvider) && Number(depositRequired) > 0)

  const handlePayDeposit = async () => {
    if (payBusy) return
    setPayError('')

    if (depositPaymentUrl && !isStripeCheckoutProvider(paymentProvider)) {
      window.open(depositPaymentUrl, '_blank', 'noopener,noreferrer')
      return
    }

    if (depositPaymentUrl && isStripeCheckoutProvider(paymentProvider)) {
      window.open(depositPaymentUrl, '_blank', 'noopener,noreferrer')
      return
    }

    if (!isStripeCheckoutProvider(paymentProvider)) return

    setPayBusy(true)
    try {
      const resolved = await resolveDepositPaymentUrl({
        provider: paymentProvider,
        amount: depositRequired,
        currencyCode: region.currencyCode,
        quoteId,
        clientName,
        companyName,
      })
      if (resolved.url) {
        setLiveDepositUrl(resolved.url)
        window.open(resolved.url, '_blank', 'noopener,noreferrer')
      }
    } catch (err) {
      setPayError(err?.message || 'Could not open Stripe Checkout.')
    } finally {
      setPayBusy(false)
    }
  }

  const handleAcceptSignature = () => {
    if (!draftSignature) {
      setSignError('Please sign in the box before accepting.')
      return
    }
    const stampedAt = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
    const signer = clientName || 'Client'
    setAcceptedSignature(draftSignature)
    setSignedAt(stampedAt)
    setSignedBy(signer)
    setSignError('')
    onQuoteSigned?.({
      id: data.id || quoteId,
      quoteId,
      signatureDataUrl: draftSignature,
      signedAt: stampedAt,
      signedBy: signer,
      status: 'accepted',
    })
  }

  const handleDownloadPDF = async () => {
    const element = pdfRef.current
    if (!element || busy) return

    const safeName =
      String(clientName)
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^\w.-]/g, '') || 'Client'

    const opt = {
      margin: [10, 10, 10, 10],
      filename: `Estimate_${safeName}_${Date.now()}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 794,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] },
    }

    setDownloading(true)
    try {
      const html2pdf = (await import('html2pdf.js')).default
      await html2pdf().set(opt).from(element).save()
    } finally {
      setDownloading(false)
    }
  }

  const handleWhatsAppShare = async () => {
    if (!pdfRef.current || busy) return
    setSharing(true)
    try {
      await shareToWhatsApp(pdfRef.current, {
        ...estimateData,
        signatureDataUrl: acceptedSignature,
        signedAt,
        signedBy,
        status: isAccepted ? 'accepted' : 'pending',
      })
    } finally {
      setSharing(false)
    }
  }

  const sheetProps = {
    companyName,
    companyPhone,
    companyLogo,
    brandPrimary: brandPrimary || '#F59E0B',
    brandAccent: brandAccent || '#3B82F6',
    licenseNumber,
    clientName,
    clientAddress,
    clientPhone,
    quoteId,
    date,
    length,
    width,
    height,
    doors,
    windows,
    totalSqFt,
    paintVolume,
    paintCost,
    laborCost,
    addonsCost,
    addonsList,
    finalPrice,
    depositRequired,
    marginAmount,
    marginPercent,
    depositPercent,
    taxPercent,
    taxAmount,
    discountAmount,
    coats,
    paintFinish,
    surfaceTexture,
    paintTierName,
    paintTierBrand,
    scopeNotes,
    rooms,
    roomScopes,
    roomCount,
    bom,
    country,
    dimUnit,
    displayAreaUnit,
    displayLiquid,
    doorArea,
    windowArea,
    paintCoverage,
    locale: region.locale,
    signatureDataUrl: acceptedSignature,
    signedAt,
    signedBy,
    depositPaymentUrl,
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[100dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[1.75rem] bg-slate-900 text-white shadow-2xl sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <CheckCircle className="h-5 w-5 text-amber-500" />
            Quote Ready
            {isAccepted ? (
              <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-400">
                Signed
              </span>
            ) : (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-400">
                Awaiting signature
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-12 w-12 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto bg-slate-950 p-3">
          <div className="overflow-x-auto rounded-xl bg-slate-950">
            <InvoiceSheet pdfRef={pdfRef} {...sheetProps} />
          </div>

          <div className="mt-3 space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
            {isAccepted ? (
              <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3">
                <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-emerald-300">Quote accepted & signed</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Signed by <span className="font-semibold text-slate-200">{signedBy}</span>
                    {signedAt ? ` · ${signedAt}` : ''}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Signature is embedded on the PDF above — Save PDF or share via WhatsApp.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
                  <PenLine className="h-4 w-4 text-amber-400" />
                  Client e-signature
                </div>
                <p className="text-xs text-slate-400">
                  Have the client review the quote, then sign below with finger, stylus, or mouse
                  to lock approval on the spot.
                </p>
                <SignaturePad
                  height={200}
                  onChange={(dataUrl) => {
                    setDraftSignature(dataUrl)
                    if (dataUrl) setSignError('')
                  }}
                />
                {signError ? (
                  <p className="text-xs font-medium text-rose-400">{signError}</p>
                ) : null}
                <button
                  type="button"
                  onClick={handleAcceptSignature}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-black text-slate-950 transition hover:bg-emerald-400 active:scale-[0.98]"
                >
                  <CheckCircle className="h-4 w-4" />
                  Accept &amp; lock signature
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-800 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {canPayDeposit ? (
            <button
              type="button"
              onClick={handlePayDeposit}
              disabled={payBusy}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-black text-slate-950 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
            >
              {payBusy ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
              {payBusy
                ? 'Opening Stripe…'
                : `Pay deposit (${formatCurrency(depositRequired, country)})`}
            </button>
          ) : null}
          {payError ? <p className="text-xs font-medium text-rose-400">{payError}</p> : null}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={busy}
              className="flex h-14 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 text-base font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
            >
              {downloading ? (
                <LoaderCircle className="h-5 w-5 animate-spin" />
              ) : (
                <Download className="h-5 w-5 text-slate-300" />
              )}
              {downloading ? 'Saving…' : 'Save PDF'}
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              disabled={busy}
              className="flex h-14 flex-[1.35] items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.98] disabled:opacity-60"
            >
              {sharing ? (
                <LoaderCircle className="h-5 w-5 animate-spin" />
              ) : (
                <Share2 className="h-5 w-5" />
              )}
              {sharing ? 'Preparing…' : 'WhatsApp'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function textureLabel(multiplier) {
  const n = Number(multiplier)
  if (n >= 1.35) return 'Rough Brick'
  if (n >= 1.15) return 'Textured Wall'
  return 'Smooth Drywall'
}

function InvoiceSheet({
  pdfRef,
  companyName,
  companyPhone,
  companyLogo,
  brandPrimary = '#F59E0B',
  brandAccent = '#3B82F6',
  licenseNumber,
  clientName,
  clientAddress,
  clientPhone,
  quoteId,
  date,
  length,
  width,
  height,
  doors,
  windows,
  totalSqFt,
  paintVolume,
  paintCost,
  laborCost,
  addonsCost,
  addonsList,
  finalPrice,
  depositRequired,
  marginAmount,
  marginPercent,
  depositPercent,
  taxPercent,
  taxAmount,
  discountAmount,
  coats,
  paintFinish,
  surfaceTexture,
  paintTierName,
  paintTierBrand,
  scopeNotes,
  rooms,
  roomScopes,
  roomCount,
  bom,
  country,
  dimUnit,
  displayAreaUnit,
  displayLiquid,
  doorArea,
  windowArea,
  paintCoverage,
  locale,
  signatureDataUrl,
  signedAt,
  signedBy,
  depositPaymentUrl,
}) {
  const balanceDue = Math.max(0, Number(finalPrice) - Number(depositRequired))
  const surfaceName = textureLabel(surfaceTexture)
  const areaText = `${Number(totalSqFt).toLocaleString(locale, {
    maximumFractionDigits: 1,
  })} ${displayAreaUnit}`

  const roomLines =
    Array.isArray(roomScopes) && roomScopes.length
      ? roomScopes
      : Array.isArray(rooms) && rooms.length
        ? rooms.map((r) => ({
            name: r.name,
            coats: r.coats,
            finish: r.finish,
            billableArea: null,
          }))
        : []

  return (
    <div
      ref={pdfRef}
      className="mx-auto rounded-lg shadow-md"
      style={{
        width: '210mm',
        minHeight: '297mm',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        padding: '0',
        fontFamily: '"Plus Jakarta Sans", Helvetica, Arial, sans-serif',
        fontSize: '13px',
        lineHeight: 1.45,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          backgroundColor: '#0f172a',
          color: '#ffffff',
          padding: '18px 16mm 16px',
          borderBottom: `4px solid ${brandPrimary}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', minWidth: 0 }}>
            {companyLogo ? (
              <img
                src={companyLogo}
                alt=""
                style={{
                  width: '56px',
                  height: '56px',
                  objectFit: 'cover',
                  borderRadius: '10px',
                  border: `2px solid ${brandPrimary}`,
                  backgroundColor: '#ffffff',
                  flexShrink: 0,
                }}
              />
            ) : null}
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'inline-block',
                  backgroundColor: brandPrimary,
                  color: '#0f172a',
                  fontWeight: 800,
                  fontSize: '9px',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  marginBottom: '10px',
                }}
              >
                Official Estimate
              </div>
              <div
                style={{
                  fontSize: '22px',
                  fontWeight: 800,
                  letterSpacing: '0.02em',
                  textTransform: 'uppercase',
                  color: '#ffffff',
                  margin: 0,
                }}
              >
                {companyName}
              </div>
              <p style={{ color: '#94a3b8', fontSize: '11px', margin: '6px 0 0' }}>
                Multi-room painting & decorating estimate
              </p>
              {companyPhone ? (
                <p style={{ color: '#94a3b8', fontSize: '11px', margin: '2px 0 0' }}>
                  {companyPhone}
                </p>
              ) : null}
              {licenseNumber ? (
                <p style={{ color: brandAccent, fontSize: '11px', margin: '4px 0 0', fontWeight: 700 }}>
                  License #{licenseNumber}
                </p>
              ) : null}
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <p
              style={{
                margin: 0,
                color: brandPrimary,
                fontWeight: 800,
                fontSize: '11px',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              Official Quote
            </p>
            <p style={{ color: '#cbd5e1', fontSize: '11px', margin: '8px 0 0' }}>
              Date: <span style={{ fontWeight: 600, color: '#ffffff' }}>{date}</span>
            </p>
            <p style={{ color: '#cbd5e1', fontSize: '11px', margin: '2px 0 0' }}>
              Quote #: <span style={{ fontWeight: 600, color: '#ffffff' }}>{quoteId}</span>
            </p>
          </div>
        </div>
      </div>

      <div style={{ padding: '16px 16mm 18mm' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.2fr 1fr',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '14px 16px',
            }}
          >
            <p
              style={{
                color: '#94a3b8',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                margin: 0,
              }}
            >
              Prepared For
            </p>
            <p style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a', margin: '4px 0 0' }}>
              {clientName}
            </p>
            {clientAddress ? (
              <p style={{ color: '#475569', fontSize: '12px', margin: '4px 0 0' }}>
                {clientAddress}
              </p>
            ) : null}
            {clientPhone ? (
              <p style={{ color: '#475569', fontSize: '12px', margin: '2px 0 0' }}>
                {clientPhone}
              </p>
            ) : null}
          </div>

          <div
            style={{
              backgroundColor: '#fffbeb',
              border: '1px solid #fcd34d',
              borderRadius: '10px',
              padding: '14px 16px',
            }}
          >
            <p
              style={{
                color: '#b45309',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                margin: 0,
              }}
            >
              Job Specs
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
              <SpecBadge label={`${roomCount} Room${roomCount === 1 ? '' : 's'}`} />
              <SpecBadge label={paintTierName} />
              {roomCount === 1 ? <SpecBadge label={`${coats} Coats`} /> : null}
              {roomCount === 1 ? <SpecBadge label={paintFinish} /> : null}
            </div>
            {paintTierBrand ? (
              <p style={{ color: '#78716c', fontSize: '11px', margin: '10px 0 0' }}>
                {paintTierBrand}
              </p>
            ) : null}
          </div>
        </div>

        <SectionLabel>Project Scope</SectionLabel>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: '10px',
            marginBottom: '14px',
          }}
        >
          <ScopeCard
            label={roomCount > 1 ? 'Rooms' : 'Room Size'}
            value={
              roomCount > 1
                ? `${roomCount} rooms`
                : `${length}${dimUnit} × ${width}${dimUnit} × ${height}${dimUnit}`
            }
          />
          <ScopeCard label="Billable Area" value={areaText} />
          <ScopeCard
            label="Material Needed"
            value={`${formatPaintVolume(paintVolume)} ${displayLiquid}`}
          />
        </div>

        {roomLines.length > 0 ? (
          <div
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '10px 12px',
              marginBottom: '16px',
              backgroundColor: '#f8fafc',
            }}
          >
            <p
              style={{
                margin: '0 0 8px',
                fontSize: '10px',
                fontWeight: 700,
                color: '#64748b',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              Room Breakdown
            </p>
            {roomLines.map((r, idx) => (
              <p
                key={r.id || r.name || idx}
                style={{
                  margin: idx === roomLines.length - 1 ? 0 : '0 0 4px',
                  fontSize: '11px',
                  color: '#334155',
                }}
              >
                <strong>{r.name || `Room ${idx + 1}`}</strong>
                {r.billableArea != null
                  ? ` · ${Number(r.billableArea).toFixed(0)} ${displayAreaUnit}`
                  : ''}
                {r.coats ? ` · ${r.coats} coat${Number(r.coats) === 1 ? '' : 's'}` : ''}
                {r.finish ? ` · ${r.finish}` : ''}
              </p>
            ))}
          </div>
        ) : null}

        {Array.isArray(rooms) && rooms.some((r) => (r.photos || []).length > 0) ? (
          <>
            <SectionLabel>Jobsite Condition Photos</SectionLabel>
            <div style={{ marginBottom: '18px' }}>
              {rooms.map((room) => {
                const photos = room.photos || []
                if (!photos.length) return null
                return (
                  <div key={room.id || room.name} style={{ marginBottom: '12px' }}>
                    <p
                      style={{
                        margin: '0 0 6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#0f172a',
                      }}
                    >
                      {room.name || 'Room'}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {photos.map((photo) => (
                        <div
                          key={photo.id}
                          style={{
                            width: '110px',
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            backgroundColor: '#f8fafc',
                          }}
                        >
                          <img
                            src={photo.dataUrl}
                            alt={photo.caption || 'Jobsite photo'}
                            style={{
                              display: 'block',
                              width: '110px',
                              height: '82px',
                              objectFit: 'cover',
                            }}
                          />
                          <p
                            style={{
                              margin: 0,
                              padding: '4px 6px',
                              fontSize: '9px',
                              color: '#64748b',
                              minHeight: '24px',
                            }}
                          >
                            {photo.caption || 'Condition photo'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        ) : null}

        {scopeNotes ? (
          <div
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '10px 12px',
              marginBottom: '16px',
              backgroundColor: '#fffbeb',
            }}
          >
            <p
              style={{
                margin: '0 0 4px',
                fontSize: '10px',
                fontWeight: 700,
                color: '#b45309',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              Project Notes
            </p>
            <p style={{ margin: 0, fontSize: '12px', color: '#44403c', whiteSpace: 'pre-wrap' }}>
              {scopeNotes}
            </p>
          </div>
        ) : null}

        {bom?.items?.length ? (
          <>
            <SectionLabel>Bill of Materials (Shopping List)</SectionLabel>
            <div
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                overflow: 'hidden',
                marginBottom: '18px',
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0f172a' }}>
                    <th
                      style={{
                        padding: '8px 12px',
                        color: '#f8fafc',
                        fontSize: '10px',
                        textAlign: 'left',
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                      }}
                    >
                      Item
                    </th>
                    <th
                      style={{
                        padding: '8px 12px',
                        color: '#f8fafc',
                        fontSize: '10px',
                        textAlign: 'right',
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                      }}
                    >
                      Qty
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bom.items.map((item, idx) => (
                    <tr
                      key={item.key}
                      style={{
                        backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                        borderTop: '1px solid #e2e8f0',
                      }}
                    >
                      <td style={{ padding: '10px 12px' }}>
                        <p style={{ margin: 0, fontWeight: 700, color: '#0f172a', fontSize: '12px' }}>
                          {item.emoji} {item.name}
                        </p>
                        <p style={{ margin: '2px 0 0', fontSize: '10px', color: '#94a3b8' }}>
                          {item.detail}
                        </p>
                      </td>
                      <td
                        style={{
                          padding: '10px 12px',
                          textAlign: 'right',
                          fontWeight: 800,
                          color: '#b45309',
                          fontSize: '14px',
                        }}
                      >
                        ×{item.qty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}

        <SectionLabel>Cost Breakdown</SectionLabel>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            marginBottom: '16px',
            textAlign: 'left',
          }}
        >
          <thead>
            <tr style={{ backgroundColor: '#0f172a' }}>
              <th
                style={{
                  padding: '10px 12px',
                  color: '#f8fafc',
                  fontSize: '10px',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  fontWeight: 700,
                  borderRadius: '8px 0 0 0',
                }}
              >
                Description
              </th>
              <th
                style={{
                  padding: '10px 12px',
                  color: '#f8fafc',
                  fontSize: '10px',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  textAlign: 'right',
                  fontWeight: 700,
                  borderRadius: '0 8px 0 0',
                }}
              >
                Cost
              </th>
            </tr>
          </thead>
          <tbody>
            <LineRow
              title="Paint & Surface Materials"
              detail={`${formatPaintVolume(paintVolume)} ${displayLiquid} · ${paintTierName}${paintTierBrand ? ` (${paintTierBrand})` : ''}`}
              amount={formatCurrency(paintCost, country)}
            />
            <LineRow
              title="Professional Labor & Preparation"
              detail={`${roomCount} room${roomCount === 1 ? '' : 's'} · prep, taping, application & cleanup`}
              amount={formatCurrency(laborCost, country)}
            />
            {Number(addonsCost) > 0
              ? addonsList.map((a) => (
                  <LineRow
                    key={a.key || a.name}
                    title={a.name}
                    detail="Optional jobsite add-on"
                    amount={formatCurrency(a.price, country)}
                  />
                ))
              : null}
            {Number(marginAmount) > 0 ? (
              <LineRow
                title={`Contractor Margin (${marginPercent}%)`}
                detail="Business overhead & profit markup"
                amount={formatCurrency(marginAmount, country)}
              />
            ) : null}
            {Number(taxAmount) > 0 ? (
              <LineRow
                title={`Tax / VAT (${taxPercent}%)`}
                detail="Applied after margin"
                amount={formatCurrency(taxAmount, country)}
              />
            ) : null}
            {Number(discountAmount) > 0 ? (
              <LineRow
                title="Seasonal Discount"
                detail="Promotional adjustment"
                amount={`−${formatCurrency(discountAmount, country)}`}
                last
              />
            ) : null}
          </tbody>
        </table>

        <div
          style={{
            border: '2px solid #0f172a',
            borderRadius: '12px',
            overflow: 'hidden',
            marginBottom: '22px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#fffbeb',
              padding: '14px 16px',
              borderBottom: '1px solid #fde68a',
            }}
          >
            <div>
              <p
                style={{
                  margin: 0,
                  fontSize: '10px',
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: '#92400e',
                }}
              >
                Estimated Project Total
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#78716c' }}>
                Materials + labor
                {Number(addonsCost) > 0 ? ' + add-ons' : ''}
                {Number(marginPercent) > 0 ? ` + ${marginPercent}% margin` : ''}
                {Number(taxPercent) > 0 ? ` + tax` : ''}
              </p>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: '28px',
                fontWeight: 800,
                color: '#0f172a',
                letterSpacing: '-0.03em',
              }}
            >
              {formatCurrency(finalPrice, country)}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#eff6ff',
              padding: '14px 16px',
              borderBottom: depositPaymentUrl ? '1px solid #bfdbfe' : '1px solid #bfdbfe',
            }}
          >
            <div>
              <p
                style={{
                  margin: 0,
                  fontSize: '11px',
                  fontWeight: 800,
                  color: '#1d4ed8',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                Upfront Deposit Required ({depositPercent}%)
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '10px', color: '#64748b' }}>
                Due to book and lock the job schedule
              </p>
            </div>
            <p style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#1d4ed8' }}>
              {formatCurrency(depositRequired, country)}
            </p>
          </div>

          {depositPaymentUrl ? (
            <div
              style={{
                backgroundColor: '#ecfdf5',
                padding: '12px 16px',
                borderBottom: '1px solid #a7f3d0',
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontSize: '11px',
                  fontWeight: 800,
                  color: '#047857',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                Pay Deposit Online
              </p>
              <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#065f46', wordBreak: 'break-all' }}>
                {depositPaymentUrl}
              </p>
            </div>
          ) : null}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#f8fafc',
              padding: '12px 16px',
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: '11px',
                fontWeight: 700,
                color: '#475569',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              Balance Due on Completion
            </p>
            <p style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
              {formatCurrency(balanceDue, country)}
            </p>
          </div>
        </div>

        <div
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '14px 16px',
            marginBottom: '18px',
            backgroundColor: signatureDataUrl ? '#ecfdf5' : '#f8fafc',
          }}
        >
          <p
            style={{
              margin: '0 0 8px',
              fontSize: '10px',
              fontWeight: 800,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: signatureDataUrl ? '#047857' : '#64748b',
            }}
          >
            Client Authorization
          </p>
          {signatureDataUrl ? (
            <div>
              <img
                src={signatureDataUrl}
                alt="Client signature"
                style={{
                  display: 'block',
                  maxWidth: '280px',
                  height: '72px',
                  objectFit: 'contain',
                  backgroundColor: '#ffffff',
                  border: '1px solid #a7f3d0',
                  borderRadius: '8px',
                  padding: '4px 8px',
                }}
              />
              <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#065f46', fontWeight: 700 }}>
                Accepted by {signedBy || clientName}
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#64748b' }}>
                Digitally signed {signedAt || date} · Quote {quoteId}
              </p>
            </div>
          ) : (
            <div>
              <div
                style={{
                  height: '64px',
                  borderBottom: '1px solid #cbd5e1',
                  marginBottom: '8px',
                }}
              />
              <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>
                Signature pending — client has not accepted this quote yet.
              </p>
            </div>
          )}
        </div>

        <div
          style={{
            borderTop: '1px solid #e2e8f0',
            paddingTop: '16px',
            color: '#94a3b8',
            fontSize: '11px',
            lineHeight: 1.65,
          }}
        >
          <p style={{ fontWeight: 700, color: '#64748b', margin: '0 0 6px' }}>
            Terms & Conditions
          </p>
          <p style={{ margin: '0 0 2px' }}>
            1. This estimate is valid for 30 days from the date of issue.
          </p>
          <p style={{ margin: '0 0 2px' }}>
            2. A {depositPercent}% deposit ({formatCurrency(depositRequired, country)}) is required
            to schedule and lock the job dates. Remaining balance of{' '}
            {formatCurrency(balanceDue, country)} is due upon satisfactory completion.
          </p>
          <p style={{ margin: 0 }}>
            3. Scope covers {roomCount} room{roomCount === 1 ? '' : 's'} · {paintTierName} ·
            coverage {paintCoverage} {displayAreaUnit} per{' '}
            {displayLiquid === 'Gallons' ? 'gallon' : 'liter'}
            {roomCount === 1
              ? ` · ${surfaceName} · openings ${doors}/${windows} (${doorArea}/${windowArea} ${displayAreaUnit})`
              : ''}
            .
          </p>
        </div>
      </div>
    </div>
  )
}

function SectionLabel({ children }) {
  return (
    <p
      style={{
        color: '#64748b',
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
        margin: '0 0 10px',
      }}
    >
      {children}
    </p>
  )
}

function SpecBadge({ label }) {
  return (
    <span
      style={{
        display: 'inline-block',
        backgroundColor: '#F59E0B',
        color: '#0f172a',
        fontWeight: 800,
        fontSize: '10px',
        padding: '4px 8px',
        borderRadius: '6px',
      }}
    >
      {label}
    </span>
  )
}

function ScopeCard({ label, value }) {
  return (
    <div
      style={{
        backgroundColor: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: '10px',
        padding: '12px',
        textAlign: 'center',
      }}
    >
      <p style={{ fontSize: '10px', color: '#64748b', margin: 0, fontWeight: 600 }}>{label}</p>
      <p style={{ fontWeight: 700, color: '#0f172a', margin: '6px 0 0', fontSize: '13px' }}>
        {value}
      </p>
    </div>
  )
}

function LineRow({ title, detail, amount, last = false }) {
  return (
    <tr style={{ borderBottom: last ? 'none' : '1px solid #e2e8f0' }}>
      <td style={{ padding: '12px', color: '#334155' }}>
        <p style={{ fontWeight: 700, margin: 0, color: '#0f172a' }}>{title}</p>
        <p style={{ fontSize: '11px', color: '#94a3b8', margin: '2px 0 0' }}>{detail}</p>
      </td>
      <td
        style={{
          padding: '12px',
          textAlign: 'right',
          fontWeight: 700,
          color: '#0f172a',
          whiteSpace: 'nowrap',
        }}
      >
        {amount}
      </td>
    </tr>
  )
}
