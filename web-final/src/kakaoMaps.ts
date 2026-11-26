let kakaoSdkPromise: Promise<KakaoMaps> | undefined

export function loadKakaoMaps(apiKey: string): Promise<KakaoMaps> {
  const loadedKakao = window.kakao
  if (loadedKakao) {
    return new Promise((resolve) => loadedKakao.maps.load(() => resolve(loadedKakao.maps)))
  }
  if (kakaoSdkPromise) return kakaoSdkPromise

  kakaoSdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(apiKey)}&autoload=false&libraries=services`
    script.async = true
    script.onload = () => {
      const kakao = window.kakao
      if (!kakao) {
        reject(new Error('카카오 지도 SDK를 불러오지 못했습니다.'))
        kakaoSdkPromise = undefined
        return
      }
      kakao.maps.load(() => resolve(kakao.maps))
    }
    script.onerror = () => {
      kakaoSdkPromise = undefined
      reject(new Error('카카오 지도 SDK 요청에 실패했습니다. 네트워크와 앱 키를 확인해 주세요.'))
    }
    document.head.appendChild(script)
  })

  return kakaoSdkPromise
}

export async function searchKakaoPlaces(apiKey: string, query: string): Promise<KakaoPlaceResult[]> {
  const maps = await loadKakaoMaps(apiKey)
  const services = maps.services
  if (!services) {
    throw new Error('장소 검색 기능을 불러오지 못했습니다. 페이지를 새로고침해 주세요.')
  }

  return new Promise((resolve, reject) => {
    const places = new services.Places()
    places.keywordSearch(query, (results, status) => {
      if (status === services.Status.OK) {
        resolve(results)
      } else if (status === services.Status.ZERO_RESULT) {
        resolve([])
      } else {
        reject(new Error('장소 검색에 실패했습니다. 잠시 후 다시 시도해 주세요.'))
      }
    })
  })
}

export async function searchKakaoAddresses(apiKey: string, query: string): Promise<KakaoAddressResult[]> {
  const maps = await loadKakaoMaps(apiKey)
  const services = maps.services
  if (!services) {
    throw new Error('주소 검색 기능을 불러오지 못했습니다. 페이지를 새로고침해 주세요.')
  }

  return new Promise((resolve, reject) => {
    const geocoder = new services.Geocoder()
    geocoder.addressSearch(query, (results, status) => {
      if (status === services.Status.OK) {
        resolve(results)
      } else if (status === services.Status.ZERO_RESULT) {
        resolve([])
      } else {
        reject(new Error('주소 검색에 실패했습니다. 잠시 후 다시 시도해 주세요.'))
      }
    })
  })
}
