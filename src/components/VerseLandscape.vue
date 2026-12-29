<script setup>
// Deterministic silhouettes keep the landscape still when the verse changes.
let seed = 73
function random() {
  seed = seed * 16807 % 2147483647
  return seed / 2147483647
}
function ridge(points, roughness) {
  let path = `M${points[0]}`
  function segment([x,y], [u,v], noise) {
    if (u-x < 3) {
      path += `L${u.toFixed(1)} ${v.toFixed(1)}`
      return
    }
    const mid = [(x+u)/2, (y+v)/2 + noise*(random()-.5)]
    segment([x,y], mid, noise*.62)
    segment(mid, [u,v], noise*.62)
  }
  points.slice(1).forEach((p,i) => segment(points[i], p, roughness))
  return `${path}V340H0Z`
}
const layers = [
  ['#ad8ecd', [[0,120],[430,95],[556,132],[664,92],[712,129],[770,149],[861,171],[1005,106],[1120,97]]],
  ['#937dc7', [[0,150],[460,75],[615,147],[677,135],[785,177],[880,191],[965,147],[1040,125],[1120,85]]],
  ['#7067b5', [[0,110],[430,123],[570,144],[673,168],[739,163],[805,192],[904,204],[1010,157],[1120,125]]],
  ['#514f9d', [[0,140],[495,120],[650,188],[722,191],[845,223],[922,202],[1000,183],[1120,135]]],
].map(([color, points]) => [color, ridge(points, 14)])
const stars = Array.from({length: 92}, () => [random()*1120, random()*125, random()*1.15+.3])
const ripples = Array.from({length: 85}, (_,i) => {
  const y = i*1.3
  return [880+(random()-.5)*(60+y), 225+y, random()*55+4]
})
const banks = [
  [375,798, '#353985', t => 231-82*(1-t)**1.6, 27],
  [936,1120, '#36387f', t => 233-79*t**1.5, 35],
  [260,699, '#222765', t => 259-62*(1-t)**1.8, 58],
  [988,1120, '#232762', t => 267-59*t, 80],
  [360,617, '#151a4c', t => 323-70*(1-t), 110],
  [900,1120, '#151a4c', t => 326-61*t**1.6, 158],
].map(([start,end,color,height,size]) => {
  const trees = []
  const left = start < 850
  const waterline = height(left ? 1 : 0) + 3
  let path = left ? `M0 ${waterline}V${height(0)}` : `M1120 ${waterline}H${start}`
  for(let x=start; x<=end; x+=2) {
    const t = (x-start)/(end-start)
    const y = height(t)+random()*3
    path += `L${x} ${y}`
    const scale = (.07+random()**3)*(start>850?t:1-t)*size
    trees.push(`translate(${x} ${y+2}) scale(${scale/100})`)
  }
  return {color,trees,path: `${path}V${waterline}Z`}
})
</script>

<template>
  <svg viewBox="0 0 1120 320" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id="sky" cx="79%" cy="52%" r="65%" gradientTransform="translate(0 -.52) scale(1 2)">
        <stop stop-color="#ffdbab"/><stop offset=".17" stop-color="#ffaf9f"/>
        <stop offset=".37" stop-color="#a184d5"/><stop offset=".65" stop-color="#625ec3"/><stop offset="1" stop-color="#4145a6"/>
      </radialGradient>
      <linearGradient id="lake" x2="0" y2="1">
        <stop stop-color="#d8a1cf"/><stop offset="1" stop-color="#5753ae"/>
      </linearGradient>
      <linearGradient id="shade">
        <stop stop-color="#343a95"/><stop offset=".36" stop-color="#4145a6" stop-opacity=".93"/>
        <stop offset=".68" stop-color="#514ab0" stop-opacity="0"/>
      </linearGradient>
      <path id="pine" d="M0 0V-100L-5-76 -2-78 -9-62 -5-64 -13-46 -7-49 -16-30 -10-33 -20-10 -7-15 -2-14 -2 0H2V-14L18-10 11-26 16-24 8-46 13-43 6-62 9-59 3-79 5-77 0-100Z"/>
    </defs>
    <rect width="1120" height="320" fill="url(#sky)"/>
    <g fill="#fff4ce">
      <circle cx="883" cy="141" r="44"/>
      <circle cx="883" cy="141" r="56" opacity=".13"/>
      <circle cx="883" cy="141" r="72" opacity=".09"/>
      <circle v-for="([x,y,r],i) in stars" :key="i" :cx="x" :cy="y" :r="r" opacity=".75"/>
      <path d="M666 87q90-9 151 0h-70zm230 32q88-11 161-2zm-142 18q50-6 111 1zm154-69q75-6 115 0z" opacity=".36"/>
    </g>
    <path d="M736 65q8 0 12 6q1-7 11-10M766 52q6 0 9 4q3-6 9-6M793 72q6 0 8 4q2-5 8-6" stroke="#403679" stroke-width="2" fill="none"/>
    <path v-for="[color,d] in layers" :key="color" :fill="color" :d="d"/>
    <rect y="222" width="1120" height="98" fill="url(#lake)"/>
    <rect v-for="([x,y,w],i) in ripples" :key="i" :x="x-w/2" :y="y" :width="w" height="1.3" fill="#ffddb8" :opacity=".9-i/100"/>
    <g v-for="bank in banks" :key="bank.path" :fill="bank.color">
      <path :d="bank.path"/>
      <use v-for="tree in bank.trees" :key="tree" href="#pine" :transform="tree"/>
    </g>
    <rect width="1120" height="320" fill="url(#shade)"/>
  </svg>
</template>

<style scoped>
@media (761px <= width < 980px) {
  circle[cx="883"] { transform-origin: 883px 141px; transform: scaleY(.82); }
}
</style>
