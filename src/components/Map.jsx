import React, { useEffect } from 'react';

function Map() {
  useEffect(() => {
    // autoload=false 환경에서는 반드시 maps.load() 콜백 안에서 지도를 생성해야 합니다
    if (window.kakao && window.kakao.maps) {
      window.kakao.maps.load(() => {
        const container = document.getElementById('map');
        const options = {
          center: new window.kakao.maps.LatLng(36.5, 127.2),
          level: 3
        };
        new window.kakao.maps.Map(container, options);
      });
    }
  }, []);

  return (
    <div style={{ border: '5px solid red', padding: '20px', margin: '20px' }}>
      <div id="map" style={{ width: '100%', height: '500px', background: '#eee' }}></div>
    </div>
  );
}

export default Map;