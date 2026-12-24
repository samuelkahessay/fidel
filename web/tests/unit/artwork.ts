// The app inlines scene artwork, so anything beyond drawing in it would run as part of the page.
const elements = new Set(`svg defs g path rect ellipse circle line use text linearGradient radialGradient stop
  clipPath filter feGaussianBlur animate animateTransform set`.split(/\s+/))
const attributes = new Set(`id viewBox preserveAspectRatio x y width height x1 y1 x2 y2 cx cy r rx ry d transform
  fill opacity stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset
  offset stop-color stop-opacity filter stdDeviation clip-path href text-anchor font-family font-size font-weight
  attributeName type begin dur values to keyTimes keySplines calcMode repeatCount`.split(/\s+/))
const animated = new Set([...attributes].filter((a) => a !== 'href' && a !== 'id'))

const tag = /<(\/?)([\w:-]+)((?:\s+[\w:-]+="[^"<&]*")*)\s*\/?>/g

/** Everything in the markup that isn't on the lists above. Add to the lists when new artwork needs more to draw with. */
export function artworkFaults(svg: string): string[] {
  const faults = new Set<string>()
  const rest = svg.replace(tag, (_, close: string, name: string, attrs: string) => {
    if (!elements.has(name)) faults.add(`<${name}>`)
    if (close && attrs) faults.add(`</${name}${attrs}>`)
    for (const [, key, value] of attrs.matchAll(/([\w:-]+)="([^"]*)"/g) as Iterable<[string, string, string]>) {
      if (key === 'xmlns' && value === 'http://www.w3.org/2000/svg') continue
      const local = key === 'href' ? /^#[\w-]+$/.test(value) : !/url\(/i.test(value.replace(/url\(#[\w-]+\)/g, ''))
      // A backslash can spell url() in a way this doesn't recognize.
      if (!attributes.has(key) || !local || value.includes('\\') || (key === 'attributeName' && !animated.has(value))) faults.add(`${key}="${value}"`)
    }
    return ''
  })
  if (/[<>&]/.test(rest)) faults.add(`unreadable markup: ${rest.match(/[<>&].{0,40}/s)![0]}`)
  return [...faults]
}
