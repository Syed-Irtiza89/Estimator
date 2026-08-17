/** Default CoatCraft trade palette */
export const DEFAULT_BRAND = {
  primaryColor: '#F59E0B',
  accentColor: '#3B82F6',
  licenseNumber: '',
  companyLogo: null,
}

const MAX_LOGO_EDGE = 360
const MAX_DATA_URL_CHARS = 240_000

/**
 * Read an image file, downscale, and return a compressed data URL for localStorage/PDF.
 */
export function fileToLogoDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Please choose an image file (PNG, JPG, or WebP).'))
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Logo must be under 8 MB.'))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read that image.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file.'))
      img.onload = () => {
        const scale = Math.min(1, MAX_LOGO_EDGE / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)

        let quality = 0.88
        let dataUrl = canvas.toDataURL('image/jpeg', quality)
        while (dataUrl.length > MAX_DATA_URL_CHARS && quality > 0.5) {
          quality -= 0.08
          dataUrl = canvas.toDataURL('image/jpeg', quality)
        }
        resolve(dataUrl)
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export function isValidHexColor(value) {
  return /^#([0-9A-Fa-f]{6})$/.test(String(value || '').trim())
}

export function normalizeHex(value, fallback) {
  const v = String(value || '').trim()
  if (isValidHexColor(v)) return v.toUpperCase()
  if (isValidHexColor(`#${v}`)) return `#${v}`.toUpperCase()
  return fallback
}
