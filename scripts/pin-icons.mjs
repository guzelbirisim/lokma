// Copies only the Phosphor icons the map pins use out of @iconify-json/ph into a small file,
// so the browser does not download the whole icon set (several megabytes) to draw ten pins.
// Runs before every build (see package.json); edit NEEDED when a pin needs another icon.
import { writeFile } from 'node:fs/promises'
import { icons } from '@iconify-json/ph'
import { getIcons } from '@iconify/utils'

const NEEDED = [
  'star-fill', 'fork-knife-fill', // guide pins
  'bowl-food-fill', 'fire-fill', 'hamburger-fill', 'coffee-fill', 'bread-fill', 'ice-cream-fill', 'martini-fill', 'map-pin-fill', // list places
]
const subset = getIcons(icons, NEEDED, true)
if (!subset || Object.keys(subset.icons).length !== NEEDED.length) throw new Error('Some pin icons are missing from @iconify-json/ph')
await writeFile(new URL('../app/utils/pin-icons.json', import.meta.url), `${JSON.stringify(subset)}\n`)
console.log(`pin icons: ${NEEDED.length} written`)
