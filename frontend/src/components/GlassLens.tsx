import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'

const staticGlass =
  '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'

type LensVariant = 'pill' | 'preview' | 'square'
interface LensTexture {
  width: number
  height: number
  map: string
}

const recentTexture: Partial<Record<LensVariant, LensTexture>> = {}

function makeDisplacementMap(width: number, height: number, radius: number, rim: number) {
  const canvas = document.createElement('canvas')
  // SVG interpolates the soft displacement field to the full lens dimensions.
  const mapWidth = Math.ceil(width / 2)
  const mapHeight = Math.ceil(height / 2)
  canvas.width = mapWidth
  canvas.height = mapHeight
  const context = canvas.getContext('2d')
  if (!context) return

  const map = context.createImageData(mapWidth, mapHeight)
  const middleX = width / 2
  const middleY = height / 2
  const stepX = width / mapWidth
  const stepY = height / mapHeight

  // Encode the inward pull at the rounded outline in the red and green channels.
  // The flat center samples the backdrop in place so it stays undistorted.
  for (let row = 0; row < mapHeight; row++) {
    for (let column = 0; column < mapWidth; column++) {
      const x = (column + 0.5) * stepX - middleX
      const y = (row + 0.5) * stepY - middleY
      const edgeX = Math.abs(x) - (middleX - radius)
      const edgeY = Math.abs(y) - (middleY - radius)
      const cornerX = Math.max(0, edgeX)
      const cornerY = Math.max(0, edgeY)
      const cornerDistance = Math.hypot(cornerX, cornerY)
      const inset = radius - cornerDistance - Math.min(0, Math.max(edgeX, edgeY))
      const weight = Math.max(0, 1 - Math.max(0, inset) / rim)
      const pull = 127 * weight * weight
      const normalX = cornerDistance ? cornerX / cornerDistance : Number(edgeX > edgeY)
      const normalY = cornerDistance ? cornerY / cornerDistance : Number(edgeY >= edgeX)
      const pixel = (row * mapWidth + column) * 4
      map.data[pixel] = 128 - Math.sign(x) * normalX * pull
      map.data[pixel + 1] = 128 - Math.sign(y) * normalY * pull
      map.data[pixel + 2] = 128
      map.data[pixel + 3] = 255
    }
  }

  context.putImageData(map, 0, 0)
  return canvas.toDataURL()
}

export function GlassLens({ variant }: { variant: LensVariant }) {
  const id = useId()
  const ref = useRef<HTMLSpanElement>(null)
  const [optics, setOptics] = useState<LensTexture>()

  useEffect(() => {
    const lens = ref.current
    if (!lens) return

    const solid = matchMedia(staticGlass)
    let previousSize = ''
    const measure = () => {
      if (solid.matches) {
        previousSize = ''
        setOptics(undefined)
        return
      }

      // Layout dimensions stay stable during tilt and selection travel.
      const width = lens.offsetWidth
      const height = lens.offsetHeight
      const size = `${width}x${height}`
      if (width < 8 || height < 8 || size === previousSize) return
      previousSize = size
      const cached = recentTexture[variant]
      if (cached?.width === width && cached.height === height) {
        setOptics(cached)
        return
      }
      const halfSide = Math.min(width, height) / 2
      const corner = variant === 'square' ? 5 : 24
      const radius = variant === 'pill' ? halfSide : Math.min(corner, halfSide)
      const map = makeDisplacementMap(width, height, radius, variant === 'preview' ? 14 : 7)
      if (map) {
        const texture = { width, height, map }
        recentTexture[variant] = texture
        setOptics(texture)
      }
    }

    const observer = new ResizeObserver(measure)
    observer.observe(lens)
    solid.addEventListener('change', measure)
    return () => {
      observer.disconnect()
      solid.removeEventListener('change', measure)
    }
  }, [variant])

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="glass-lens"
      style={optics ? { '--glass-refraction': `url("#${id}")` } as CSSProperties : undefined}
    >
      {optics && (
        <svg className="glass-lens-defs" width="0" height="0">
          <filter id={id} x="0" y="0" width={optics.width} height={optics.height}
            filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={optics.map} width={optics.width} height={optics.height}
              preserveAspectRatio="none" result="rim" />
            <feDisplacementMap in="SourceGraphic" in2="rim" scale={variant === 'preview' ? 23 : 11}
              xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
    </span>
  )
}
