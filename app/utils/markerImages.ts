// Map pins for starred and Bib Gourmand restaurants: a coloured disc with a Phosphor icon in it.
// MapLibre needs bitmaps, so the icon's SVG from the Iconify set is drawn onto a canvas once.
// Only the icons the pins use (scripts/pin-icons.mjs), not the whole Phosphor set.
import ph from './pin-icons.json'
import { getIconData, iconToHTML, iconToSVG } from '@iconify/utils'

export interface PinImage { id: string, image: ImageData, pixelRatio: number }

const PINS = [
  { id: 'pin-4', color: '#d9a21b', icon: 'star-fill' },
  { id: 'pin-3', color: '#e2702a', icon: 'star-fill' },
  { id: 'pin-2', color: '#b3262e', icon: 'star-fill' },
  { id: 'pin-1', color: '#c14f7e', icon: 'fork-knife-fill' },
]

function iconImage(name: string, color: string): Promise<HTMLImageElement> {
  const data = getIconData(ph as Parameters<typeof getIconData>[0], name)
  if (!data) throw new Error(`Icon ph:${name} is missing`)
  const svg = iconToSVG(data, { height: 64, width: 64 })
  const html = iconToHTML(svg.body.replaceAll('currentColor', color), svg.attributes)
  const img = new Image(64, 64)
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(html)}`
  return img.decode().then(() => img)
}

let cache: Promise<PinImage[]> | null = null

export function pinImages(): Promise<PinImage[]> {
  cache ??= Promise.all(PINS.map(async (pin) => {
    const ratio = 2
    const size = 30 * ratio
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')!
    const c = size / 2
    // Soft shadow, then the disc and a thin light ring, then the icon.
    ctx.shadowColor = 'rgba(0,0,0,0.55)'
    ctx.shadowBlur = 4 * ratio
    ctx.shadowOffsetY = 1 * ratio
    ctx.beginPath()
    ctx.arc(c, c, c - 4 * ratio, 0, Math.PI * 2)
    ctx.fillStyle = pin.color
    ctx.fill()
    ctx.shadowColor = 'transparent'
    // The house style: a heavy brown outline around flat colour.
    ctx.lineWidth = 2.4 * ratio
    ctx.strokeStyle = '#4a1f17'
    ctx.stroke()
    const icon = await iconImage(pin.icon, '#fffdf4')
    const s = size * 0.46
    ctx.drawImage(icon, c - s / 2, c - s / 2, s, s)
    return { id: pin.id, image: ctx.getImageData(0, 0, size, size), pixelRatio: ratio }
  }))
  return cache
}

// Pins for the visitor's own places: a pistachio rounded square with the category's icon.
let placeCache: Promise<PinImage[]> | null = null

export function placePinImages(categories: { key: string, icon: string }[], color: string): Promise<PinImage[]> {
  placeCache ??= Promise.all(categories.map(async (cat) => {
    const ratio = 2
    const size = 34 * ratio
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')!
    const pad = 5 * ratio
    const box = size - pad * 2
    ctx.shadowColor = 'rgba(0,0,0,0.4)'
    ctx.shadowBlur = 5 * ratio
    ctx.shadowOffsetY = 1.5 * ratio
    ctx.beginPath()
    ctx.roundRect(pad, pad, box, box, 8 * ratio)
    ctx.fillStyle = color
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 2.4 * ratio
    ctx.strokeStyle = '#4a1f17'
    ctx.stroke()
    const icon = await iconImage(cat.icon, '#fffdf4')
    const s = box * 0.58
    ctx.drawImage(icon, size / 2 - s / 2, size / 2 - s / 2, s, s)
    return { id: `place-${cat.key}`, image: ctx.getImageData(0, 0, size, size), pixelRatio: ratio }
  }))
  return placeCache
}
