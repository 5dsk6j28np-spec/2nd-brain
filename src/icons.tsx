// Schlichte Linien-Icons (24×24, 1.6 px Strich).
const base = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const IconToday = () => (
  <svg {...base}><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></svg>
)
export const IconTodo = () => (
  <svg {...base}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg>
)
export const IconCards = () => (
  <svg {...base}><rect x="3" y="7" width="14" height="13" rx="3" /><path d="M7 4h11a3 3 0 0 1 3 3v10" /></svg>
)
export const IconNotes = () => (
  <svg {...base}><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12h7M9 16h5" /></svg>
)
export const IconProfile = () => (
  <svg {...base}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
)
export const IconImage = () => (
  <svg {...base} width={18} height={18}><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-5-5-9 9" /></svg>
)
export const IconBack = () => (
  <svg {...base} width={18} height={18}><path d="m15 5-7 7 7 7" /></svg>
)
export const IconTrash = () => (
  <svg {...base} width={18} height={18}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
)
export const IconFocus = () => (
  <svg {...base}><path d="M21 4 3 11l7 2.5L12.5 21z" /><path d="m10 13.5 5-5" /></svg>
)
export const IconSearch = () => (
  <svg {...base} width={18} height={18}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
)
export const IconFolder = () => (
  <svg {...base} width={18} height={18}><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2.5h9A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" /></svg>
)
