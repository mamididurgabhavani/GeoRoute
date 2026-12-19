
import os
import requests

from flask import Flask, request, jsonify
from flask_cors import CORS

from geopy.geocoders import Nominatim
from geopy.exc import GeocoderTimedOut, GeocoderServiceError

from distance import calculate_distance
from database import create_table, save_history, get_history


# ---------------------------------
# INITIALIZE FLASK APPLICATION
# ---------------------------------

app = Flask(__name__)

CORS(app, origins=[
    "https://georoute-gamma.vercel.app"
])


# ---------------------------------
# LOCATION SEARCH SERVICE
# ---------------------------------

geolocator = Nominatim(
    user_agent="GeoRoute_Interactive_Navigation_App"
)


# ---------------------------------
# DATABASE INITIALIZATION
# ---------------------------------

create_table()


# ---------------------------------
# HOME API
# ---------------------------------

@app.route("/")
def home():

    return jsonify({
        "message": "Welcome to GeoRoute API",
        "status": "Backend running successfully",
        "version": "2.0"
    })


# ---------------------------------
# LOCATION SEARCH API
# ---------------------------------

@app.route("/api/search-location", methods=["GET"])
def search_location():

    city = request.args.get("q", "").strip()

    if not city:
        return jsonify({
            "status": "error",
            "message": "Please enter a location name"
        }), 400

    try:

        location = geolocator.geocode(
            city,
            exactly_one=True,
            timeout=10
        )

        if location is None:
            return jsonify({
                "status": "error",
                "message": "Location not found. Try another city name."
            }), 404

        return jsonify({
            "status": "success",
            "location": location.address,
            "latitude": location.latitude,
            "longitude": location.longitude
        })

    except (GeocoderTimedOut, GeocoderServiceError):

        return jsonify({
            "status": "error",
            "message": "Location service is temporarily unavailable"
        }), 503

    except Exception:

        app.logger.exception("Location search failed")

        return jsonify({
            "status": "error",
            "message": "Unable to search for this location"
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
            "status": "error",
            "message": "Missing required fields"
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

        # Calculate straight-line distance

        distance = calculate_distance(
            lat1,
            lon1,
            lat2,
            lon2
        )

        # Save calculation history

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
            "distance_type": "Straight-line distance",
            "status": "success"
        })

    except (ValueError, TypeError):

        return jsonify({
            "status": "error",
            "message": "Please provide valid location coordinates"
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
# ROAD ROUTING API - OSRM
# ---------------------------------

@app.route("/api/road-route", methods=["POST"])
def road_route():

    data = request.get_json(silent=True) or {}

    try:

        lat1 = float(data["lat1"])
        lon1 = float(data["lon1"])
        lat2 = float(data["lat2"])
        lon2 = float(data["lon2"])

        # Validate coordinates

        if not all(-90 <= lat <= 90 for lat in (lat1, lat2)):
            raise ValueError("Invalid latitude")

        if not all(-180 <= lon <= 180 for lon in (lon1, lon2)):
            raise ValueError("Invalid longitude")

        # OSRM routing API

        url = (
            "https://router.project-osrm.org/route/v1/driving/"
            f"{lon1},{lat1};{lon2},{lat2}"
        )

        response = requests.get(
            url,
            params={
                "overview": "full",
                "geometries": "geojson"
            },
            timeout=20
        )

        response.raise_for_status()

        result = response.json()

        if result.get("code") != "Ok" or not result.get("routes"):

            return jsonify({
                "status": "error",
                "message": "Road route not found"
            }), 404

        route = result["routes"][0]

        return jsonify({
            "status": "success",
            "distance_km": round(route["distance"] / 1000, 2),
            "duration_minutes": round(route["duration"] / 60, 2),
            "coordinates": route["geometry"]["coordinates"],
            "distance_type": "Road distance",
            "travel_mode": "driving"
        })

    except requests.RequestException:

        app.logger.exception("OSRM routing request failed")

        return jsonify({
            "status": "error",
            "message": "Routing service is unavailable"
        }), 502

    except (KeyError, TypeError, ValueError):

        return jsonify({
            "status": "error",
            "message": "Please provide valid location coordinates"
        }), 400


# ---------------------------------
# RUN APPLICATION
# ---------------------------------

if __name__ == "__main__":

    port = int(os.environ.get("PORT", 5000))

    app.run(
        host="0.0.0.0",
        port=port,
        debug=False
    )
