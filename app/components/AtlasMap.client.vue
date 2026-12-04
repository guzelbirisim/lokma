<script setup lang="ts">
import maplibregl, { type GeoJSONSource, type MapLayerMouseEvent, type StyleSpecification } from 'maplibre-gl'
import type * as GeoJSON from 'geojson'
import type { Basemap, Restaurant } from '~/composables/useAtlas'
import { photoUrl, rankOf } from '~/composables/useAtlas'
import { pinImages, placePinImages, type PinImage } from '~/utils/markerImages'
import { PLACE_CATEGORIES, PLACE_COLOR, type MyPlace } from '~/composables/usePlaces'

const props = defineProps<{ padding: { left: number, right: number, bottom: number, top: number } }>()
const emit = defineEmits<{ ready: [] }>()

const atlas = useAtlas()
const loc = useLocale()
const pl = usePlaces()
const nav = useNav()
const el = ref<HTMLDivElement>()
let map: maplibregl.Map | null = null
let hoverPopup: maplibregl.Popup | null = null
let userMarker: maplibregl.Marker | null = null
let haloFrame = 0
let pins: PinImage[] = []
let draftMarker: maplibregl.Marker | null = null

// While a list is open, the map shows only its places: the guide's restaurants step aside.
const GUIDE_LAYERS = ['cluster-glow', 'clusters', 'cluster-count', 'new-halo', 'points', 'pins', 'hovered', 'selected', 'labels']
const listFocus = computed(() => pl.listOpen.value && !!pl.activeList.value)
// An open list shows only the places that pass its filters.
const mapPlaces = computed(() => (listFocus.value ? pl.shownPlaces.value : pl.places.value))
function applyListFocus() {
  if (!map) return
  for (const id of GUIDE_LAYERS) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', listFocus.value ? 'none' : 'visible')
  }
  if (listFocus.value) hoverPopup?.remove()
}

const placeCollection = (list: MyPlace[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: list.map(p => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    properties: { id: p.id, name: p.name, cat: p.cat },
  })),
})
const TURKIYE = { center: [34.6, 39.1] as [number, number], get zoom() { return innerWidth < 760 ? 4.1 : 5.1 } }

const STYLES: Record<Basemap, string | StyleSpecification> = {
  night: 'https://tiles.openfreemap.org/styles/dark',
  day: 'https://tiles.openfreemap.org/styles/positron',
  satellite: {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      sat: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
      },
    },
    layers: [{ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.15, 'raster-brightness-max': 0.85 } }],
  },
}

// A stored value from an older version (or edited by hand) must not leave the map without a style.
const styleOf = (b: string) => STYLES[b as Basemap] ?? STYLES.day
const themeOf = (b: string) => THEME[b as Basemap] ?? THEME.day

// Colours that change with the basemap.
const THEME = {
  night: { cluster: '#1f1112', text: '#f3eadb', halo: '#1f1112', stroke: '#1f1112', sky: '#1f1112', horizon: '#4a1f17' },
  day: { cluster: '#fffdf4', text: '#2a1712', halo: '#fffdf4', stroke: '#fffdf4', sky: '#fffdf4', horizon: '#f7d58e' },
  satellite: { cluster: '#15110e', text: '#ffffff', halo: '#000000', stroke: '#120f0d', sky: '#05070a', horizon: '#3a4a60' },
}

const colorBy = (prop: string): maplibregl.ExpressionSpecification => ['match', ['get', prop],
  4, '#d9a21b', 3, '#e2702a', 2, '#b3262e', 1, '#c14f7e', '#8e7f73']
// Slightly deeper fills for clusters, so white numbers read on them.
const clusterFill: maplibregl.ExpressionSpecification = ['match', ['get', 'best'],
  4, '#d9a21b', 3, '#e2702a', 2, '#b3262e', 1, '#c14f7e', '#8e7f73']

// One feature object per restaurant, made once and reused for every filter change.
const featureCache = new Map<string, GeoJSON.Feature<GeoJSON.Point>>()
function feature(r: Restaurant) {
  let f = featureCache.get(r.id)
  if (!f) {
    f = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lo, r.la] },
      properties: { id: r.id, name: r.n, rank: rankOf(r.d), nw: r.nw ? 1 : 0 },
    }
    featureCache.set(r.id, f)
  }
  return f
}
const collection = (list: Restaurant[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: list.map(feature) })

function tintNight(m: maplibregl.Map) {
  // Warm the stock dark style so it sits under the ember palette.
  const set = (id: string, prop: string, value: unknown) => { if (m.getLayer(id)) m.setPaintProperty(id, prop, value) }
  set('background', 'background-color', '#2a1715')
  set('water', 'fill-color', '#16191f')
  set('landuse_residential', 'fill-color', '#331d1a')
  set('landcover_wood', 'fill-color', '#2b211a')
  set('landuse_park', 'fill-color', '#2b211a')
  set('building', 'fill-color', '#3d2521')
  for (const layer of m.getStyle().layers) {
    if (layer.type === 'symbol' && layer.id.startsWith('place_')) {
      m.setPaintProperty(layer.id, 'text-color', '#c4b19c')
      m.setPaintProperty(layer.id, 'text-halo-color', '#1f1112')
    }
    if (layer.id.startsWith('boundary_country')) m.setPaintProperty(layer.id, 'line-color', '#64564a')
  }
}

function tintDay(m: maplibregl.Map) {
  // Warm paper land and soft blue water instead of the stock greys.
  const set = (id: string, prop: string, value: unknown) => { if (m.getLayer(id)) m.setPaintProperty(id, prop, value) }
  set('background', 'background-color', '#f7f1e3')
  set('water', 'fill-color', '#c3d9dc')
  set('waterway', 'line-color', '#c3d9dc')
  set('park', 'fill-color', '#e4e8cf')
  set('landcover_wood', 'fill-color', '#dfe5cb')
  set('landuse_residential', 'fill-color', '#f1e9d8')
  set('building', 'fill-color', '#ece2cf')
}

function addLayers(m: maplibregl.Map) {
  if (m.getSource('r')) return
  const t = themeOf(atlas.basemap.value)
  for (const p of pins) if (!m.hasImage(p.id)) m.addImage(p.id, p.image, { pixelRatio: p.pixelRatio })

  m.addSource('r', {
    type: 'geojson',
    data: collection(atlas.filtered.value),
    cluster: true,
    clusterRadius: 44,
    clusterMaxZoom: 12,
    clusterProperties: { best: ['max', ['get', 'rank']] },
  })

  const isCluster: maplibregl.FilterSpecification = ['has', 'point_count']
  const single: maplibregl.FilterSpecification = ['!', ['has', 'point_count']]

  const clusterRadius: maplibregl.ExpressionSpecification = ['interpolate', ['linear'], ['get', 'point_count'], 2, 14, 50, 18, 500, 24, 3000, 30]
  m.addLayer({
    id: 'cluster-glow', type: 'circle', source: 'r', filter: isCluster,
    paint: {
      'circle-color': clusterFill,
      'circle-radius': ['+', clusterRadius, 7],
      'circle-opacity': 0.22,
    },
  })
  m.addLayer({
    id: 'clusters', type: 'circle', source: 'r', filter: isCluster,
    paint: {
      'circle-color': clusterFill,
      'circle-radius': clusterRadius,
      'circle-stroke-width': 2,
      'circle-stroke-color': atlas.basemap.value === 'day' ? '#ffffff' : 'rgba(255,255,255,0.85)',
    },
  })
  m.addLayer({
    id: 'cluster-count', type: 'symbol', source: 'r', filter: isCluster,
    layout: {
      'text-field': ['get', 'point_count_abbreviated'],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['get', 'point_count'], 2, 12, 1000, 14],
      'text-allow-overlap': true,
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,0.25)', 'text-halo-width': 0.6 },
  })

  m.addLayer({
    id: 'new-halo', type: 'circle', source: 'r', filter: ['all', single, ['==', ['get', 'nw'], 1]],
    paint: { 'circle-color': 'transparent', 'circle-radius': 12, 'circle-stroke-width': 1.5, 'circle-stroke-color': '#4e7d4a', 'circle-stroke-opacity': 0.8 },
  })
  // Selected restaurants are plain dots; starred and Bib Gourmand ones get icon pins.
  m.addLayer({
    id: 'points', type: 'circle', source: 'r', filter: ['all', single, ['==', ['get', 'rank'], 0]],
    paint: {
      'circle-color': atlas.basemap.value === 'day' ? '#8e7f73' : '#a6978a',
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3.5, 14, 7],
      'circle-stroke-width': 2,
      'circle-stroke-color': t.stroke,
    },
  })
  m.addLayer({
    id: 'pins', type: 'symbol', source: 'r', filter: ['all', single, ['>', ['get', 'rank'], 0]],
    layout: {
      'icon-image': ['concat', 'pin-', ['to-string', ['get', 'rank']]],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 3, ['+', 0.5, ['*', ['get', 'rank'], 0.06]], 14, ['+', 0.85, ['*', ['get', 'rank'], 0.1]]],
      'icon-allow-overlap': true,
      'symbol-sort-key': ['get', 'rank'],
    },
  })
  m.addLayer({
    id: 'hovered', type: 'circle', source: 'r', filter: ['==', ['get', 'id'], atlas.hoverId.value ?? ''],
    paint: {
      'circle-color': atlas.basemap.value === 'day' ? 'rgba(33,23,15,0.12)' : 'rgba(255,247,234,0.18)',
      'circle-radius': 22,
      'circle-stroke-width': 2,
      'circle-stroke-color': atlas.basemap.value === 'day' ? '#4a1f17' : '#f6ead3',
      'circle-stroke-opacity': 0.6,
    },
  })
  m.addLayer({
    id: 'selected', type: 'circle', source: 'r', filter: ['==', ['get', 'id'], atlas.selectedId.value ?? ''],
    paint: { 'circle-color': 'transparent', 'circle-radius': 19, 'circle-stroke-width': 2.5, 'circle-stroke-color': atlas.basemap.value === 'day' ? '#4a1f17' : '#f6ead3' },
  })
  // The visitor's own places sit above the guide's restaurants and are never clustered.
  m.addSource('mine', { type: 'geojson', data: placeCollection(mapPlaces.value) })
  m.addLayer({
    id: 'mine-selected', type: 'circle', source: 'mine', filter: ['==', ['get', 'id'], pl.placeId.value ?? ''],
    paint: { 'circle-color': 'transparent', 'circle-radius': 21, 'circle-stroke-width': 2.5, 'circle-stroke-color': PLACE_COLOR },
  })
  m.addLayer({
    id: 'mine-pins', type: 'symbol', source: 'mine',
    layout: {
      'icon-image': ['concat', 'place-', ['get', 'cat']],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 12, 0.95],
      'icon-allow-overlap': true,
      'text-field': ['step', ['zoom'], '', 9, ['get', 'name']],
      'text-font': ['Noto Sans Bold'],
      'text-size': 12,
      'text-offset': [0, 1.5],
      'text-anchor': 'top',
      'text-max-width': 9,
      'text-optional': true,
    },
    paint: { 'text-color': PLACE_COLOR, 'text-halo-color': t.halo, 'text-halo-width': 1.6 },
  })

  m.addLayer({
    id: 'labels', type: 'symbol', source: 'r', filter: single, minzoom: 12.5,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-offset': [0, 1.4],
      'text-anchor': 'top',
      'text-max-width': 9,
      'symbol-sort-key': ['-', 0, ['get', 'rank']],
    },
    paint: { 'text-color': t.text, 'text-halo-color': t.halo, 'text-halo-width': 1.4 },
  })
}

function styleLoaded() {
  if (!map) return
  const t = themeOf(atlas.basemap.value)
  map.setProjection({ type: 'globe' })
  map.setSky({ 'sky-color': t.sky, 'horizon-color': t.horizon, 'fog-color': t.sky, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 6, 0] })
  if (atlas.basemap.value === 'night') tintNight(map)
  if (atlas.basemap.value === 'day') tintDay(map)
  // After a basemap switch the restaurant layers have to be added again.
  if (atlas.data.value && pins.length) {
    addLayers(map)
    applyListFocus()
  }
}

function pulseNewHalo() {
  // The ring around newly added restaurants breathes, so they stand out without a filter.
  const t = (performance.now() % 2200) / 2200
  if (map?.getLayer('new-halo')) {
    map.setPaintProperty('new-halo', 'circle-radius', 11 + t * 10)
    map.setPaintProperty('new-halo', 'circle-stroke-opacity', 0.9 * (1 - t))
  }
  haloFrame = requestAnimationFrame(pulseNewHalo)
}

function previewElement(r: Restaurant) {
  const root = document.createElement('div')
  root.className = 'tip'
  if (r.im) {
    const img = document.createElement('img')
    img.src = photoUrl(r, 160, 160)
    img.alt = ''
    root.append(img)
  }
  const text = document.createElement('div')
  const name = document.createElement('strong')
  name.textContent = r.n
  const meta = document.createElement('span')
  meta.textContent = `${loc.distinction(r.d)} · ${r.c}`
  meta.className = `d${r.d}`
  text.append(name, meta)
  root.append(text)
  return root
}

function syncBounds() {
  if (!map) return
  // On the zoomed-out globe the view covers most of the world; treat that as "everything".
  if (map.getZoom() < 2.2) { atlas.viewBounds.value = null; return }
  // Only the part of the map not hidden behind the panel or the card counts as "in view".
  const { width, height } = map.getContainer().getBoundingClientRect()
  const p = props.padding
  const midX = (p.left + width - p.right) / 2
  const corners = [
    [p.left, p.top], [width - p.right, p.top], [p.left, height - p.bottom], [width - p.right, height - p.bottom],
    [midX, p.top], [midX, height - p.bottom],
  ].map(([x, y]) => map!.unproject([x!, y!]))
  const lats = corners.map(c => c.lat)
  const center = map.unproject([midX, (p.top + height - p.bottom) / 2])
  const wrap = (x: number) => ((x + 540) % 360) - 180
  // Longitudes measured from the centre, so a view across the date line still has west < east.
  const rel = corners.map(c => ((c.lng - center.lng + 540) % 360) - 180)
  atlas.viewBounds.value = [wrap(center.lng + Math.min(...rel)), Math.min(...lats), wrap(center.lng + Math.max(...rel)), Math.max(...lats)]
}

/**
 * Frames a set of points. The map's own padding (the pane, the sheet) is already applied, so only a margin is
 * added here; passing the pane's width again counted it twice and, on narrower screens, left no room at all.
 * If the fit still cannot be computed, the map centres on the points instead of throwing.
 */
function safeFit(bounds: maplibregl.LngLatBounds, margin: number, maxZoom: number) {
  if (!map) return
  try {
    const cam = map.cameraForBounds(bounds, { padding: margin, maxZoom })
    const c = cam?.center ? maplibregl.LngLat.convert(cam.center) : null
    if (!cam || !c || !Number.isFinite(c.lng) || !Number.isFinite(c.lat) || !Number.isFinite(cam.zoom ?? Number.NaN)) throw new Error('no fit')
    map.flyTo({ center: c, zoom: cam.zoom, duration: 1600, essential: true })
  }
  catch {
    map.flyTo({ center: bounds.getCenter(), zoom: Math.min(map.getZoom(), 6), duration: 1600, essential: true })
  }
}

function flyToRestaurant(r: Restaurant) {
  map?.flyTo({ center: [r.lo, r.la], zoom: Math.max(map.getZoom(), 14), speed: 1.4, curve: 1.5, padding: props.padding, essential: true })
}

function flyToIds(ids: string[]) {
  if (!map) return
  const list = ids.map(id => atlas.byId.value.get(id)).filter(Boolean) as Restaurant[]
  if (list.length === 1) return flyToRestaurant(list[0]!)
  const bounds = new maplibregl.LngLatBounds()
  for (const r of list) bounds.extend([r.lo, r.la])
  safeFit(bounds, 60, 13)
}

onMounted(async () => {
  await nextTick()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  map = new maplibregl.Map({
    container: el.value!,
    style: styleOf(atlas.basemap.value),
    center: [28, 30],
    zoom: 1.4,
    attributionControl: { compact: true },
    maxPitch: 0,
    dragRotate: false,
  })
  map.touchZoomRotate.disableRotation()
  // Development only: lets tests ask the map what it is drawing.
  if (import.meta.dev) (window as unknown as { __lokmaMap: maplibregl.Map }).__lokmaMap = map
  map.setPadding(props.padding)
  map.on('style.load', styleLoaded)

  map.once('load', async () => {
    const [guidePins, placePins] = await Promise.all([pinImages(), placePinImages(PLACE_CATEGORIES, PLACE_COLOR), atlas.load()])
    pins = [...guidePins, ...placePins]
    addLayers(map!)
    applyListFocus()
    if (!reduced) pulseNewHalo()
    emit('ready')

    const fromUrl = new URL(location.href).searchParams.get('r')
    const linked = fromUrl ? atlas.byId.value.get(fromUrl) : null
    if (linked) {
      atlas.select(linked.id, false)
      map!.flyTo({ center: [linked.lo, linked.la], zoom: 15, duration: reduced ? 0 : 4500, padding: props.padding, essential: true })
    } else {
      map!.flyTo({ center: TURKIYE.center, zoom: TURKIYE.zoom, duration: reduced ? 0 : 4200, curve: 1.6, padding: props.padding, essential: true })
    }
  })

  map.on('moveend', syncBounds)
  // On phones, moving the map yourself lowers the sheet out of the way.
  map.on('dragstart', () => {
    if (innerWidth <= 760 && nav.snap.value !== 'peek') nav.snap.value = 'peek'
  })

  map.on('click', 'clusters', async (e: MapLayerMouseEvent) => {
    const f = e.features?.[0]
    if (!f) return
    const zoom = await (map!.getSource('r') as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id)
    map!.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: zoom + 0.3, duration: 700, padding: props.padding })
  })
  for (const layer of ['points', 'pins']) {
    map.on('click', layer, (e: MapLayerMouseEvent) => {
      const f = e.features?.[0]
      if (!f) return
      atlas.select(String(f.properties.id), false)
      map!.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], duration: 600, padding: props.padding })
    })
  }
  map.on('click', 'mine-pins', (e: MapLayerMouseEvent) => {
    const f = e.features?.[0]
    if (!f || pl.draft.value) return
    pl.selectPlace(String(f.properties.id), false)
    map!.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], duration: 600, padding: props.padding })
  })
  map.on('click', (e) => {
    // While adding or editing a place, a click on the map sets its location.
    if (pl.draft.value) {
      pl.draft.value.lat = e.lngLat.lat
      pl.draft.value.lng = e.lngLat.lng
      return
    }
    const hit = map!.queryRenderedFeatures(e.point, { layers: ['points', 'pins', 'clusters', 'mine-pins'].filter(l => map!.getLayer(l)) })
    if (!hit.length) {
      atlas.select(null, false)
      pl.selectPlace(null)
    }
  })
  // Right-click (or long-press) anywhere starts a new place there.
  map.on('contextmenu', (e) => {
    if (pl.draft.value) {
      pl.draft.value.lat = e.lngLat.lat
      pl.draft.value.lng = e.lngLat.lng
    } else {
      pl.startNew([e.lngLat.lng, e.lngLat.lat])
    }
  })

  hoverPopup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 16, className: 'atlas-tip', maxWidth: '280px' })
  for (const layer of ['points', 'pins', 'clusters', 'mine-pins']) {
    map.on('mouseenter', layer, () => { map!.getCanvas().style.cursor = 'pointer' })
    map.on('mouseleave', layer, () => { map!.getCanvas().style.cursor = ''; hoverPopup?.remove() })
  }
  // Hovering a restaurant shows a small preview: photo, name, distinction and city.
  let shownId = ''
  for (const layer of ['points', 'pins']) {
    map.on('mousemove', layer, (e: MapLayerMouseEvent) => {
      const f = e.features?.[0]
      if (!f || matchMedia('(hover: none)').matches) return
      const r = atlas.byId.value.get(String(f.properties.id))
      if (!r) return
      hoverPopup!.setLngLat([r.lo, r.la])
      if (shownId !== r.id || !hoverPopup!.isOpen()) {
        shownId = r.id
        hoverPopup!.setDOMContent(previewElement(r)).addTo(map!)
      }
    })
  }
})

watch(atlas.filtered, (list) => {
  (map?.getSource('r') as GeoJSONSource | undefined)?.setData(collection(list))
})

watch(atlas.hoverId, (id) => {
  if (map?.getLayer('hovered')) map.setFilter('hovered', ['==', ['get', 'id'], id ?? ''])
})

watch(atlas.selectedId, (id) => {
  if (map?.getLayer('selected')) map.setFilter('selected', ['==', ['get', 'id'], id ?? ''])
})

watch(atlas.flyRequest, (req) => {
  if (!req) return
  if (req.id) {
    const r = atlas.byId.value.get(req.id)
    if (r) flyToRestaurant(r)
  } else if (req.ids) {
    flyToIds(req.ids)
  } else if (req.points) {
    const bounds = new maplibregl.LngLatBounds()
    for (const pt of req.points) bounds.extend(pt)
    safeFit(bounds, 70, 14)
  } else if (req.point) {
    map?.flyTo({ center: req.point, zoom: Math.max(map.getZoom(), 15), speed: 1.4, padding: props.padding, essential: true })
  }
})

watch(listFocus, applyListFocus)

watch(mapPlaces, (list) => {
  (map?.getSource('mine') as GeoJSONSource | undefined)?.setData(placeCollection(list))
}, { deep: true })

watch(pl.placeId, (id) => {
  if (map?.getLayer('mine-selected')) map.setFilter('mine-selected', ['==', ['get', 'id'], id ?? ''])
})

// The pin of the place being added or edited: draggable, and follows the form.
watch(() => [pl.draft.value?.lat, pl.draft.value?.lng] as const, ([lat, lng]) => {
  if (!map) return
  if (lat == null || lng == null) {
    draftMarker?.remove()
    draftMarker = null
    map.getCanvas().style.cursor = pl.draft.value ? 'crosshair' : ''
    return
  }
  map.getCanvas().style.cursor = ''
  if (!draftMarker) {
    const el = document.createElement('div')
    el.className = 'draft-pin'
    draftMarker = new maplibregl.Marker({ element: el, draggable: true, anchor: 'bottom' })
    draftMarker.on('dragend', () => {
      const at = draftMarker!.getLngLat()
      if (pl.draft.value) {
        pl.draft.value.lat = at.lat
        pl.draft.value.lng = at.lng
      }
    })
  }
  draftMarker.setLngLat([lng, lat]).addTo(map)
})

watch(atlas.basemap, (b) => {
  map?.setStyle(styleOf(b), { diff: false })
})

// A flight already carries the new padding; animating it separately would cancel the flight.
watch(() => props.padding, (p) => {
  if (!map) return
  if (map.isMoving()) map.once('moveend', () => { if (!map!.isMoving()) map!.easeTo({ padding: props.padding, duration: 300 }) })
  else map.easeTo({ padding: p, duration: 400 })
  syncBounds()
}, { deep: true })

function zoomBy(delta: number) {
  map?.easeTo({ zoom: map.getZoom() + delta, duration: 300, padding: props.padding })
}

/** Finds the visitor, shows a dot there, and flies to it. Resolves to false when location is unavailable. */
function locate(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(false)
    navigator.geolocation.getCurrentPosition((pos) => {
      const at: [number, number] = [pos.coords.longitude, pos.coords.latitude]
      atlas.userPos.value = at
      if (!userMarker) {
        const dot = document.createElement('div')
        dot.className = 'you-are-here'
        userMarker = new maplibregl.Marker({ element: dot })
      }
      userMarker.setLngLat(at).addTo(map!)
      map?.flyTo({ center: at, zoom: 12.5, padding: props.padding, essential: true })
      resolve(true)
    }, () => resolve(false), { enableHighAccuracy: false, timeout: 10000 })
  })
}
function showTurkiye() {
  map?.flyTo({ center: TURKIYE.center, zoom: TURKIYE.zoom, padding: props.padding, essential: true })
}
function showWorld() {
  map?.flyTo({ center: [20, 25], zoom: 1.4, padding: props.padding, essential: true })
}
defineExpose({ zoomBy, locate, showTurkiye, showWorld })

onBeforeUnmount(() => {
  cancelAnimationFrame(haloFrame)
  map?.remove()
})
</script>

<template>
  <div ref="el" class="atlas-map" />
</template>

<style scoped>
.atlas-map {
  position: absolute;
  inset: 0;
}
</style>
