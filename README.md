# GeoRoute
GeoRoute is an interactive web application that allows users to select geographical locations, calculate the distance between them and visualize their locations on a world map.
# GeoRoute – Interactive Earth Navigation System

GeoRoute is a full-stack geospatial web application that allows users to search locations, calculate distances between cities, compare multiple destinations, and visualize locations on an interactive map.

## Features

- **Location Search:** Search for cities and retrieve geographical coordinates.
- **Distance Calculator:** Calculate distances using the Haversine formula.
- **Interactive Map:** Visualize selected locations using Leaflet and OpenStreetMap.
- **Destination Comparison:** Compare multiple destinations and rank them by distance.
- **Calculation History:** Store and view previous distance calculations.
- **Responsive Dashboard:** Access the application through a user-friendly interface.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript, Bootstrap |
| Maps | Leaflet, OpenStreetMap |
| Backend | Python, Flask |
| Location Search | Geopy, Nominatim |
| Database | SQLite |
| Deployment | Render, Netlify |
| Version Control | Git, GitHub |

## How It Works

1. User searches for a source and destination.
2. The application retrieves their latitude and longitude.
3. The Flask backend calculates the geographical distance using the Haversine formula.
4. Leaflet displays both locations on an interactive map.
5. The application saves calculation records in SQLite.

## Installation and Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/mamididurgabhavani/GeoRoute.git
cd GeoRoute
```

### 2. Install backend dependencies

```bash
cd backend
python -m venv venv
```

Activate the environment on Windows:

```powershell
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. Start the backend

```bash
python app.py
```

### 4. Start the frontend

Open another terminal:

```bash
cd frontend
python -m http.server 5500
```

Open `http://127.0.0.1:5500` in your browser.

Configure the frontend API URL to point to your local Flask backend when running locally.

## Deployment

- Backend: Render
- Frontend: Netlify

## Project Repository

https://github.com/mamididurgabhavani/GeoRoute

## Future Enhancements

- Actual road-based route directions.
- Estimated travel time.
- Multiple transport modes.
- Distance visualization and analytics.
- Persistent cloud database.

## Author

Mamidi Durga Bhavani

B.Tech – Computer Science and Engineering (Cybersecurity)
