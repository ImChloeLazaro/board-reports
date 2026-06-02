export const APPLE_CHART_COLORS = {
  green: "#61BB46",
  yellow: "#FDB827",
  orange: "#F5821F",
  red: "#E03A3E",
  purple: "#963D97",
  blue: "#009DDC",
}

export const APPLE_CHART_PALETTE = [
  "#61BB46",
  "#FDB827",
  "#F5821F",
  "#E03A3E",
  "#963D97",
  "#009DDC",
]

export const PIE_CHART_COLORS = APPLE_CHART_PALETTE

export const LINE_CHART_COLORS = [
  "#009DDC",
  "#61BB46",
  "#963D97",
  "#F5821F",
  "#E03A3E",
]

export const METRIC_COLORS = {
  Revenue: "#61BB46",
  Projects: "#009DDC",
  Growth: "#963D97",
  Operations: "#F5821F",
  Pending: "#FDB827",
  Issues: "#E03A3E",
}

export function buildGradientId(id) {
  return `appleGradient-${id}`
}

export function areaGradientDefs(id) {
  return (
    <defs>
      <linearGradient id={buildGradientId(id)} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#009DDC" stopOpacity={0.4} />
        <stop offset="100%" stopColor="#009DDC" stopOpacity={0.05} />
      </linearGradient>
    </defs>
  )
}

export function areaGradientDefsMulti(ids = ["blue", "green", "purple"]) {
  const colorMap = {
    blue: "#009DDC",
    green: "#61BB46",
    purple: "#963D97",
    orange: "#F5821F",
    red: "#E03A3E",
    yellow: "#FDB827",
  }

  return (
    <defs>
      {ids.map((id) => (
        <linearGradient key={id} id={buildGradientId(id)} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colorMap[id]} stopOpacity={0.4} />
          <stop offset="100%" stopColor={colorMap[id]} stopOpacity={0.05} />
        </linearGradient>
      ))}
    </defs>
  )
}

export function chartConfig(config) {
  return config
}
