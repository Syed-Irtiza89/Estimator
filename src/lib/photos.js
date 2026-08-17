/** Compress jobsite photos for localStorage + PDF embed. */

const MAX_EDGE = 720
const MAX_DATA_URL_CHARS = 220_000
export const MAX_PHOTOS_PER_ROOM = 3

export function fileToJobsitePhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Please choose a photo (JPG, PNG, or WebP).'))
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Photo must be under 12 MB.'))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read that photo.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid photo file.'))
      img.onload = () => {
        const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#0f172a'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)

        let quality = 0.72
        let dataUrl = canvas.toDataURL('image/jpeg', quality)
        while (dataUrl.length > MAX_DATA_URL_CHARS && quality > 0.42) {
          quality -= 0.08
          dataUrl = canvas.toDataURL('image/jpeg', quality)
        }

        resolve({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          caption: '',
          createdAt: new Date().toISOString(),
          width: w,
          height: h,
        })
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}
