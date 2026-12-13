export const DEFAULT_PREFERENCES = {
  notifications: {
    leaveDecisions: true,
    attendanceReminders: true,
    payslipAnnouncements: true,
    generalAnnouncements: true,
    announcementPreviews: true,
    holidayScheduleNotices: true,
  },
  theme: 'light',
  density: 'comfortable',
  timeZone: 'Africa/Kampala',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
}

function preferenceKey(userId) {
  return `pearl-workforce-preferences-${userId}`
}

export function readPreferences(userId) {
  if (!userId) return structuredClone(DEFAULT_PREFERENCES)
  try {
    const stored = window.localStorage.getItem(preferenceKey(userId))
    if (!stored) return structuredClone(DEFAULT_PREFERENCES)
    const parsed = JSON.parse(stored)
    const saved = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    const savedNotifications = saved.notifications && typeof saved.notifications === 'object'
      ? saved.notifications
      : {}
    return {
      notifications: Object.fromEntries(
        Object.keys(DEFAULT_PREFERENCES.notifications).map((key) => [
          key,
          typeof savedNotifications[key] === 'boolean' ? savedNotifications[key] : DEFAULT_PREFERENCES.notifications[key],
        ]),
      ),
      theme: ['light', 'dark', 'system'].includes(saved.theme) ? saved.theme : DEFAULT_PREFERENCES.theme,
      density: ['comfortable', 'compact'].includes(saved.density) ? saved.density : DEFAULT_PREFERENCES.density,
      timeZone: ['Africa/Kampala', 'UTC', 'Africa/Nairobi', 'Europe/London'].includes(saved.timeZone)
        ? saved.timeZone
        : DEFAULT_PREFERENCES.timeZone,
      dateFormat: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].includes(saved.dateFormat)
        ? saved.dateFormat
        : DEFAULT_PREFERENCES.dateFormat,
      timeFormat: ['12h', '24h'].includes(saved.timeFormat) ? saved.timeFormat : DEFAULT_PREFERENCES.timeFormat,
    }
  } catch {
    return structuredClone(DEFAULT_PREFERENCES)
  }
}

export function writePreferences(userId, preferences) {
  if (!userId) throw new Error('Your signed-in account could not be identified to save preferences.')
  window.localStorage.setItem(preferenceKey(userId), JSON.stringify(preferences))
}

export function applyAppearance(userId, currentPreferences = null) {
  let preferences
  try {
    preferences = currentPreferences || readPreferences(userId)
  } catch {
    preferences = structuredClone(DEFAULT_PREFERENCES)
  }
  const theme = preferences.theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : preferences.theme
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.themeMode = preferences.theme
  document.documentElement.dataset.density = preferences.density === 'compact' ? 'compact' : 'comfortable'
  document.documentElement.dataset.dateFormat = preferences.dateFormat
  document.documentElement.dataset.timeFormat = preferences.timeFormat
  document.documentElement.dataset.timeZone = preferences.timeZone
}

export function getDisplayPreferences() {
  return {
    ...DEFAULT_PREFERENCES,
    dateFormat: document.documentElement.dataset.dateFormat || DEFAULT_PREFERENCES.dateFormat,
    timeFormat: document.documentElement.dataset.timeFormat || DEFAULT_PREFERENCES.timeFormat,
    timeZone: document.documentElement.dataset.timeZone || DEFAULT_PREFERENCES.timeZone,
  }
}

export function formatDate(value, preferences = getDisplayPreferences()) {
  if (!value) return '—'
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return String(value)
  const [, year, month, day] = match
  if (preferences.dateFormat === 'MM/DD/YYYY') return `${month}/${day}/${year}`
  if (preferences.dateFormat === 'YYYY-MM-DD') return `${year}-${month}-${day}`
  return `${day}/${month}/${year}`
}

export function formatTime(value, preferences = getDisplayPreferences()) {
  if (!value) return '—'
  const match = String(value).match(/^(\d{1,2}):(\d{2})(?::\d{2})?/)
  if (!match) return String(value)
  const hour = Number(match[1])
  const minute = match[2]
  if (preferences.timeFormat === '12h') {
    const displayHour = hour % 12 || 12
    return `${displayHour}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`
  }
  return `${String(hour).padStart(2, '0')}:${minute}`
}

export function formatActivityTimestamp(value, preferences = DEFAULT_PREFERENCES) {
  if (!value) return '—'
  const text = String(value)
  const match = text.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2})?(Z|[+-]\d{2}:?\d{2})?$/i)
  if (!match) return text
  const [, sourceDate, sourceTime, zone] = match
  if (!zone) return `${formatDate(sourceDate, preferences)} ${formatTime(sourceTime, preferences)} (recorded time; zone unavailable)`
  const timestamp = new Date(text.replace(' ', 'T'))
  if (Number.isNaN(timestamp.getTime())) return text
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: preferences.timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(timestamp)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const displayDate = formatDate(`${values.year}-${values.month}-${values.day}`, preferences)
  const displayTime = formatTime(`${values.hour}:${values.minute}`, preferences)
  return `${displayDate} ${displayTime} (${preferences.timeZone})`
}
