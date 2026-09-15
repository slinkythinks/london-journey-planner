import platformTipsData from './platformTips.json'

function normalise(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export const PLATFORM_TIP_STATIONS = Array.from(new Map(
  platformTipsData.tips
    .map(tip => String(tip?.alightAt || '').trim())
    .filter(Boolean)
    .map(name => [normalise(name), name])
).values()).sort((left, right) => left.localeCompare(right))

export function searchOfflinePlatformTipStations(query, limit = 12) {
  const needle = normalise(query)
  if (!needle) return []

  return PLATFORM_TIP_STATIONS
    .map(name => {
      const candidate = normalise(name)
      const score = candidate === needle ? 3
        : candidate.startsWith(needle) ? 2
        : candidate.includes(needle) ? 1
        : 0
      return { name, score }
    })
    .filter(item => item.score > 0)
    .sort((left, right) => right.score - left.score ||
      left.name.localeCompare(right.name))
    .slice(0, limit)
    .map(item => ({
      id: `offline-platform-tip-${normalise(item.name)}`,
      name: item.name,
      modes: [],
      isOfflinePlatformTip: true,
    }))
}