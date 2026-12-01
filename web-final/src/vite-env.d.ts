/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly API_PUBLIC_URL?: string
  readonly VITE_API_BASE_URL?: string
  readonly VITE_KAKAO_MAP_APP_KEY?: string
  readonly VITE_WEB_BASE_PATH?: string
}

interface KakaoLatLng {
  getLat(): number
  getLng(): number
}

interface KakaoMap {
  setCenter(position: KakaoLatLng): void
  setBounds(bounds: KakaoLatLngBounds): void
  relayout(): void
}

interface KakaoLatLngBounds {
  extend(position: KakaoLatLng): void
}

interface KakaoMarker {
  getPosition(): KakaoLatLng
  setMap(map: KakaoMap | null): void
  setPosition(position: KakaoLatLng): void
  setTitle(title: string): void
  setDraggable(draggable: boolean): void
}

interface KakaoCustomOverlay {
  setPosition(position: KakaoLatLng): void
  setMap(map: KakaoMap | null): void
}

interface KakaoPolyline {
  setMap(map: KakaoMap | null): void
}

interface KakaoPlaceResult {
  place_name: string
  address_name: string
  road_address_name: string
  x: string
  y: string
}

interface KakaoAddressResult {
  address_name: string
  road_address?: { address_name: string } | null
  address?: { address_name: string } | null
  x: string
  y: string
}

interface KakaoMaps {
  Map: new (container: HTMLElement, options: { center: KakaoLatLng; level: number }) => KakaoMap
  LatLng: new (latitude: number, longitude: number) => KakaoLatLng
  LatLngBounds: new () => KakaoLatLngBounds
  Marker: new (options: {
    map?: KakaoMap
    position: KakaoLatLng
    title?: string
    draggable?: boolean
  }) => KakaoMarker
  CustomOverlay: new (options: {
    map?: KakaoMap
    position: KakaoLatLng
    content: HTMLElement
    xAnchor?: number
    yAnchor?: number
    zIndex?: number
  }) => KakaoCustomOverlay
  Polyline: new (options: {
    map?: KakaoMap
    path: KakaoLatLng[]
    strokeWeight?: number
    strokeColor?: string
    strokeOpacity?: number
    strokeStyle?: string
    zIndex?: number
  }) => KakaoPolyline
  services?: {
    Places: new () => {
      keywordSearch(
        query: string,
        callback: (results: KakaoPlaceResult[], status: string) => void,
      ): void
    }
    Geocoder: new () => {
      addressSearch(
        query: string,
        callback: (results: KakaoAddressResult[], status: string) => void,
      ): void
    }
    Status: {
      OK: string
      ZERO_RESULT: string
    }
  }
  load(callback: () => void): void
  event: {
    addListener(
      target: KakaoMap,
      eventName: 'click',
      callback: (event: { latLng: KakaoLatLng }) => void,
    ): void
    addListener(
      target: KakaoMarker,
      eventName: 'dragstart' | 'drag' | 'dragend',
      callback: () => void,
    ): void
  }
}

interface Window {
  kakao?: { maps: KakaoMaps }
}
