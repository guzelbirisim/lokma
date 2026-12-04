// A small tap of vibration on phones that support it (Android); elsewhere it does nothing.
export function haptic(pattern: number | number[] = 8) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches) {
    try { navigator.vibrate(pattern) }
    catch {}
  }
}
