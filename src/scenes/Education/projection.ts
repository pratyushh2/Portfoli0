import { peninsula } from '../../assets/geography/peninsula'
import { education } from '../../data/education'
import type { SceneView } from '../scene'

const longitudes = peninsula.map(([x]) => x)
const latitudes = peninsula.map(([, y]) => y)
const west = Math.min(...longitudes)
const east = Math.max(...longitudes)
const north = Math.max(...latitudes)
const south = Math.min(...latitudes)

// Equirectangular with the standard parallel at the middle of this crop.
// Fractions are measured from the top left of the fitted map, before padding.
const parallel = (north + south) * Math.PI / 360
export const mapAspect = (east - west) * Math.cos(parallel) / (north - south)

export function project(longitude: number, latitude: number) {
  return { x: (longitude - west) / (east - west), y: (north - latitude) / (north - south) }
}

export const coast = peninsula.map(([lon, lat]) => project(lon, lat))
export const cities = education.map(entry => ({ ...entry, ...project(entry.longitude, entry.latitude) }))

export function mapBounds(view: SceneView) {
  const { width, height, mobile, visualTop, visualBottom } = view
  const top = mobile ? visualTop : 0.08
  const bottom = mobile ? visualBottom : 0.94
  const h = Math.min((bottom - top) * height, (mobile ? 0.91 : 0.49) * width / mapAspect)
  const w = h * mapAspect
  return { x: (mobile ? 0.5 : 0.71) * width - w / 2, y: (top + bottom) * height / 2 - h / 2, w, h }
}

// Even/odd intersections preserve bays and thin coastal features. Work once
// per latitude at layout time instead of testing every point against every edge.
export function landIntervals(y: number) {
  const cuts: number[] = []
  let previous = coast[coast.length - 1]!
  for (const point of coast) {
    if ((point.y > y) !== (previous.y > y)) {
      const t = (y - previous.y) / (point.y - previous.y)
      cuts.push(previous.x + t * (point.x - previous.x))
    }
    previous = point
  }
  return cuts.sort((a, b) => a - b)
}
