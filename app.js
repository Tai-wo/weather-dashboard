const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const STORE = 'weather-v1';

const $ = id => document.getElementById(id);
let prefs = loadPrefs();
let place = null;
let requestId = 0; // ignore stale responses

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(STORE));
    if (p && typeof p === 'object') return { unit: 'c', recent: [], ...p };
  } catch {}
  return { unit: 'c', recent: [] };
}
function savePrefs() {
  try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch {}
}

function describe(code) {
  if (code === 0) return ['Clear sky', '☀️'];
  if (code <= 2) return ['Partly cloudy', '⛅'];
  if (code === 3) return ['Overcast', '☁️'];
  if (code <= 48) return ['Fog', '🌫️'];
  if (code <= 57) return ['Drizzle', '🌦️'];
  if (code <= 67) return ['Rain', '🌧️'];
  if (code <= 77) return ['Snow', '❄️'];
  if (code <= 82) return ['Showers', '🌧️'];
  if (code <= 86) return ['Snow showers', '🌨️'];
  return ['Thunderstorm', '⛈️'];
}

async function getJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return await res.json();
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('The request timed out. Try again.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function searchCity(name) {
  const data = await getJson(`${GEO_URL}?name=${encodeURIComponent(name)}&count=1`);
  if (!data.results?.length) throw new Error(`No city found for "${name}".`);
  const r = data.results[0];
  return { name: r.name, country: r.country || '', lat: r.latitude, lon: r.longitude };
}

async function loadWeather(p) {
  const id = ++requestId;
  setStatus('Loading...');
  try {
    const imperial = prefs.unit === 'f';
    const params = new URLSearchParams({
      latitude: p.lat,
      longitude: p.lon,
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
      timezone: 'auto',
      forecast_days: 7,
      temperature_unit: imperial ? 'fahrenheit' : 'celsius',
      wind_speed_unit: imperial ? 'mph' : 'kmh',
    });
    const data = await getJson(`${FORECAST_URL}?${params}`);
    if (id !== requestId) return;
    place = p;
    renderWeather(p, data);
    setStatus('');
  } catch (err) {
    if (id === requestId) setStatus(err.message || 'Something went wrong.');
  }
}

function renderWeather(p, data) {
  const unit = prefs.unit === 'f' ? '°F' : '°C';
  const windUnit = prefs.unit === 'f' ? 'mph' : 'km/h';
  const c = data.current;
  const [label, icon] = describe(c.weather_code);

  const cur = $('current');
  cur.hidden = false;
  cur.replaceChildren();
  const left = document.createElement('div');
  const title = document.createElement('h2');
  title.textContent = p.country ? `${p.name}, ${p.country}` : p.name;
  title.style.margin = '0';
  const temp = document.createElement('div');
  temp.className = 'temp';
  temp.textContent = `${Math.round(c.temperature_2m)}${unit}`;
  const meta = document.createElement('small');
  meta.textContent = `${label} · Feels like ${Math.round(c.apparent_temperature)}${unit} · ` +
    `Humidity ${c.relative_humidity_2m}% · Wind ${Math.round(c.wind_speed_10m)} ${windUnit}`;
  left.append(title, temp, meta);
  const ic = document.createElement('div');
  ic.className = 'icon';
  ic.textContent = icon;
  cur.append(left, ic);

  const fc = $('forecast');
  fc.replaceChildren();
  data.daily.time.forEach((date, i) => {
    const day = document.createElement('div');
    day.className = 'day';
    const name = document.createElement('div');
    name.textContent = new Date(`${date}T00:00`).toLocaleDateString(undefined, { weekday: 'short' });
    const di = document.createElement('div');
    di.className = 'icon';
    di.textContent = describe(data.daily.weather_code[i])[1];
    const hi = document.createElement('div');
    hi.textContent = `${Math.round(data.daily.temperature_2m_max[i])}°`;
    const lo = document.createElement('div');
    lo.className = 'lo';
    lo.textContent = `${Math.round(data.daily.temperature_2m_min[i])}°`;
    day.append(name, di, hi, lo);
    fc.append(day);
  });
}

function setStatus(msg) { $('status').textContent = msg; }

function renderRecent() {
  const box = $('recent');
  box.replaceChildren();
  for (const p of prefs.recent) {
    const b = document.createElement('button');
    b.textContent = p.name;
    b.addEventListener('click', () => loadWeather(p));
    box.append(b);
  }
}

function remember(p) {
  prefs.recent = [p, ...prefs.recent.filter(r => r.name !== p.name)].slice(0, 5);
  savePrefs();
  renderRecent();
}

$('search').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) return;
  setStatus('Searching...');
  try {
    const p = await searchCity(q);
    remember(p);
    await loadWeather(p);
  } catch (err) {
    setStatus(err.message);
  }
});

$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) return setStatus('Geolocation is not supported.');
  setStatus('Finding your location...');
  navigator.geolocation.getCurrentPosition(
    pos => loadWeather({ name: 'My location', country: '', lat: pos.coords.latitude, lon: pos.coords.longitude }),
    () => setStatus('Location permission denied.')
  );
});

$('unit').addEventListener('click', () => {
  prefs.unit = prefs.unit === 'c' ? 'f' : 'c';
  $('unit').textContent = prefs.unit === 'c' ? '°C' : '°F';
  savePrefs();
  if (place) loadWeather(place);
});

$('unit').textContent = prefs.unit === 'c' ? '°C' : '°F';
renderRecent();
searchCity(prefs.recent[0]?.name || 'London').then(p => loadWeather(p)).catch(err => setStatus(err.message));
