const helloButton = document.getElementById("helloButton");

helloButton.addEventListener("click", function () {
  alert("Hello! Welcome to Fruti Earth!");
});


const mapButton = document.getElementById("mapButton");

const mapContainer = document.getElementById("mapContainer");


mapButton.addEventListener("click", function () {

  // 지도 영역 보이기
  mapContainer.style.display = "block";


  // ⭐ 카카오 SDK가 제대로 로드되었는지 확인
  if (typeof kakao === "undefined") {

    console.error("카카오 지도 SDK가 로드되지 않았습니다.");

    alert("카카오 지도 API가 연결되지 않았습니다.");

    return;
  }


  const mapElement = document.getElementById("map");


  const options = {

    center: new kakao.maps.LatLng(
      37.5665,
      126.9780
    ),

    level: 3
  };


  const map = new kakao.maps.Map(
    mapElement,
    options
  );


  map.relayout();

});