// One paper slip at a time at the bottom of the screen.
let timer: ReturnType<typeof setTimeout> | undefined

export function useToast() {
  const text = useState('toastText', () => '')
  function say(message: string, ms = 3400) {
    text.value = message
    clearTimeout(timer)
    timer = setTimeout(() => (text.value = ''), ms)
  }
  return { text, say }
}
