<script setup>
// Deterministic silhouettes keep the landscape still when the verse changes,
// while the sky, celestial body, mountains, lake, and trees adapt to real local time of day.
let seed = 73
function random() {
  seed = seed * 16807 % 2147483647
  return seed / 2147483647
}
function ridge(points, roughness) {
  let path = `M${points[0]}`
  function segment([x, y], [u, v], noise) {
    if (u - x < 3) {
      path += `L${u.toFixed(1)} ${v.toFixed(1)}`
      return
    }
    const mid = [(x + u) / 2, (y + v) / 2 + noise * (random() - 0.5)]
    segment([x, y], mid, noise * 0.62)
    segment(mid, [u, v], noise * 0.62)
  }
  points.slice(1).forEach((p, i) => segment(points[i], p, roughness))
  return `${path}V340H0Z`
}

const hour = new Date().getHours()
const phase =
  hour >= 5 && hour < 9 ? 'sunrise' :
  hour >= 9 && hour < 17 ? 'day' :
  hour >= 17 && hour < 20 ? 'sunset' :
  'night'

const PALETTES = {
  sunrise: {
    sky: ['#ffe6b8', '#ffb899', '#c988b8', '#6e63b5', '#3f4696'],
    celestialCy: 158,
    celestialColor: '#fff6d6',
    isMoon: false,
    moonCutout: '#3f4696',
    starOpacity: 0.25,
    cloudOpacity: 0.42,
    showBirds: true,
    birdColor: '#4c3a75',
    ridges: ['#c996b8', '#a67eb5', '#7d67a8', '#564d94'],
    lake: ['#e8b3c2', '#5e559e'],
    rippleColor: '#ffe2b8',
    banks: ['#393678', '#3a3775', '#26285e', '#27295c', '#181a47', '#181a47'],
    shade: ['#343582', '#3f4294', '#514ab0']
  },
  day: {
    sky: ['#fff6d6', '#bfe4ff', '#6fb8f5', '#3e85d6', '#2c5ca8'],
    celestialCy: 88,
    celestialColor: '#fffbeb',
    isMoon: false,
    moonCutout: '#2c5ca8',
    starOpacity: 0,
    cloudOpacity: 0.58,
    showBirds: true,
    birdColor: '#284a7d',
    ridges: ['#8cb4de', '#6c97cc', '#4f78b3', '#385c96'],
    lake: ['#8cc4f0', '#3663a6'],
    rippleColor: '#fff8dc',
    banks: ['#2a4a7a', '#2b4a78', '#1e375e', '#1f375c', '#132645', '#132645'],
    shade: ['#1f427a', '#285296', '#3668b3']
  },
  sunset: {
    sky: ['#ffdbab', '#ffaf9f', '#a184d5', '#625ec3', '#4145a6'],
    celestialCy: 141,
    celestialColor: '#fff4ce',
    isMoon: false,
    moonCutout: '#4145a6',
    starOpacity: 0.75,
    cloudOpacity: 0.36,
    showBirds: true,
    birdColor: '#403679',
    ridges: ['#ad8ecd', '#937dc7', '#7067b5', '#514f9d'],
    lake: ['#d8a1cf', '#5753ae'],
    rippleColor: '#ffddb8',
    banks: ['#353985', '#36387f', '#222765', '#232762', '#151a4c', '#151a4c'],
    shade: ['#343a95', '#4145a6', '#514ab0']
  },
  night: {
    sky: ['#2f3b70', '#1f2754', '#14193b', '#0d112b', '#090c21'],
    celestialCy: 98,
    celestialColor: '#f4f7ff',
    isMoon: true,
    moonCutout: '#1d2550',
    starOpacity: 0.92,
    cloudOpacity: 0.14,
    showBirds: false,
    birdColor: '#1f2754',
    ridges: ['#4d598c', '#3a4475', '#28305c', '#1b2145'],
    lake: ['#596ca3', '#171d40'],
    rippleColor: '#dbe7ff',
    banks: ['#181e42', '#191f40', '#111636', '#121734', '#0a0e26', '#0a0e26'],
    shade: ['#0c1029', '#12183a', '#1d244d']
  }
}

const p = PALETTES[phase]

const ridgeGeometry = [
  [[0, 120], [430, 95], [556, 132], [664, 92], [712, 129], [770, 149], [861, 171], [1005, 106], [1120, 97]],
  [[0, 150], [460, 75], [615, 147], [677, 135], [785, 177], [880, 191], [965, 147], [1040, 125], [1120, 85]],
  [[0, 110], [430, 123], [570, 144], [673, 168], [739, 163], [805, 192], [904, 204], [1010, 157], [1120, 125]],
  [[0, 140], [495, 120], [650, 188], [722, 191], [845, 223], [922, 202], [1000, 183], [1120, 135]]
]
const layers = ridgeGeometry.map((points, i) => [p.ridges[i], ridge(points, 14)])
const stars = Array.from({ length: 92 }, () => [random() * 1120, random() * 125, random() * 1.15 + 0.3])
const ripples = Array.from({ length: 85 }, (_, i) => {
  const y = i * 1.3
  return [880 + (random() - 0.5) * (60 + y), 225 + y, random() * 55 + 4]
})
const bankSpecs = [
  [375, 798, t => 231 - 82 * (1 - t) ** 1.6, 27],
  [936, 1120, t => 233 - 79 * t ** 1.5, 35],
  [260, 699, t => 259 - 62 * (1 - t) ** 1.8, 58],
  [988, 1120, t => 267 - 59 * t, 80],
  [360, 617, t => 323 - 70 * (1 - t), 110],
  [900, 1120, t => 326 - 61 * t ** 1.6, 158]
]
const banks = bankSpecs.map(([start, end, height, size], idx) => {
  const trees = []
  const left = start < 850
  const waterline = height(left ? 1 : 0) + 3
  let path = left ? `M0 ${waterline}V${height(0)}` : `M1120 ${waterline}H${start}`
  for (let x = start; x <= end; x += 2) {
    const t = (x - start) / (end - start)
    const y = height(t) + random() * 3
    path += `L${x} ${y}`
    const scale = (0.07 + random() ** 3) * (start > 850 ? t : 1 - t) * size
    trees.push(`translate(${x} ${y + 2}) scale(${scale / 100})`)
  }
  return { color: p.banks[idx], trees, path: `${path}V${waterline}Z` }
})
</script>

<template>
  <svg viewBox="0 0 1120 320" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id="sky" cx="79%" :cy="`${Math.round((p.celestialCy / 320) * 100)}%`" r="65%" gradientTransform="translate(0 -.52) scale(1 2)">
        <stop :stop-color="p.sky[0]" />
        <stop offset=".17" :stop-color="p.sky[1]" />
        <stop offset=".37" :stop-color="p.sky[2]" />
        <stop offset=".65" :stop-color="p.sky[3]" />
        <stop offset="1" :stop-color="p.sky[4]" />
      </radialGradient>
      <linearGradient id="lake" x2="0" y2="1">
        <stop :stop-color="p.lake[0]" />
        <stop offset="1" :stop-color="p.lake[1]" />
      </linearGradient>
      <linearGradient id="shade">
        <stop :stop-color="p.shade[0]" />
        <stop offset=".36" :stop-color="p.shade[1]" stop-opacity=".93" />
        <stop offset=".68" :stop-color="p.shade[2]" stop-opacity="0" />
      </linearGradient>
      <path id="pine" d="M0 0V-100L-5-76 -2-78 -9-62 -5-64 -13-46 -7-49 -16-30 -10-33 -20-10 -7-15 -2-14 -2 0H2V-14L18-10 11-26 16-24 8-46 13-43 6-62 9-59 3-79 5-77 0-100Z" />
    </defs>
    <rect width="1120" height="320" fill="url(#sky)" />
    <g :fill="p.celestialColor">
      <circle cx="883" :cy="p.celestialCy" :r="p.isMoon ? 34 : 44" />
      <circle v-if="p.isMoon" cx="897" :cy="p.celestialCy - 7" r="30" :fill="p.moonCutout" />
      <circle cx="883" :cy="p.celestialCy" r="56" opacity=".13" />
      <circle cx="883" :cy="p.celestialCy" r="72" opacity=".09" />
      <template v-if="p.starOpacity > 0">
        <circle v-for="([x, y, r], i) in stars" :key="i" :cx="x" :cy="y" :r="r" :opacity="p.starOpacity" />
      </template>
      <path d="M666 87q90-9 151 0h-70zm230 32q88-11 161-2zm-142 18q50-6 111 1zm154-69q75-6 115 0z" :opacity="p.cloudOpacity" />
    </g>
    <path v-if="p.showBirds" d="M736 65q8 0 12 6q1-7 11-10M766 52q6 0 9 4q3-6 9-6M793 72q6 0 8 4q2-5 8-6" :stroke="p.birdColor" stroke-width="2" fill="none" />
    <path v-for="[color, d] in layers" :key="color" :fill="color" :d="d" />
    <rect y="222" width="1120" height="98" fill="url(#lake)" />
    <rect v-for="([x, y, w], i) in ripples" :key="i" :x="x - w / 2" :y="y" :width="w" height="1.3" :fill="p.rippleColor" :opacity=".9 - i / 100" />
    <g v-for="bank in banks" :key="bank.path" :fill="bank.color">
      <path :d="bank.path" />
      <use v-for="tree in bank.trees" :key="tree" href="#pine" :transform="tree" />
    </g>
    <rect width="1120" height="320" fill="url(#shade)" />
  </svg>
</template>

<style scoped>
@media (761px <= width < 980px) {
  circle[cx="883"] { transform-origin: 883px 141px; transform: scaleY(.82); }
}
</style>
