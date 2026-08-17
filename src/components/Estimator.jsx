import { useEffect, useMemo, useState } from 'react'
import {
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  CreditCard,
  Droplets,
  FileText,
  Globe,
  History,
  ImagePlus,
  Info,
  LoaderCircle,
  Mail,
  MapPin,
  Package,
  Paintbrush,
  Phone,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react'
import {
  ADDON_OPTIONS,
  FINISH_OPTIONS,
  SURFACE_OPTIONS,
  buildWhatsAppSummary,
  computeMultiRoomEstimate,
  createDefaultRoom,
  defaultAddonPrices,
  formatCurrency,
  formatPaintVolume,
  getPaintTier,
  getPaintTiers,
  getRoomPresets,
  makeQuoteId,
  toNumber,
} from '../lib/calc'
import { DEFAULT_BRAND, fileToLogoDataUrl, normalizeHex } from '../lib/branding'
import {
  buildDepositPaymentUrl,
  PAYMENT_PROVIDERS,
  resolveDepositPaymentUrl,
  isStripeCheckoutProvider,
} from '../lib/payments'
import { fileToJobsitePhoto, MAX_PHOTOS_PER_ROOM } from '../lib/photos'
import { getRegion, regionSettings, snapshotRegion } from '../lib/regions'
import {
  addQuoteToHistory,
  deleteQuoteFromHistory,
  loadQuoteHistory,
  toModalEstimate,
  updateQuoteInHistory,
} from '../lib/quoteHistory'
import AuthModal from './AuthModal'
import EstimatePDFModal from './EstimatePDFModal'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  deleteQuoteFromCloud,
  loadProfileSettings,
  pushLocalQuotesToCloud,
  syncQuotesFromCloud,
  upsertProfileSettings,
  upsertQuoteToCloud,
} from '../lib/cloudSync'

const SETTINGS_KEY = 'smartquote-settings'
const inputClass =
  'w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-3 text-sm font-semibold text-slate-100 outline-none transition placeholder:font-medium placeholder:text-slate-500 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30'

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export default function Estimator() {
  const saved = loadSettings()
  const [activeTab, setActiveTab] = useState('estimator')
  const [country, setCountry] = useState(() => saved?.country || 'US')
  const region = getRegion(country)
  const paintTiers = getPaintTiers(country)

  const [openSections, setOpenSections] = useState({
    client: true,
    rooms: false,
    bom: false,
    addons: false,
    pricing: false,
  })

  const [companyName, setCompanyName] = useState(
    () => saved?.companyName ?? 'Apex Painting Co.',
  )
  const [companyPhone, setCompanyPhone] = useState(
    () => saved?.companyPhone ?? '+1 (800) 555-0199',
  )
  const [companyLogo, setCompanyLogo] = useState(() => saved?.companyLogo || null)
  const [brandPrimary, setBrandPrimary] = useState(
    () => saved?.brandPrimary || DEFAULT_BRAND.primaryColor,
  )
  const [brandAccent, setBrandAccent] = useState(
    () => saved?.brandAccent || DEFAULT_BRAND.accentColor,
  )
  const [licenseNumber, setLicenseNumber] = useState(() => saved?.licenseNumber || '')
  const [logoError, setLogoError] = useState('')
  const [logoBusy, setLogoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [photoBusyRoomId, setPhotoBusyRoomId] = useState(null)
  const [paymentProvider, setPaymentProvider] = useState(() => saved?.paymentProvider || 'none')
  const [paypalHandle, setPaypalHandle] = useState(() => saved?.paypalHandle || '')
  const [stripePaymentLink, setStripePaymentLink] = useState(
    () => saved?.stripePaymentLink || '',
  )
  const [paymentError, setPaymentError] = useState('')
  const [quoteBusy, setQuoteBusy] = useState(false)

  const [clientName, setClientName] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [clientAddress, setClientAddress] = useState('')
  const [projectNotes, setProjectNotes] = useState('')
  const [clientError, setClientError] = useState('')
  const [roomError, setRoomError] = useState('')

  const [rooms, setRooms] = useState(() => [
    createDefaultRoom(saved?.country || 'US', { name: 'Living Room' }),
  ])

  const [selectedTier, setSelectedTier] = useState(() => saved?.selectedTier || 'prem')
  const [paintPrice, setPaintPrice] = useState(() => {
    if (saved?.paintPrice) return String(saved.paintPrice)
    const tier = getPaintTier(saved?.selectedTier || 'prem', saved?.country || 'US')
    return String(tier.pricePerUnit)
  })
  const [laborRate, setLaborRate] = useState(
    () => saved?.laborRate ?? String(getRegion(saved?.country || 'US').defLabor),
  )
  const [coverageRate, setCoverageRate] = useState(
    () => String(getRegion(saved?.country || 'US').coverage),
  )
  const [marginPercent, setMarginPercent] = useState(() => saved?.marginPercent ?? '20')
  const [depositPercent, setDepositPercent] = useState(() => saved?.depositPercent ?? '20')
  const [taxPercent, setTaxPercent] = useState(() => saved?.taxPercent ?? '5')
  const [discountValue, setDiscountValue] = useState(() => saved?.discountValue ?? '0')
  const [discountType, setDiscountType] = useState(() => saved?.discountType || 'flat')

  const [selectedAddons, setSelectedAddons] = useState({
    ceiling: false,
    trim: false,
    drywall: false,
    powerwash: false,
  })
  const [addonPrices, setAddonPrices] = useState(() => ({
    ...defaultAddonPrices(),
    ...(saved?.addonPrices || {}),
  }))

  const [history, setHistory] = useState(() => loadQuoteHistory())
  const [quote, setQuote] = useState(null)
  const [copiedText, setCopiedText] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [infoView, setInfoView] = useState('menu')
  const [authOpen, setAuthOpen] = useState(false)
  const [authUser, setAuthUser] = useState(null)
  const [syncStatus, setSyncStatus] = useState('') // '', syncing, synced, offline, error

  const calc = useMemo(
    () =>
      computeMultiRoomEstimate({
        rooms,
        paintPrice,
        laborRate,
        country,
        coverageRate,
        marginPercent,
        depositPercent,
        taxPercent,
        discountValue,
        discountType,
        selectedAddons,
        addonPrices,
      }),
    [
      rooms,
      paintPrice,
      laborRate,
      country,
      coverageRate,
      marginPercent,
      depositPercent,
      taxPercent,
      discountValue,
      discountType,
      selectedAddons,
      addonPrices,
    ],
  )

  const activeTier = getPaintTier(selectedTier, country)

  const depositPaymentUrl = useMemo(
    () =>
      buildDepositPaymentUrl({
        provider: paymentProvider,
        paypalHandle,
        stripePaymentLink,
        amount: calc.depositRequired,
        currencyCode: region.currencyCode,
        clientName,
      }),
    [
      paymentProvider,
      paypalHandle,
      stripePaymentLink,
      calc.depositRequired,
      region.currencyCode,
      clientName,
    ],
  )

  useEffect(() => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        companyName,
        companyPhone,
        companyLogo,
        brandPrimary,
        brandAccent,
        licenseNumber,
        paymentProvider,
        paypalHandle,
        stripePaymentLink,
        country,
        paintPrice,
        laborRate,
        marginPercent,
        depositPercent,
        taxPercent,
        discountValue,
        discountType,
        selectedTier,
        addonPrices,
      }),
    )
  }, [
    companyName,
    companyPhone,
    companyLogo,
    brandPrimary,
    brandAccent,
    licenseNumber,
    paymentProvider,
    paypalHandle,
    stripePaymentLink,
    country,
    paintPrice,
    laborRate,
    marginPercent,
    depositPercent,
    taxPercent,
    discountValue,
    discountType,
    selectedTier,
    addonPrices,
  ])

  useEffect(() => {
    document.title = `CoatCraft · ${formatCurrency(calc.finalPrice, country)}`
    return () => {
      document.title = 'CoatCraft'
    }
  }, [calc.finalPrice, country])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined

    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(data.session?.user || null)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user || null)
    })

    return () => sub?.subscription?.unsubscribe?.()
  }, [])

  useEffect(() => {
    if (!authUser) {
      setSyncStatus(isSupabaseConfigured ? '' : 'offline')
      return undefined
    }

    let cancelled = false
    ;(async () => {
      setSyncStatus('syncing')
      try {
        const remoteProfile = await loadProfileSettings()
        if (!cancelled && remoteProfile) {
          if (remoteProfile.companyName) setCompanyName(remoteProfile.companyName)
          if (remoteProfile.companyPhone != null) setCompanyPhone(remoteProfile.companyPhone)
          if (remoteProfile.companyLogo != null) setCompanyLogo(remoteProfile.companyLogo)
          if (remoteProfile.brandPrimary) setBrandPrimary(remoteProfile.brandPrimary)
          if (remoteProfile.brandAccent) setBrandAccent(remoteProfile.brandAccent)
          if (remoteProfile.licenseNumber != null) setLicenseNumber(remoteProfile.licenseNumber)
          if (remoteProfile.paymentProvider) setPaymentProvider(remoteProfile.paymentProvider)
          if (remoteProfile.paypalHandle != null) setPaypalHandle(remoteProfile.paypalHandle)
          if (remoteProfile.stripePaymentLink != null) {
            setStripePaymentLink(remoteProfile.stripePaymentLink)
          }
          if (remoteProfile.country) setCountry(remoteProfile.country)
        }

        await pushLocalQuotesToCloud(loadQuoteHistory())
        const result = await syncQuotesFromCloud()
        if (!cancelled && result.history) setHistory(result.history)
        if (!cancelled) setSyncStatus(result.ok ? 'synced' : 'error')
      } catch {
        if (!cancelled) setSyncStatus('error')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [authUser])

  useEffect(() => {
    if (!authUser) return undefined
    const t = window.setTimeout(() => {
      upsertProfileSettings({
        companyName,
        companyPhone,
        companyLogo,
        brandPrimary,
        brandAccent,
        licenseNumber,
        paymentProvider,
        paypalHandle,
        stripePaymentLink,
        country,
        paintPrice,
        laborRate,
        marginPercent,
        depositPercent,
        taxPercent,
        discountValue,
        discountType,
        selectedTier,
        addonPrices,
      })
    }, 1200)
    return () => window.clearTimeout(t)
  }, [
    authUser,
    companyName,
    companyPhone,
    companyLogo,
    brandPrimary,
    brandAccent,
    licenseNumber,
    paymentProvider,
    paypalHandle,
    stripePaymentLink,
    country,
    paintPrice,
    laborRate,
    marginPercent,
    depositPercent,
    taxPercent,
    discountValue,
    discountType,
    selectedTier,
    addonPrices,
  ])

  useEffect(() => {
    if (!infoOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setInfoOpen(false)
        setInfoView('menu')
      }
    }
    const onClick = (e) => {
      if (!e.target.closest?.('[data-info-menu]')) {
        setInfoOpen(false)
        setInfoView('menu')
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [infoOpen])

  const toggleSection = (section) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }))
  }

  const handleCountryChange = (code) => {
    const next = getRegion(code)
    const tiers = getPaintTiers(code)
    const tier = tiers.find((t) => t.id === selectedTier) || tiers[1]
    setCountry(code)
    setPaintPrice(String(tier.pricePerUnit))
    setLaborRate(String(next.defLabor))
    setCoverageRate(String(next.coverage))
    setRooms((prev) =>
      prev.map((room, i) => ({
        ...room,
        length: next.defLength,
        width: next.defWidth,
        height: next.defHeight,
        name: i === 0 ? room.name : room.name,
      })),
    )
  }

  const handleTierSelect = (tier) => {
    setSelectedTier(tier.id)
    setPaintPrice(String(tier.pricePerUnit))
  }

  const updateRoom = (id, field, value) => {
    setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)))
  }

  const addRoomPhoto = async (roomId, file) => {
    const room = rooms.find((r) => r.id === roomId)
    const existing = room?.photos || []
    if (existing.length >= MAX_PHOTOS_PER_ROOM) {
      setPhotoError(`Max ${MAX_PHOTOS_PER_ROOM} photos per room.`)
      return
    }
    setPhotoBusyRoomId(roomId)
    setPhotoError('')
    try {
      const photo = await fileToJobsitePhoto(file)
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId
            ? { ...r, photos: [...(r.photos || []), photo].slice(0, MAX_PHOTOS_PER_ROOM) }
            : r,
        ),
      )
    } catch (err) {
      setPhotoError(err?.message || 'Could not add photo.')
    } finally {
      setPhotoBusyRoomId(null)
    }
  }

  const removeRoomPhoto = (roomId, photoId) => {
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? { ...r, photos: (r.photos || []).filter((p) => p.id !== photoId) }
          : r,
      ),
    )
  }

  const updatePhotoCaption = (roomId, photoId, caption) => {
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              photos: (r.photos || []).map((p) =>
                p.id === photoId ? { ...p, caption } : p,
              ),
            }
          : r,
      ),
    )
  }

  const addRoom = (preset) => {
    const base = createDefaultRoom(country, {
      name: preset?.name || `Room ${rooms.length + 1}`,
      length: String(preset?.length ?? getRegion(country).defLength),
      width: String(preset?.width ?? getRegion(country).defWidth),
      height: String(preset?.height ?? getRegion(country).defHeight),
      doors: String(preset?.doors ?? 1),
      windows: String(preset?.windows ?? 1),
    })
    setRooms((prev) => [...prev, base])
    setRoomError('')
    setOpenSections((prev) => ({ ...prev, rooms: true }))
  }

  const removeRoom = (id) => {
    if (rooms.length <= 1) {
      setRoomError('At least one room is required.')
      return
    }
    setRooms((prev) => prev.filter((r) => r.id !== id))
    setRoomError('')
  }

  const generateQuote = async () => {
    if (!clientName.trim()) {
      setClientError('Enter a client name before generating a quote.')
      setOpenSections((prev) => ({ ...prev, client: true }))
      setActiveTab('estimator')
      return
    }

    const issuedAt = new Date()
    const quoteId = makeQuoteId(issuedAt)
    const primary = rooms[0] || createDefaultRoom(country)
    const trimmedClient = clientName.trim()

    let depositPaymentUrl = buildDepositPaymentUrl({
      provider: paymentProvider,
      paypalHandle,
      stripePaymentLink,
      amount: calc.depositRequired,
      currencyCode: region.currencyCode,
      quoteId,
      clientName: trimmedClient,
    })

    setPaymentError('')
    if (isStripeCheckoutProvider(paymentProvider) && calc.depositRequired > 0) {
      setQuoteBusy(true)
      try {
        const resolved = await resolveDepositPaymentUrl({
          provider: paymentProvider,
          amount: calc.depositRequired,
          currencyCode: region.currencyCode,
          quoteId,
          clientName: trimmedClient,
          companyName,
        })
        depositPaymentUrl = resolved.url
      } catch (err) {
        setPaymentError(
          err?.message ||
            'Could not create Stripe Checkout link. Quote will still save — client can retry Pay Deposit.',
        )
        depositPaymentUrl = null
      } finally {
        setQuoteBusy(false)
      }
    }

    const newQuote = {
      id: quoteId,
      quoteId,
      createdAt: issuedAt.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      date: issuedAt.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
      companyName,
      companyPhone,
      companyLogo,
      brandPrimary,
      brandAccent,
      licenseNumber,
      paymentProvider,
      paypalHandle,
      stripePaymentLink,
      depositPaymentUrl,
      clientName: trimmedClient,
      clientAddress: clientAddress.trim(),
      clientPhone: clientPhone.trim(),
      projectNotes: projectNotes.trim(),
      notes: projectNotes.trim(),
      rooms: rooms.map((r) => ({ ...r })),
      roomCount: calc.roomCount,
      length: toNumber(primary.length),
      width: toNumber(primary.width),
      height: toNumber(primary.height),
      doors: toNumber(primary.doors),
      windows: toNumber(primary.windows),
      coats: Number(primary.coats) || 2,
      surfaceTexture: Number(primary.texture) || 1,
      paintFinish: primary.finish || 'Satin',
      paintTierId: selectedTier,
      paintTierName: activeTier.name,
      paintTierBrand: activeTier.brand,
      paintPrice: toNumber(paintPrice),
      laborRate: toNumber(laborRate),
      marginPercent: calc.marginPercent,
      depositPercent: calc.depositPercent,
      taxPercent: calc.taxPercent,
      taxAmount: calc.taxAmount,
      discountType: calc.discountType,
      discountValue: calc.discountValue,
      discountAmount: calc.discountAmount,
      selectedAddons: { ...selectedAddons },
      addonPrices: { ...addonPrices },
      addonsList: calc.addonsList,
      addonsCost: calc.addonsCost,
      bom: calc.bom,
      country,
      ...snapshotRegion(country),
      coverage: calc.coverageUsed,
      coverageRate: calc.coverageUsed,
      totalSqFt: calc.billableArea,
      gallonsNeeded: calc.paintNeeded,
      paintNeeded: calc.paintNeeded,
      paintCost: calc.paintCost,
      laborCost: calc.laborCost,
      baseTotal: calc.baseTotal,
      marginAmount: calc.marginAmount,
      finalPrice: calc.finalPrice,
      depositRequired: calc.depositRequired,
      roomScopes: calc.roomScopes,
    }

    setHistory(addQuoteToHistory(newQuote, history))
    setClientError('')
    setQuote(toModalEstimate(newQuote, companyName))
    if (authUser) {
      upsertQuoteToCloud(newQuote).then((r) => {
        if (r.ok) setSyncStatus('synced')
      })
    }
  }

  const copyWhatsAppSummary = async () => {
    const summary = buildWhatsAppSummary({
      clientName,
      rooms,
      calc,
      country,
      paintTierName: activeTier.name,
      companyName,
    })
    try {
      await navigator.clipboard.writeText(summary)
      setCopiedText(true)
      setTimeout(() => setCopiedText(false), 2500)
    } catch {
      setCopiedText(false)
    }
  }

  const pillActive = 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
  const pillIdle = 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
  const presets = getRoomPresets(country)

  return (
    <div className="min-h-dvh bg-[#0b1220] pb-16 font-sans text-slate-100 selection:bg-amber-500 selection:text-slate-950">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0b1220]/95 backdrop-blur-xl">
        <div className="mx-auto grid h-[4.25rem] max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:px-6 lg:px-8">
          {/* Brand — always CoatCraft PRO (white-label lives in branding panel) */}
          <div className="flex min-w-0 items-center gap-2.5 justify-self-start">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 shadow-lg shadow-amber-500/25">
              <span className="text-base font-black leading-none text-slate-950">C</span>
            </div>
            <div className="min-w-0">
              <h1 className="flex items-center gap-1.5 text-[17px] font-black tracking-tight text-white">
                CoatCraft
                <span className="rounded-md bg-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-slate-950">
                  PRO
                </span>
              </h1>
            </div>
          </div>

          {/* Center tabs — underline style */}
          <nav className="flex items-end justify-center gap-1 self-stretch pt-2">
            <TabButton
              active={activeTab === 'estimator'}
              onClick={() => setActiveTab('estimator')}
              label="Estimator"
            />
            <TabButton
              active={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              label="Quotes"
              badge={history.length}
            />
          </nav>

          <div className="flex items-center justify-self-end gap-2">
            <div className="hidden items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs sm:flex">
              <span className="font-bold lowercase text-slate-400">{country.toLowerCase()}</span>
              <select
                value={country}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="max-w-[9.5rem] cursor-pointer truncate bg-transparent font-semibold text-slate-200 focus:outline-none"
                aria-label="Country"
              >
                {Object.keys(regionSettings).map((key) => (
                  <option key={key} value={key} className="bg-slate-900">
                    {regionSettings[key].label.replace(/^[^\s]+\s/, '')}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition sm:h-9 sm:w-auto sm:gap-1.5 sm:px-2.5 ${
                authUser
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700/80 bg-slate-900/80 text-slate-400 hover:text-white'
              }`}
              title={authUser ? authUser.email : 'Cloud sync login'}
            >
              <Cloud className="h-3.5 w-3.5" />
              <span className="hidden text-[11px] font-bold sm:inline">
                {authUser
                  ? syncStatus === 'syncing'
                    ? 'Syncing…'
                    : syncStatus === 'synced'
                      ? 'Synced'
                      : 'Cloud'
                  : 'Sync'}
              </span>
            </button>

            <InfoMenu
              infoOpen={infoOpen}
              infoView={infoView}
              setInfoOpen={setInfoOpen}
              setInfoView={setInfoView}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-7 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs sm:hidden">
          <Globe className="h-3.5 w-3.5 text-amber-400" />
          <select
            value={country}
            onChange={(e) => handleCountryChange(e.target.value)}
            className="w-full bg-transparent font-bold text-slate-200 focus:outline-none"
          >
            {Object.keys(regionSettings).map((key) => (
              <option key={key} value={key} className="bg-slate-900">
                {regionSettings[key].label}
              </option>
            ))}
          </select>
        </div>

        {activeTab === 'estimator' && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="space-y-3.5 lg:col-span-7">
              {/* 1. Client + notes */}
              <Accordion
                index={1}
                title="Client & job info"
                subtitle="Contact, address & project scope notes"
                open={openSections.client}
                onToggle={() => toggleSection('client')}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <FieldLabel>
                      Client name <span className="text-rose-400">*</span>
                    </FieldLabel>
                    <IconInput icon={User}>
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => {
                          setClientName(e.target.value)
                          if (e.target.value.trim()) setClientError('')
                        }}
                        placeholder="e.g. Alex Morgan"
                        className={`${inputClass} pl-10 pr-3 ${clientError ? 'border-rose-500' : ''}`}
                      />
                    </IconInput>
                    {clientError ? (
                      <p className="mt-1.5 text-xs font-medium text-rose-400">{clientError}</p>
                    ) : null}
                  </div>
                  <div>
                    <FieldLabel>Phone / WhatsApp</FieldLabel>
                    <IconInput icon={Phone}>
                      <input
                        type="tel"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder={region.phonePlaceholder}
                        className={`${inputClass} pl-10 pr-3`}
                      />
                    </IconInput>
                  </div>
                  <div>
                    <FieldLabel>Property address</FieldLabel>
                    <IconInput icon={MapPin}>
                      <input
                        type="text"
                        value={clientAddress}
                        onChange={(e) => setClientAddress(e.target.value)}
                        placeholder="Street, City"
                        className={`${inputClass} pl-10 pr-3`}
                      />
                    </IconInput>
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>
                      <span className="inline-flex items-center gap-1.5">
                        <StickyNote className="h-3.5 w-3.5 text-amber-400" />
                        Project scope notes
                      </span>
                    </FieldLabel>
                    <textarea
                      value={projectNotes}
                      onChange={(e) => setProjectNotes(e.target.value)}
                      rows={3}
                      placeholder="Scaffold required, pet alert, wall prep notes…"
                      className={`${inputClass} resize-y px-3 py-2.5 font-medium`}
                    />
                  </div>
                </div>
              </Accordion>

              {/* 2. Multi-room builder */}
              <Accordion
                index={2}
                title={`Room-by-room scope (${rooms.length})`}
                subtitle="Add rooms across the whole home or building"
                open={openSections.rooms}
                onToggle={() => toggleSection('rooms')}
              >
                <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-1">
                  <span className="text-[10px] font-bold uppercase text-amber-400">
                    Quick add:
                  </span>
                  {presets.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => addRoom(p)}
                      className="whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[10px] text-slate-300 transition hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-300"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>

                {roomError ? (
                  <p className="text-xs font-medium text-rose-400">{roomError}</p>
                ) : null}

                <div className="space-y-4">
                  {rooms.map((room) => (
                    <div
                      key={room.id}
                      className="relative space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <input
                          type="text"
                          value={room.name}
                          onChange={(e) => updateRoom(room.id, 'name', e.target.value)}
                          className="w-full border-b border-dashed border-amber-500/40 bg-transparent pb-0.5 text-sm font-bold text-amber-400 focus:outline-none"
                        />
                        {rooms.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => removeRoom(room.id)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:text-rose-400"
                            aria-label={`Remove ${room.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        {['length', 'width', 'height'].map((field) => (
                          <div key={field}>
                            <label className="mb-1 block text-[10px] capitalize text-slate-400">
                              {field} ({region.unit})
                            </label>
                            <input
                              type="number"
                              inputMode="decimal"
                              value={room[field]}
                              onChange={(e) => updateRoom(room.id, field, e.target.value)}
                              className="w-full rounded-lg border border-slate-800 bg-slate-950 py-2 text-center text-xs font-bold"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Doors</label>
                          <input
                            type="number"
                            value={room.doors}
                            onChange={(e) => updateRoom(room.id, 'doors', e.target.value)}
                            className="w-full rounded-lg border border-slate-800 bg-slate-950 py-2 text-center text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Windows</label>
                          <input
                            type="number"
                            value={room.windows}
                            onChange={(e) => updateRoom(room.id, 'windows', e.target.value)}
                            className="w-full rounded-lg border border-slate-800 bg-slate-950 py-2 text-center text-xs font-bold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Coats</label>
                          <select
                            value={room.coats}
                            onChange={(e) => updateRoom(room.id, 'coats', e.target.value)}
                            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-2 text-xs font-bold text-slate-200"
                          >
                            <option value="1">1 Coat</option>
                            <option value="2">2 Coats</option>
                            <option value="3">3 Coats</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Texture</label>
                          <select
                            value={room.texture}
                            onChange={(e) => updateRoom(room.id, 'texture', e.target.value)}
                            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-2 text-xs font-bold text-slate-200"
                          >
                            {SURFACE_OPTIONS.map((s) => (
                              <option key={s.value} value={String(s.value)}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Finish</label>
                          <select
                            value={room.finish}
                            onChange={(e) => updateRoom(room.id, 'finish', e.target.value)}
                            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-2 text-xs font-bold text-slate-200"
                          >
                            {FINISH_OPTIONS.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
                        <input
                          type="checkbox"
                          checked={Boolean(room.needsPrimer)}
                          onChange={(e) => updateRoom(room.id, 'needsPrimer', e.target.checked)}
                          className="accent-amber-500"
                        />
                        <span className="font-semibold text-slate-300">Apply primer coat</span>
                        <span className="text-[10px] text-slate-500">
                          (adds primer to BOM shopping list)
                        </span>
                      </label>

                      <div className="border-t border-slate-800 pt-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                            <Camera className="h-3.5 w-3.5 text-amber-400" />
                            Jobsite photos ({(room.photos || []).length}/{MAX_PHOTOS_PER_ROOM})
                          </p>
                          {(room.photos || []).length < MAX_PHOTOS_PER_ROOM ? (
                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-amber-400 hover:border-amber-500/40">
                              <Camera className="h-3 w-3" />
                              {photoBusyRoomId === room.id ? 'Adding…' : 'Add photo'}
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                disabled={photoBusyRoomId === room.id}
                                onChange={(e) => {
                                  const file = e.target.files?.[0]
                                  e.target.value = ''
                                  if (file) addRoomPhoto(room.id, file)
                                }}
                              />
                            </label>
                          ) : null}
                        </div>
                        {(room.photos || []).length === 0 ? (
                          <p className="text-[10px] text-slate-500">
                            Attach before/condition shots to document cracks, dampness, or damage.
                          </p>
                        ) : (
                          <div className="grid grid-cols-3 gap-2">
                            {(room.photos || []).map((photo) => (
                              <div
                                key={photo.id}
                                className="relative overflow-hidden rounded-lg border border-slate-700 bg-slate-950"
                              >
                                <img
                                  src={photo.dataUrl}
                                  alt=""
                                  className="aspect-square w-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeRoomPhoto(room.id, photo.id)}
                                  className="absolute right-1 top-1 rounded-md bg-slate-950/80 p-1 text-slate-300 hover:text-rose-400"
                                  aria-label="Remove photo"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                                <input
                                  type="text"
                                  value={photo.caption || ''}
                                  onChange={(e) =>
                                    updatePhotoCaption(room.id, photo.id, e.target.value)
                                  }
                                  placeholder="Note…"
                                  className="w-full border-t border-slate-800 bg-slate-900 px-1.5 py-1 text-[9px] text-slate-300 outline-none placeholder:text-slate-600"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {photoError ? (
                  <p className="text-xs font-medium text-rose-400">{photoError}</p>
                ) : null}

                <button
                  type="button"
                  onClick={() => addRoom()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-amber-500/40 bg-slate-900 py-3 text-xs font-bold text-amber-400 transition hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  Add another room to scope
                </button>
              </Accordion>

              {/* 3. BOM shopping list */}
              <Accordion
                index={3}
                title="Material bill of materials (BOM)"
                subtitle="Auto-calculated store shopping list"
                open={openSections.bom}
                onToggle={() => toggleSection('bom')}
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <BomCard
                    icon={Box}
                    label={calc.bom?.bulkLabel || '5-Gal Buckets'}
                    qty={calc.bom?.bulkCount ?? 0}
                  />
                  <BomCard
                    icon={Package}
                    label={calc.bom?.unitLabel || '1-Gal Cans'}
                    qty={calc.bom?.unitCount ?? 0}
                  />
                  <BomCard
                    icon={Wrench}
                    label="Tape Rolls"
                    qty={calc.bom?.tapeRolls ?? 0}
                  />
                  <BomCard
                    icon={Paintbrush}
                    label="Primer"
                    qty={calc.bom?.primerGallons ?? 0}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Drop cloths: <span className="font-bold text-slate-300">{calc.bom?.dropCloths ?? 0}</span>
                  {calc.bom?.primerNeeded
                    ? ' · Primer included for rooms with “Apply primer coat” checked.'
                    : ' · Toggle primer on a room to add primer cans to this list.'}
                </p>
              </Accordion>

              {/* 4. Tiers + add-ons */}
              <Accordion
                index={4}
                title="Paint quality & upsell add-ons"
                subtitle="Brand tiers and optional jobsite services"
                open={openSections.addons}
                onToggle={() => toggleSection('addons')}
              >
                <div>
                  <FieldLabel>
                    <span className="inline-flex items-center gap-1.5">
                      <Package className="h-3.5 w-3.5 text-amber-400" />
                      Material quality tier
                    </span>
                  </FieldLabel>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {paintTiers.map((tier) => {
                      const active = selectedTier === tier.id
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => handleTierSelect(tier)}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-amber-400 bg-amber-500/10 shadow-md'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          <p className="text-xs font-bold text-amber-400">{tier.name}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">{tier.brand}</p>
                          <p className="mt-2 text-sm font-black text-white">
                            {region.currency}
                            {tier.pricePerUnit}{' '}
                            <span className="text-[10px] font-normal text-slate-400">
                              / {region.liquidShort}
                            </span>
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-800/80 pt-4">
                  <FieldLabel>
                    <span className="inline-flex items-center gap-1.5">
                      <Wrench className="h-3.5 w-3.5 text-amber-400" />
                      Optional jobsite add-ons
                    </span>
                  </FieldLabel>
                  <p className="mb-3 text-[11px] text-slate-500">
                    Toggle a service, then edit your own price — saved for future quotes.
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {ADDON_OPTIONS.map((item) => {
                      const on = selectedAddons[item.key]
                      const priceVal = addonPrices[item.key] ?? item.price
                      return (
                        <div
                          key={item.key}
                          className={`rounded-xl border p-3 transition ${
                            on
                              ? 'border-blue-500/50 bg-blue-950/40 text-blue-200'
                              : 'border-slate-800 bg-slate-950 text-slate-400'
                          }`}
                        >
                          <label className="flex cursor-pointer items-start gap-2">
                            <input
                              type="checkbox"
                              checked={on}
                              onChange={(e) =>
                                setSelectedAddons((prev) => ({
                                  ...prev,
                                  [item.key]: e.target.checked,
                                }))
                              }
                              className="mt-0.5 accent-amber-500"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold text-slate-200">
                                {item.emoji} {item.name}
                              </span>
                              <span className="mt-0.5 block text-[10px] text-slate-500">
                                Default {formatCurrency(item.price, country)}
                              </span>
                            </span>
                          </label>
                          <div className="mt-2.5 flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              Your price
                            </span>
                            <div className="relative flex-1">
                              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-amber-400/80">
                                {region.currency}
                              </span>
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="1"
                                value={priceVal}
                                onChange={(e) =>
                                  setAddonPrices((prev) => ({
                                    ...prev,
                                    [item.key]: e.target.value,
                                  }))
                                }
                                onFocus={() =>
                                  setSelectedAddons((prev) => ({
                                    ...prev,
                                    [item.key]: true,
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pl-7 pr-2 text-right text-xs font-black text-amber-400 outline-none focus:border-amber-500"
                              />
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddonPrices(defaultAddonPrices())}
                    className="mt-3 text-[11px] font-bold text-slate-500 transition hover:text-amber-400"
                  >
                    Reset add-on prices to defaults
                  </button>
                </div>
              </Accordion>

              {/* 5. Tax / discount / margin */}
              <Accordion
                index={5}
                title="Financial settings"
                subtitle="Margin, tax/VAT, discounts & deposit"
                open={openSections.pricing}
                onToggle={() => toggleSection('pricing')}
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <FieldLabel>Profit margin %</FieldLabel>
                    <input
                      type="number"
                      value={marginPercent}
                      onChange={(e) => setMarginPercent(e.target.value)}
                      className={`${inputClass} py-2.5 text-center font-black text-amber-400`}
                    />
                  </div>
                  <div>
                    <FieldLabel>Tax / VAT %</FieldLabel>
                    <input
                      type="number"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      className={`${inputClass} py-2.5 text-center font-bold`}
                    />
                  </div>
                  <div>
                    <FieldLabel>Deposit %</FieldLabel>
                    <input
                      type="number"
                      value={depositPercent}
                      onChange={(e) => setDepositPercent(e.target.value)}
                      className={`${inputClass} py-2.5 text-center font-black text-blue-400`}
                    />
                  </div>
                  <div>
                    <FieldLabel>Labor / hr</FieldLabel>
                    <input
                      type="number"
                      value={laborRate}
                      onChange={(e) => setLaborRate(e.target.value)}
                      className={`${inputClass} py-2.5 text-center font-bold`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-1">
                    <FieldLabel>Discount type</FieldLabel>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'flat', label: region.currency },
                        { id: 'percent', label: '%' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDiscountType(opt.id)}
                          className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                            discountType === opt.id ? pillActive : pillIdle
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>
                      Seasonal discount ({discountType === 'percent' ? '%' : region.currency})
                    </FieldLabel>
                    <input
                      type="number"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className={`${inputClass} py-2.5 text-center font-black text-rose-400`}
                    />
                  </div>
                </div>
              </Accordion>
            </div>

            {/* Live summary — matches CoatCraft PRO mock */}
            <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-5">
              <div className="relative space-y-5 overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/90 p-6 shadow-2xl shadow-black/40">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className="text-[11px] font-black uppercase tracking-[0.14em] text-amber-400">
                      Multi-room estimate
                    </span>
                  </div>
                  <span className="inline-flex rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-300/90">
                    {calc.roomCount} room{calc.roomCount === 1 ? '' : 's'} · {activeTier.badge}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="mb-2 flex items-center gap-1.5 text-slate-500">
                      <Square className="h-3.5 w-3.5" strokeWidth={2} />
                      <p className="text-[10px] font-bold uppercase tracking-wide">Total area</p>
                    </div>
                    <p className="text-lg font-black tabular text-white">
                      {Math.round(calc.billableArea)}{' '}
                      <span className="text-xs font-semibold text-slate-400">{region.areaUnit}</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="mb-2 flex items-center gap-1.5 text-slate-500">
                      <Droplets className="h-3.5 w-3.5" strokeWidth={2} />
                      <p className="text-[10px] font-bold uppercase tracking-wide">Material needed</p>
                    </div>
                    <p className="text-lg font-black tabular text-white">
                      {formatPaintVolume(calc.paintNeeded)}{' '}
                      <span className="text-xs font-semibold text-slate-400">{region.liquid}</span>
                    </p>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-4 text-[12px]">
                  <div className="flex justify-between text-slate-400">
                    <span>Paint</span>
                    <span className="font-semibold text-slate-200">
                      {formatCurrency(calc.paintCost, country)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Labor</span>
                    <span className="font-semibold text-slate-200">
                      {formatCurrency(calc.laborCost, country)}
                    </span>
                  </div>
                  {calc.addonsCost > 0 ? (
                    <div className="flex justify-between text-slate-400">
                      <span>Add-ons</span>
                      <span className="font-semibold text-slate-200">
                        {formatCurrency(calc.addonsCost, country)}
                      </span>
                    </div>
                  ) : null}
                  {calc.marginAmount > 0 ? (
                    <div className="flex justify-between text-slate-400">
                      <span>Margin ({calc.marginPercent}%)</span>
                      <span className="font-semibold text-slate-200">
                        {formatCurrency(calc.marginAmount, country)}
                      </span>
                    </div>
                  ) : null}
                  {calc.taxAmount > 0 ? (
                    <div className="flex justify-between text-slate-400">
                      <span>Tax / VAT ({calc.taxPercent}%)</span>
                      <span className="font-semibold text-slate-200">
                        {formatCurrency(calc.taxAmount, country)}
                      </span>
                    </div>
                  ) : null}
                  {calc.discountAmount > 0 ? (
                    <div className="flex justify-between text-rose-300/90">
                      <span>Discount</span>
                      <span className="font-semibold">
                        −{formatCurrency(calc.discountAmount, country)}
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-blue-500/25 bg-blue-950/35 px-3.5 py-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-blue-400" />
                    <span className="text-xs font-medium text-blue-200/90">
                      {calc.depositPercent}% required deposit
                    </span>
                  </div>
                  <span className="text-sm font-extrabold tabular text-blue-300">
                    {formatCurrency(calc.depositRequired, country)}
                  </span>
                </div>

                {depositPaymentUrl ? (
                  <a
                    href={depositPaymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500 px-4 text-sm font-black text-slate-950 transition hover:bg-emerald-400 active:scale-[0.98]"
                  >
                    <CreditCard className="h-4 w-4" />
                    Pay deposit ({formatCurrency(calc.depositRequired, country)})
                  </a>
                ) : paymentProvider === 'stripe_checkout' && calc.depositRequired > 0 ? (
                  <p className="rounded-xl border border-emerald-500/20 bg-emerald-950/30 px-3 py-2 text-[11px] text-emerald-300/90">
                    Dynamic Stripe Checkout link is created when you generate the quote.
                  </p>
                ) : null}

                <div className="space-y-1 border-t border-slate-800 pt-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    Total project price
                  </p>
                  <div className="flex items-end justify-between gap-3">
                    <p className="text-[11px] text-slate-500">
                      Includes margin{calc.taxPercent > 0 ? ', tax' : ''} &amp; scope
                    </p>
                    <p className="text-4xl font-black tracking-tight tabular text-amber-400">
                      {formatCurrency(calc.finalPrice, country)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={generateQuote}
                    disabled={quoteBusy}
                    className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60"
                  >
                    {quoteBusy ? (
                      <LoaderCircle className="h-5 w-5 animate-spin" strokeWidth={2.5} />
                    ) : (
                      <FileText className="h-5 w-5" strokeWidth={2.5} />
                    )}
                    {quoteBusy ? 'Creating checkout…' : 'Generate & view PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={copyWhatsAppSummary}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/35 bg-transparent py-3 text-xs font-bold text-amber-400 transition hover:border-amber-400/60 hover:bg-amber-500/5"
                  >
                    {copiedText ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedText ? 'Copied to clipboard!' : 'Copy WhatsApp / SMS summary'}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-xs text-slate-500">
                <p className="font-semibold text-slate-300">White-label branding</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Logo, colors &amp; license appear on your PDF header.
                </p>

                <div className="mt-3 flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                    {companyLogo ? (
                      <img src={companyLogo} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-slate-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-bold text-amber-400 transition hover:border-amber-500/40">
                      <ImagePlus className="h-3.5 w-3.5" />
                      {logoBusy ? 'Uploading…' : 'Upload logo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={logoBusy}
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          e.target.value = ''
                          if (!file) return
                          setLogoBusy(true)
                          setLogoError('')
                          try {
                            const dataUrl = await fileToLogoDataUrl(file)
                            setCompanyLogo(dataUrl)
                          } catch (err) {
                            setLogoError(err?.message || 'Upload failed')
                          } finally {
                            setLogoBusy(false)
                          }
                        }}
                      />
                    </label>
                    {companyLogo ? (
                      <button
                        type="button"
                        onClick={() => setCompanyLogo(null)}
                        className="block text-[11px] font-bold text-slate-500 hover:text-rose-400"
                      >
                        Remove logo
                      </button>
                    ) : null}
                  </div>
                </div>
                {logoError ? (
                  <p className="mt-2 text-[11px] font-medium text-rose-400">{logoError}</p>
                ) : null}

                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Company name"
                  className={`${inputClass} mt-3 px-3 py-2 text-xs`}
                />
                <input
                  type="text"
                  value={companyPhone}
                  onChange={(e) => setCompanyPhone(e.target.value)}
                  placeholder="Company phone"
                  className={`${inputClass} mt-2 px-3 py-2 text-xs`}
                />
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="License # (optional)"
                  className={`${inputClass} mt-2 px-3 py-2 text-xs`}
                />

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      Primary
                    </span>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5">
                      <input
                        type="color"
                        value={normalizeHex(brandPrimary, DEFAULT_BRAND.primaryColor)}
                        onChange={(e) => setBrandPrimary(e.target.value.toUpperCase())}
                        className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={brandPrimary}
                        onChange={(e) => setBrandPrimary(e.target.value)}
                        onBlur={() =>
                          setBrandPrimary(
                            normalizeHex(brandPrimary, DEFAULT_BRAND.primaryColor),
                          )
                        }
                        className="w-full bg-transparent text-[11px] font-bold text-slate-200 outline-none"
                      />
                    </div>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      Accent
                    </span>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5">
                      <input
                        type="color"
                        value={normalizeHex(brandAccent, DEFAULT_BRAND.accentColor)}
                        onChange={(e) => setBrandAccent(e.target.value.toUpperCase())}
                        className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={brandAccent}
                        onChange={(e) => setBrandAccent(e.target.value)}
                        onBlur={() =>
                          setBrandAccent(normalizeHex(brandAccent, DEFAULT_BRAND.accentColor))
                        }
                        className="w-full bg-transparent text-[11px] font-bold text-slate-200 outline-none"
                      />
                    </div>
                  </label>
                </div>

                <div className="mt-4 border-t border-slate-800 pt-3">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
                    Deposit payments
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Show a Pay Deposit button — PayPal.me, a fixed Stripe Payment Link, or
                    dynamic Stripe Checkout (exact deposit amount via secure server).
                  </p>
                  <select
                    value={paymentProvider}
                    onChange={(e) => {
                      setPaymentProvider(e.target.value)
                      setPaymentError('')
                    }}
                    className={`${inputClass} mt-2 px-3 py-2 text-xs`}
                  >
                    {PAYMENT_PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  {paymentProvider === 'paypal' ? (
                    <input
                      type="text"
                      value={paypalHandle}
                      onChange={(e) => setPaypalHandle(e.target.value)}
                      placeholder="PayPal.me username (e.g. ApexPainting)"
                      className={`${inputClass} mt-2 px-3 py-2 text-xs`}
                    />
                  ) : null}
                  {paymentProvider === 'stripe_link' ? (
                    <>
                      <input
                        type="url"
                        value={stripePaymentLink}
                        onChange={(e) => setStripePaymentLink(e.target.value)}
                        placeholder="https://buy.stripe.com/..."
                        className={`${inputClass} mt-2 px-3 py-2 text-xs`}
                      />
                      <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                        Create a Payment Link in Stripe for your typical deposit (or matching
                        amount). Clients open it from the Pay Deposit button.
                      </p>
                    </>
                  ) : null}
                  {paymentProvider === 'stripe_checkout' ? (
                    <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                      Creates a live Stripe Checkout session for this quote&apos;s exact deposit
                      (USD/GBP/AUD/CAD). Set{' '}
                      <code className="rounded bg-slate-950 px-1 text-amber-400">
                        STRIPE_SECRET_KEY
                      </code>{' '}
                      in Vercel env vars, then redeploy. Local Vite needs{' '}
                      <code className="rounded bg-slate-950 px-1 text-amber-400">vercel dev</code>{' '}
                      or <code className="rounded bg-slate-950 px-1 text-amber-400">VITE_API_BASE_URL</code>.
                    </p>
                  ) : null}
                  {paymentError ? (
                    <p className="mt-2 text-[11px] font-medium text-rose-400">{paymentError}</p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-slate-200">
              <History className="h-5 w-5 text-amber-400" />
              Saved estimates archive
            </h2>

            {history.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/50 px-8 py-16 text-center">
                <History className="mx-auto h-12 w-12 text-slate-600" />
                <p className="text-sm font-medium text-slate-400">No saved estimates found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {history.map((item) => {
                  const id = item.id || item.quoteId
                  const itemRegion = getRegion(item.country)
                  const roomCount = item.roomCount || item.rooms?.length || 1
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-sm transition hover:border-amber-500/50"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-bold text-slate-200">
                            {item.clientName}
                          </span>
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                            {item.createdAt || item.date}
                          </span>
                          {item.signatureDataUrl || item.status === 'accepted' ? (
                            <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-400">
                              Signed
                            </span>
                          ) : (
                            <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-500">
                              Pending
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {roomCount} room{roomCount === 1 ? '' : 's'} ·{' '}
                          {Number(item.totalSqFt || 0).toLocaleString(itemRegion.locale, {
                            maximumFractionDigits: 0,
                          })}{' '}
                          {item.areaUnit || itemRegion.areaUnit} · Deposit:{' '}
                          {formatCurrency(item.depositRequired || 0, item.country || 'US')}
                        </p>
                        <p className="text-xl font-black text-amber-400">
                          {formatCurrency(item.finalPrice, item.country || 'US')}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setQuote(toModalEstimate(item, companyName))}
                          className="rounded-xl bg-amber-500/10 p-2.5 text-amber-400 transition hover:bg-amber-500 hover:text-slate-950"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHistory(deleteQuoteFromHistory(id, history))
                            if (authUser) deleteQuoteFromCloud(id)
                          }}
                          className="rounded-xl bg-slate-800 p-2.5 text-slate-500 transition hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {quote ? (
        <EstimatePDFModal
          estimateData={quote}
          onClose={() => setQuote(null)}
          onQuoteSigned={(patch) => {
            setHistory((prev) => {
              const next = updateQuoteInHistory(patch.id || patch.quoteId, patch, prev)
              const full = next.find(
                (q) => q.id === patch.id || q.quoteId === patch.quoteId,
              )
              if (authUser && full) upsertQuoteToCloud(full)
              return next
            })
            setQuote((prev) => (prev ? { ...prev, ...patch } : prev))
          }}
        />
      ) : null}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={authUser}
        onAuthChange={(u) => setAuthUser(u)}
      />
    </div>
  )
}

function InfoMenu({ infoOpen, infoView, setInfoOpen, setInfoView }) {
  return (
    <div className="relative" data-info-menu>
      <button
        type="button"
        onClick={() => {
          setInfoOpen((o) => !o)
          setInfoView('menu')
        }}
        className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
          infoOpen
            ? 'border-amber-500/50 bg-amber-500/15 text-amber-400'
            : 'border-slate-700/80 bg-slate-900/80 text-slate-400 hover:text-white'
        }`}
        aria-label="About and contact"
        aria-expanded={infoOpen}
      >
        <Info className="h-4 w-4" />
      </button>

      {infoOpen ? (
        <div className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/50">
          {infoView === 'menu' ? (
            <div className="p-2">
              <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Help &amp; support
              </p>
              <button
                type="button"
                onClick={() => setInfoView('about')}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                <Sparkles className="h-4 w-4 text-amber-400" />
                About us
              </button>
              <button
                type="button"
                onClick={() => setInfoView('contact')}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                <Mail className="h-4 w-4 text-blue-400" />
                Contact
              </button>
            </div>
          ) : null}

          {infoView === 'about' ? (
            <div className="space-y-3 p-4">
              <button
                type="button"
                onClick={() => setInfoView('menu')}
                className="text-xs font-bold text-amber-400 hover:text-amber-300"
              >
                ← Back
              </button>
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192.png"
                  alt=""
                  className="h-12 w-12 rounded-xl ring-1 ring-amber-500/30"
                />
                <div>
                  <p className="font-black text-slate-100">CoatCraft</p>
                  <p className="text-[11px] text-slate-400">Pro painting estimator</p>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-slate-300">
                CoatCraft helps painters and trade contractors craft fast, accurate,
                professional multi-room quotes — so you look sharp on every job site.
              </p>
            </div>
          ) : null}

          {infoView === 'contact' ? (
            <div className="space-y-3 p-4">
              <button
                type="button"
                onClick={() => setInfoView('menu')}
                className="text-xs font-bold text-amber-400 hover:text-amber-300"
              >
                ← Back
              </button>
              <p className="text-sm font-bold text-slate-100">Get in touch</p>
              <p className="text-xs leading-relaxed text-slate-400">
                Questions, feedback, or partnership ideas — we&apos;d love to hear from you.
              </p>
              <a
                href="mailto:abbasirtiza80@gmail.com"
                className="flex items-center gap-3 rounded-xl border border-blue-500/30 bg-blue-950/40 px-3 py-3 text-sm font-semibold text-blue-300 transition hover:border-blue-400/50 hover:bg-blue-950/70"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span className="truncate">abbasirtiza80@gmail.com</span>
              </a>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function BomCard({ icon: Icon, label, qty }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-center">
      <Icon className="mx-auto mb-1 h-4 w-4 text-amber-400" />
      <p className="text-[10px] text-slate-400">{label}</p>
      <p className="text-sm font-black text-white">{qty}</p>
    </div>
  )
}

function TabButton({ active, onClick, label, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative px-3 pb-3 pt-2 text-sm font-semibold transition sm:px-4 ${
        active ? 'text-white' : 'text-slate-500 hover:text-slate-300'
      }`}
    >
      {label}
      {badge !== undefined && badge > 0 ? (
        <span className={active ? 'text-amber-400' : 'text-slate-500'}> ({badge})</span>
      ) : null}
      {active ? (
        <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-amber-500" />
      ) : null}
    </button>
  )
}

function Accordion({ index, title, subtitle, open, onToggle, children }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between p-4 text-left transition hover:bg-slate-800/40"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-xs font-black text-amber-400">
            {index}
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-100">{title}</h2>
            {open && subtitle ? (
              <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </button>
      {open ? (
        <div className="space-y-4 border-t border-slate-800/80 bg-[#0b1220]/50 p-5">{children}</div>
      ) : null}
    </div>
  )
}

function FieldLabel({ children }) {
  return <label className="mb-1.5 block text-xs font-medium text-slate-300">{children}</label>
}

function IconInput({ icon: Icon, children }) {
  return (
    <div className="relative">
      <Icon className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
      {children}
    </div>
  )
}
