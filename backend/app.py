import requests
from flask import Flask, request, jsonify
from flask_cors import CORS

from geopy.geocoders import Nominatim
from geopy.exc import GeocoderTimedOut, GeocoderServiceError

from distance import calculate_distance
from database import create_table, save_history, get_history


# Initialize Flask application
app = Flask(__name__)
CORS(app, origins=[
    "https:"https://georoute-gamma.vercel.app/
])


# Initialize location search service
geolocator = Nominatim(
    user_agent="GeoRoute_Interactive_Navigation_App"
)


# Create database table
create_table()


# ---------------------------------
# HOME API
# ---------------------------------

@app.route("/")
def home():

    return jsonify({
        "message": "Welcome to GeoRoute API",
        "status": "Backend running successfully",
        "version": "1.0"
    })


# ---------------------------------
# LOCATION SEARCH API
# ---------------------------------

@app.route("/api/search-location", methods=["GET"])
def search_location():

    city = request.args.get("q", "").strip()

    if not city:
        return jsonify({
            "error": "Please enter a location name"
        }), 400

    try:

        location = geolocator.geocode(
            city,
            exactly_one=True,
            timeout=10
        )

        if location is None:
            return jsonify({
                "error": "Location not found. Try another city name."
            }), 404

        return jsonify({
            "status": "success",
            "location": location.address,
            "latitude": location.latitude,
            "longitude": location.longitude
        })

    except (GeocoderTimedOut, GeocoderServiceError):

        return jsonify({
            "error": "Location service is temporarily unavailable"
        }), 503

    except Exception:

        return jsonify({
            "error": "Unable to search for this location"
        }), 500


# ---------------------------------
# DISTANCE CALCULATION API
# ---------------------------------

@app.route("/api/calculate", methods=["POST"])
def calculate():

    data = request.get_json(silent=True) or {}

    required_fields = [
        "source",
        "destination",
        "lat1",
        "lon1",
        "lat2",
        "lon2"
    ]

    if not all(field in data for field in required_fields):

        return jsonify({
            "error": "Missing required fields"
        }), 400

    try:

        source = str(data["source"]).strip()
        destination = str(data["destination"]).strip()

        if not source or not destination:
            raise ValueError("Location names cannot be empty")

        lat1 = float(data["lat1"])
        lon1 = float(data["lon1"])
        lat2 = float(data["lat2"])
        lon2 = float(data["lon2"])

        # Validate geographical coordinates
        if not all(-90 <= lat <= 90 for lat in (lat1, lat2)):
            raise ValueError("Invalid latitude")

        if not all(-180 <= lon <= 180 for lon in (lon1, lon2)):
            raise ValueError("Invalid longitude")

        # Calculate distance
        distance = calculate_distance(
            lat1,
            lon1,
            lat2,
            lon2
        )

        # Save calculation to database
        save_history(
            source,
            destination,
            distance
        )

        return jsonify({
            "source": source,
            "destination": destination,
            "distance_km": distance,
            "unit": "km",
            "status": "success"
        })

    except (ValueError, TypeError):

        return jsonify({
            "error": "Please provide valid location coordinates"
        }), 400


# ---------------------------------
# CALCULATION HISTORY API
# ---------------------------------

@app.route("/api/history", methods=["GET"])
def history():

    records = get_history()

    result = []

    for record in records:

        result.append({
            "id": record[0],
            "source": record[1],
            "destination": record[2],
            "distance_km": record[3],
            "created_at": record[4]
        })

    return jsonify({
        "status": "success",
        "total_records": len(result),
        "history": result
    })


# ---------------------------------
# RUN APPLICATION
# ---------------------------------

import os

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)

@app.route("/api/road-route", methods=["POST"])
def road_route():
    try:
        data = request.get_json()

        lat1 = float(data["lat1"])
        lon1 = float(data["lon1"])
        lat2 = float(data["lat2"])
        lon2 = float(data["lon2"])

        url = (
            f"https://router.project-osrm.org/route/v1/driving/"
            f"{lon1},{lat1};{lon2},{lat2}"
        )

        response = requests.get(
            url,
            params={"overview": "full", "geometries": "geojson"},
            timeout=20
        )
        response.raise_for_status()

        result = response.json()

        if result["code"] != "Ok" or not result["routes"]:
            return jsonify({
                "status": "error",
                "message": "Road route not found"
            }), 404

        route = result["routes"][0]

        return jsonify({
            "status": "success",
            "distance_km": round(route["distance"] / 1000, 2),
            "duration_minutes": round(route["duration"] / 60, 2),
            "coordinates": route["geometry"]["coordinates"]
        })

    except requests.RequestException:
        return jsonify({
            "status": "error",
            "message": "Routing service is unavailable"
        }), 502

    except (KeyError, TypeError, ValueError):
        return jsonify({
            "status": "error",
            "message": "Invalid location coordinates"
        }), 400
