import { onUnmounted, ref, watch } from 'vue'

/** Open/close state for a Bootstrap-styled dropdown without Bootstrap JS (closes on outside click / Escape). */
export function useDropdown() {
  const open = ref(false)
  const elRef = ref(null)

  const onDown = (e) => {
    if (elRef.value && !elRef.value.contains(e.target)) open.value = false
  }
  const onKey = (e) => {
    if (e.key === 'Escape') open.value = false
  }

  function detach() {
    document.removeEventListener('mousedown', onDown)
    document.removeEventListener('keydown', onKey)
  }

  watch(open, (isOpen) => {
    if (isOpen) {
      document.addEventListener('mousedown', onDown)
      document.addEventListener('keydown', onKey)
    } else {
      detach()
    }
  })

  onUnmounted(detach)

  return {
    open,
    setOpen: (v) => {
      open.value = v
    },
    toggle: () => {
      open.value = !open.value
    },
    elRef,
  }
}
