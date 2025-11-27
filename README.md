# Weather Poster
This is a p5.js sketch that visualizes weather data as a poster.

## Setup
1. The project is located in `weather-poster`.
2. It uses `p5.js` and requires a local server to load the font file correctly due to browser security restrictions (CORS).

## How to Run
You can run this using a simple Python HTTP server:

1. Open a terminal.
2. Navigate to the project directory:
   ```bash
   cd /Users/cswift/.gemini/antigravity/scratch/weather-poster
   ```
3. Start the server:
   ```bash
   python3 -m http.server
   ```
4. Open your browser and go to `http://localhost:8000`.

## Features
- **Geolocation**: Automatically detects your location (requires permission).
- **City Search**: Search for any city to see its weather.
- **Weather Visualization**:
  - **Color**: Changes based on temperature (Violet -> Red).
  - **Gradient**: Animates based on temperature trend (warming/cooling).
  - **Wind**: Distorts the text based on wind speed and direction.
- **Preset Locations**: Use Left/Right arrow keys to cycle through preset locations.

## Credits
- Font: [Staatliches](https://fonts.google.com/specimen/Staatliches) (OFL)
- Weather Data: [Open-Meteo](https://open-meteo.com/)
- Geocoding: [Nominatim (OpenStreetMap)](https://nominatim.org/)
