mapboxgl.accessToken = 'pk.eyJ1IjoiZmlsaXBlb3BjIiwiYSI6ImNqdnhqNXl1ZzA1NXU0NW1xaXp4YnU1dGcifQ.m14EvAraiar9o8UiQ9BCIw';

const initialCoords = [-53.727503, -3.718140];
const initialZoom = 15;

const map = new mapboxgl.Map({
    container: 'map',
    style: 'mapbox://styles/mapbox/satellite-v9',
    center: initialCoords,
    zoom: initialZoom,
    pitch: 45,
    bearing: 0,
    antialias: true
});

// UI Elements
const zoomVal = document.getElementById('zoom-val');
const bearingVal = document.getElementById('bearing-val');
const currentCoords = document.getElementById('current-coords');
const reCenterBtn = document.getElementById('re-center');
const toggle3dBtn = document.getElementById('toggle-3d');
const toggleUiBtn = document.getElementById('toggle-ui');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const styleBtns = document.querySelectorAll('.style-btn');
const monitoringSwitch = document.getElementById('monitoring-switch');

// Add navigation controls
const nav = new mapboxgl.NavigationControl();
map.addControl(nav, 'top-right');

// Move Mapbox controls into our unified container for perfect alignment
map.on('load', () => {
    const navControl = document.querySelector('.mapboxgl-ctrl-top-right');
    const rightContainer = document.querySelector('.controls-right');
    if (navControl && rightContainer) {
        rightContainer.appendChild(navControl);
        // Remove Mapbox's absolute positioning to let flexbox handle it
        navControl.style.position = 'static';
        navControl.style.margin = '0';
    }
});

// Update UI on map move
map.on('move', () => {
    const center = map.getCenter();
    zoomVal.textContent = map.getZoom().toFixed(2);
    bearingVal.textContent = `${map.getBearing().toFixed(0)}°`;
    currentCoords.textContent = `LAT: ${center.lat.toFixed(6)} | LNG: ${center.lng.toFixed(6)}`;
});

// Marker Setup
const el = document.createElement('div');
el.className = 'custom-marker';
el.style.width = '30px';
el.style.height = '30px';
el.style.borderRadius = '50%';
el.style.border = '2px solid #c9a050';
el.style.background = 'rgba(201, 160, 80, 0.3)';
el.style.boxShadow = '0 0 15px rgba(201, 160, 80, 0.5)';
el.style.backdropFilter = 'blur(5px)';

const marker = new mapboxgl.Marker(el)
    .setLngLat(initialCoords)
    .addTo(map);

// Monitoring Switch Logic
monitoringSwitch.addEventListener('change', (e) => {
    if (e.target.checked) {
        el.style.display = 'block';
    } else {
        el.style.display = 'none';
    }
});

// Re-center functionality
reCenterBtn.addEventListener('click', () => {
    map.flyTo({
        center: initialCoords,
        zoom: initialZoom,
        pitch: 45,
        bearing: 0,
        essential: true,
        duration: 2000
    });
});

// Toggle 3D Terrain
let terrainEnabled = false;
toggle3dBtn.addEventListener('click', () => {
    if (!terrainEnabled) {
        if (!map.getSource('mapbox-dem')) {
            map.addSource('mapbox-dem', {
                'type': 'raster-dem',
                'url': 'mapbox://mapbox.mapbox-terrain-dem-v1',
                'tileSize': 512,
                'maxzoom': 14
            });
        }
        map.setTerrain({ 'source': 'mapbox-dem', 'exaggeration': 1.5 });
        map.easeTo({ pitch: 60, duration: 1000 });
        toggle3dBtn.textContent = 'MODO 2D';
        terrainEnabled = true;
    } else {
        map.setTerrain(null);
        map.easeTo({ pitch: 0, duration: 1000 });
        toggle3dBtn.textContent = 'MODO 3D';
        terrainEnabled = false;
    }
});

// Toggle UI Visibility
toggleUiBtn.addEventListener('click', () => {
    document.body.classList.toggle('ui-hidden');
});

// Search Logic
async function performSearch() {
    const query = searchInput.value.trim();
    if (!query) return;

    // Check if it's coordinates: "-3.7, -53.7"
    const coordMatch = query.match(/^([-+]?\d*\.?\d+),\s*([-+]?\d*\.?\d+)$/);
    
    if (coordMatch) {
        const lat = parseFloat(coordMatch[1]);
        const lng = parseFloat(coordMatch[2]);
        map.flyTo({ center: [lng, lat], zoom: 15, essential: true });
    } else {
        // Geocoding Search
        try {
            const response = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${mapboxgl.accessToken}`);
            const data = await response.json();
            
            if (data.features && data.features.length > 0) {
                const [lng, lat] = data.features[0].center;
                map.flyTo({ center: [lng, lat], zoom: 15, essential: true });
            } else {
                alert('Local não encontrado.');
            }
        } catch (error) {
            console.error('Erro na busca:', error);
        }
    }
}

searchBtn.addEventListener('click', performSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') performSearch();
});

// Style Switcher Logic
styleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const style = btn.getAttribute('data-style');
        
        // Update active state
        styleBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // Change style
        map.setStyle(`mapbox://styles/mapbox/${style}`);
    });
});

// Re-apply terrain after style change
map.on('style.load', () => {
    if (terrainEnabled) {
        if (!map.getSource('mapbox-dem')) {
            map.addSource('mapbox-dem', {
                'type': 'raster-dem',
                'url': 'mapbox://mapbox.mapbox-terrain-dem-v1',
                'tileSize': 512,
                'maxzoom': 14
            });
        }
        map.setTerrain({ 'source': 'mapbox-dem', 'exaggeration': 1.5 });
    }
});

// Smooth initial load
map.on('load', () => {
    map.flyTo({
        zoom: initialZoom,
        speed: 0.5,
        curve: 1,
        easing(t) { return t; }
    });
});
