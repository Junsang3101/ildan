export interface Place {
  name: string
  lat: number
  lng: number
  address?: string
}

export const places: Place[] = [
  ['홍대입구역',37.557,126.925], ['합정역',37.55,126.914], ['서울역',37.555,126.971],
  ['용산역',37.53,126.965], ['강남역',37.498,127.028], ['잠실역',37.513,127.101],
  ['수원역',37.266,127.001], ['광명역',37.417,126.884], ['안양역',37.402,126.922],
  ['금정역',37.372,126.943], ['인천역',37.476,126.616], ['부평역',37.489,126.724],
  ['천안역',36.81,127.147], ['천안아산역',36.794,127.104], ['오송역',36.621,127.327],
  ['대전역',36.332,127.435], ['서대전역',36.323,127.404], ['유성온천역',36.354,127.341],
  ['정부청사역',36.358,127.381], ['둔산동',36.354,127.386], ['세종시청',36.48,127.289],
  ['청주역',36.642,127.392], ['동대구역',35.879,128.628], ['대구역',35.876,128.596],
  ['부산역',35.115,129.042], ['서면역',35.158,129.059], ['해운대역',35.164,129.158],
  ['광주송정역',35.137,126.791], ['전주역',35.849,127.162], ['익산역',35.941,126.946],
].map(([name, lat, lng]) => ({ name: String(name), lat: Number(lat), lng: Number(lng) }))
export const matches = (query: string) => places.filter((place) => place.name.includes(query.trim()))
export const today = (date = new Date()) => date.toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' })

export function distance(a: Place, b: Place) {
  const rad = Math.PI / 180
  const h = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lng - b.lng) * rad / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}

export function recommend(members: { start?: Place }[]) {
  const starts = members.flatMap((member) => member.start ? [member.start] : [])
  if (starts.length < 2 || starts.length !== members.length) return []
  return places.map((place) => {
    const distances = starts.map((start) => distance(start, place))
    const max = Math.max(...distances)
    const min = Math.min(...distances)
    const mean = distances.reduce((sum, km) => sum + km, 0) / distances.length
    return { place, score: mean + max - min }
  }).sort((a,b) => a.score - b.score).slice(0,5).map(({ place }) => place)
}

