import { createSharedComposable } from '@vueuse/core'
// What the pane shows. Three sections (the guide, lists, and the visitor's own things); on top of a section,
// whatever is open: a restaurant, a place, a list, or the place form. Closing the top one goes back.

export type Section = 'explore' | 'lists' | 'me'
export type MeTab = 'saved' | 'visited' | 'lists'
export type View = 'explore' | 'lists' | 'me' | 'restaurant' | 'place' | 'editor' | 'list'
export type Snap = 'peek' | 'half' | 'full'

function useNavState() {
  const section = useState<Section>('navSection', () => 'explore')
  const meTab = useState<MeTab>('navMeTab', () => 'saved')
  const snap = useState<Snap>('navSnap', () => 'peek')
  const kismetOpen = useState('kismetOpen', () => false)
  const atlas = useAtlas()
  const pl = usePlaces()

  const view = computed<View>(() => {
    if (pl.draft.value) return 'editor'
    if (pl.placeId.value && pl.selectedPlace.value) return 'place'
    if (atlas.selectedId.value && atlas.selected.value) return 'restaurant'
    if (section.value === 'lists' && pl.listOpen.value && pl.activeList.value) return 'list'
    return section.value
  })

  /** The guide's map follows the section: Saved and Visited show only those restaurants. */
  watchEffect(() => {
    const mode = section.value === 'me' && (meTab.value === 'saved' || meTab.value === 'visited') ? meTab.value : 'all'
    if (atlas.listMode.value !== mode) atlas.listMode.value = mode
  })

  function go(to: Section) {
    atlas.select(null, false)
    pl.selectPlace(null, false)
    section.value = to
    if (to !== 'lists' && pl.listOpen.value) pl.listOpen.value = false
    if (snap.value === 'peek') snap.value = 'half'
  }

  /** Closes whatever is on top of the section. */
  function back() {
    if (pl.draft.value) return pl.cancel()
    if (pl.placeId.value) return pl.selectPlace(null, false)
    if (atlas.selectedId.value) return atlas.select(null, false)
    if (view.value === 'list') return pl.closeList()
  }

  return { section, meTab, snap, kismetOpen, view, go, back }
}

// One shared instance for the whole app: the heavy computed values (filtering 20,000 restaurants, list
// filters, guide matching) run once, not once per component that uses them.
export const useNav = createSharedComposable(useNavState)
