import { getRegion } from '../lib/regions'
import { formatCurrency, formatPaintVolume } from '../lib/calc'

const PDF_OPTIONS = {
  margin: [10, 10, 10, 10],
  image: { type: 'jpeg', quality: 0.98 },
  html2canvas: {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    windowWidth: 794,
  },
  jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
}

function safeFileName(clientName) {
  return (
    String(clientName || 'Client')
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^\w.-]/g, '') || 'Client'
  )
}

function formatAreaValue(value, locale = 'en-US') {
  return Number(value || 0).toLocaleString(locale, { maximumFractionDigits: 1 })
}

export function buildQuoteSummary(estimateData = {}) {
  const {
    clientName = 'Client',
    companyName = 'CoatCraft Painting',
    totalSqFt = 0,
    gallonsNeeded = 0,
    paintNeeded,
    finalPrice = 0,
    depositRequired = 0,
    depositPercent = 20,
    coats = 2,
    paintFinish = 'Satin',
    paintTierName,
    roomCount,
    rooms,
    addonsList = [],
    country = 'US',
    areaUnit,
    liquid,
  } = estimateData

  const region = getRegion(country)
  const volume = paintNeeded ?? gallonsNeeded
  const displayAreaUnit = areaUnit || region.areaUnit
  const displayLiquid = liquid || region.liquid
  const roomsLabel = roomCount || rooms?.length || 1
  const roomNames = Array.isArray(rooms)
    ? rooms
        .map((r) => r.name)
        .filter(Boolean)
        .join(', ')
    : ''
  const addons =
    Array.isArray(addonsList) && addonsList.length
      ? `\n✨ *Add-ons:* ${addonsList.map((a) => a.name).join(', ')}`
      : ''

  return `🎨 *${companyName} — Official Estimate*

Hi ${clientName},

Here is the quick quote summary for your painting project:

🏠 *Rooms:* ${roomsLabel}${roomNames ? ` (${roomNames})` : ''}
📐 *Total Area:* ${formatAreaValue(totalSqFt, region.locale)} ${displayAreaUnit}
🖌️ *Paint:* ${paintTierName || `${coats} coat(s) · ${paintFinish}`}
🎨 *Material:* ~${formatPaintVolume(volume)} ${displayLiquid}${addons}
💰 *Project Total:* ${formatCurrency(finalPrice, country)}
🔒 *Deposit (${depositPercent}%):* ${formatCurrency(depositRequired, country)}
${estimateData.signatureDataUrl || estimateData.status === 'accepted' ? '✅ *Status:* Digitally signed & accepted\n' : '⏳ *Status:* Awaiting client signature\n'}
I have attached the complete breakdown PDF. Please let me know if you would like to proceed!`
}

export function openWhatsAppText(textSummary, clientPhone = '') {
  const encodedText = encodeURIComponent(textSummary)
  const cleanPhone = clientPhone ? String(clientPhone).replace(/[^0-9]/g, '') : ''
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`

  window.open(whatsappUrl, '_blank', 'noopener,noreferrer')
}

async function loadHtml2Pdf() {
  const mod = await import('html2pdf.js')
  return mod.default || mod
}

export async function generatePdfBlob(pdfElement, fileName) {
  const html2pdf = await loadHtml2Pdf()
  const opt = { ...PDF_OPTIONS, filename: fileName }
  return html2pdf().set(opt).from(pdfElement).output('blob')
}

export async function shareToWhatsApp(pdfElement, estimateData = {}) {
  const { clientName = 'Client', clientPhone = '' } = estimateData
  const textSummary = buildQuoteSummary(estimateData)
  const fileName = `Estimate_${safeFileName(clientName)}.pdf`

  try {
    if (!pdfElement) throw new Error('Missing PDF element')

    const pdfBlob = await generatePdfBlob(pdfElement, fileName)
    const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' })

    if (navigator.canShare?.({ files: [pdfFile] })) {
      await navigator.share({
        title: `Painting Estimate for ${clientName}`,
        text: textSummary,
        files: [pdfFile],
      })
      return 'shared'
    }
  } catch (error) {
    if (error?.name === 'AbortError') return 'cancelled'
    console.warn(
      'Native file share failed, falling back to WhatsApp text link:',
      error,
    )
  }

  openWhatsAppText(textSummary, clientPhone)
  return 'whatsapp-link'
}
