# Weather Dashboard

A responsive weather app that shows current conditions and a 7-day forecast for any city. Built with vanilla JavaScript and the free [Open-Meteo](https://open-meteo.com/) API (no API key needed).

## Features
- City search through the Open-Meteo geocoding API
- "Use my location" via the Geolocation API
- Current temperature, feels-like, humidity and wind
- 7-day forecast
- °C / °F toggle that re-fetches in the chosen units
- Recent searches and unit preference saved in `localStorage`
- Dark mode via `prefers-color-scheme`

## Run it
Open `index.html`, or serve the folder with `npx serve .`.

## Engineering notes
- `fetch` wrapped with a 10s `AbortController` timeout and clear error messages
- A request counter discards stale responses, so quick successive searches cannot overwrite each other
- Safe DOM rendering with `textContent`, no `innerHTML`
- Handles empty results, network failures and denied geolocation

## Ideas to extend
- Hourly chart, air quality, a PWA manifest for offline support
- Unit tests for the weather-code mapping

## License
MIT
