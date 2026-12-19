
// ============================================
// GEOROUTE - FRONTEND JAVASCRIPT
// ============================================

// Change this URL to your Render backend URL
// after deployment. Keep localhost for local testing.
const API_URL = "http://127.0.0.1:5000/api";


// ============================================
// GLOBAL VARIABLES
// ============================================

let sourceLocation = null;
let destinationLocation = null;

let comparisonDestinations = [];

let map;
let mapMarkers = [];
let mapLines = [];


// ============================================
// INITIALIZE MAP
// ============================================

function initializeMap() {

    map = L.map("map").setView([20.5937, 78.9629], 5);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);

}


// ============================================
// MESSAGE FUNCTION
// ============================================

function showMessage(elementId, message, type = "success") {

    const element = document.getElementById(elementId);

    element.textContent = message;

    element.className =
        type === "error" ? "error-message" : "success-message";
}


// ============================================
// LOCATION SEARCH
// ============================================

async function searchLocation(locationName) {

    if (!locationName.trim()) {
        throw new Error("Please enter a location.");
    }

    const response = await fetch(
        `${API_URL}/search-location?q=${encodeURIComponent(locationName)}`
    );

    const data = await response.json();

    if (!response.ok || data.status !== "success") {
        throw new Error(data.message || "Location not found.");
    }

    const latitude = Number(data.latitude);
    const longitude = Number(data.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        throw new Error("Invalid coordinates received from the server.");
    }

    return {
        name: data.location || locationName,
        latitude: latitude,
        longitude: longitude
    };

}


// ============================================
// SEARCH SOURCE
// ============================================

async function handleSourceSearch() {

    const input = document.getElementById("source");
    const button = document.getElementById("searchSource");

    try {

        button.disabled = true;

        showMessage(
            "sourceMessage",
            "Searching source location...",
            "success"
        );

        sourceLocation = await searchLocation(input.value);

        input.value = sourceLocation.name;

        showMessage(
            "sourceMessage",
            `Selected: ${sourceLocation.name}`,
            "success"
        );

        addLocationMarker(sourceLocation, "Source");

    } catch (error) {

        sourceLocation = null;

        showMessage("sourceMessage", error.message, "error");

    } finally {

        button.disabled = false;

    }

}


// ============================================
// SEARCH DESTINATION
// ============================================

async function handleDestinationSearch() {

    const input = document.getElementById("destination");
    const button = document.getElementById("searchDestination");

    try {

        button.disabled = true;

        showMessage(
            "destinationMessage",
            "Searching destination...",
            "success"
        );

        destinationLocation = await searchLocation(input.value);

        input.value = destinationLocation.name;

        showMessage(
            "destinationMessage",
            `Selected: ${destinationLocation.name}`,
            "success"
        );

        addLocationMarker(destinationLocation, "Destination");

    } catch (error) {

        destinationLocation = null;

        showMessage("destinationMessage", error.message, "error");

    } finally {

        button.disabled = false;

    }

}


// ============================================
// MAP MARKER
// ============================================

function addLocationMarker(location, label) {

    if (!location || !map) return;

    const marker = L.marker([
        location.latitude,
        location.longitude
    ]).addTo(map);

    marker.bindPopup(
        `<strong>${label}</strong><br>${location.name}`
    );

    mapMarkers.push(marker);

    map.setView([
        location.latitude,
        location.longitude
    ], 7);

}


// ============================================
// CLEAR MAP LAYERS
// ============================================

function clearMapLayers() {

    mapMarkers.forEach(marker => map.removeLayer(marker));

    mapLines.forEach(line => map.removeLayer(line));

    mapMarkers = [];
    mapLines = [];

}


// ============================================
// CALCULATE DISTANCE
// ============================================

async function calculateDistance() {

    if (!sourceLocation || !destinationLocation) {

        showMessage(
            "message",
            "Please search and select both locations.",
            "error"
        );

        return;
    }

    const button = document.getElementById("calculateBtn");

    try {

        button.disabled = true;
        button.textContent = "Calculating...";

        showMessage("message", "Calculating distance...", "success");

        const response = await fetch(`${API_URL}/calculate`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                source: sourceLocation.name,

                destination: destinationLocation.name,

                lat1: sourceLocation.latitude,

                lon1: sourceLocation.longitude,

                lat2: destinationLocation.latitude,

                lon2: destinationLocation.longitude

            })

        });

        const data = await response.json();

        if (!response.ok || data.status !== "success") {
            throw new Error(data.message || "Distance calculation failed.");
        }

        const distance = Number(data.distance_km);

        if (!Number.isFinite(distance)) {
            throw new Error("Invalid distance received from backend.");
        }

        document.getElementById("resultCard").hidden = false;

        document.getElementById("distanceResult").textContent =
            `${distance.toFixed(2)} KM`;

        document.getElementById("routeResult").textContent =
            `${sourceLocation.name} → ${destinationLocation.name}`;

        showMessage(
            "message",
            "Distance calculated successfully!",
            "success"
        );

        drawStraightRoute(sourceLocation, destinationLocation);

        document.getElementById("lastDistance").textContent =
            `${distance.toFixed(2)} km`;

        await loadHistory();

    } catch (error) {

        showMessage("message", error.message, "error");

    } finally {

        button.disabled = false;
        button.textContent = "Calculate Distance";

    }

}


// ============================================
// DRAW STRAIGHT DISTANCE ROUTE
// ============================================

function drawStraightRoute(source, destination) {

    clearMapLayers();

    const sourceMarker = L.marker([
        source.latitude,
        source.longitude
    ]).addTo(map).bindPopup(`Source: ${source.name}`);

    const destinationMarker = L.marker([
        destination.latitude,
        destination.longitude
    ]).addTo(map).bindPopup(`Destination: ${destination.name}`);

    mapMarkers.push(sourceMarker, destinationMarker);

    const line = L.polyline([

        [source.latitude, source.longitude],

        [destination.latitude, destination.longitude]

    ], {

        color: "#60a5fa",
        weight: 4,
        dashArray: "8, 8"

    }).addTo(map);

    mapLines.push(line);

    map.fitBounds(line.getBounds(), {
        padding: [40, 40]
    });

}


// ============================================
// ACTUAL ROAD ROUTE - OSRM
// ============================================

async function getRoadRoute() {

    if (!sourceLocation || !destinationLocation) {

        showMessage(
            "roadMessage",
            "Please search and select both locations first.",
            "error"
        );

        return;
    }

    const button = document.getElementById("roadRouteBtn");

    try {

        button.disabled = true;
        button.textContent = "Finding Road Route...";

        showMessage(
            "roadMessage",
            "Finding the actual driving route...",
            "success"
        );

        const response = await fetch(`${API_URL}/road-route`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                lat1: sourceLocation.latitude,

                lon1: sourceLocation.longitude,

                lat2: destinationLocation.latitude,

                lon2: destinationLocation.longitude

            })

        });

        const data = await response.json();

        if (!response.ok || data.status !== "success") {
            throw new Error(data.message || "Unable to find road route.");
        }

        document.getElementById("roadDistance").textContent =
            `${Number(data.distance_km).toFixed(2)} km`;

        document.getElementById("roadDuration").textContent =
            `${Math.round(data.duration_minutes)} minutes`;

        showMessage(
            "roadMessage",
            "Road route found successfully!",
            "success"
        );

        clearMapLayers();

        const sourceMarker = L.marker([
            sourceLocation.latitude,
            sourceLocation.longitude
        ]).addTo(map);

        sourceMarker.bindPopup(`Source: ${sourceLocation.name}`);

        const destinationMarker = L.marker([
            destinationLocation.latitude,
            destinationLocation.longitude
        ]).addTo(map);

        destinationMarker.bindPopup(
            `Destination: ${destinationLocation.name}`
        );

        mapMarkers.push(sourceMarker, destinationMarker);

        // OSRM GeoJSON coordinates are [longitude, latitude].
        // Leaflet requires [latitude, longitude].

        const routeCoordinates = data.coordinates.map(
            coordinate => [coordinate[1], coordinate[0]]
        );

        const roadLine = L.polyline(routeCoordinates, {

            color: "#22c55e",
            weight: 5,
            opacity: 0.9

        }).addTo(map);

        mapLines.push(roadLine);

        map.fitBounds(roadLine.getBounds(), {
            padding: [40, 40]
        });

    } catch (error) {

        console.error("Road routing error:", error);

        showMessage("roadMessage", error.message, "error");

    } finally {

        button.disabled = false;
        button.textContent = "Find Actual Road Route";

    }

}


// ============================================
// HAVERSINE CALCULATION FOR COMPARISON
// ============================================

function calculateHaversine(source, destination) {

    const earthRadius = 6371;

    const toRadians = degrees => degrees * Math.PI / 180;

    const lat1 = toRadians(source.latitude);
    const lat2 = toRadians(destination.latitude);

    const deltaLat = toRadians(
        destination.latitude - source.latitude
    );

    const deltaLon = toRadians(
        destination.longitude - source.longitude
    );

    const a =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(deltaLon / 2) ** 2;

    const c = 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );

    return earthRadius * c;

}


// ============================================
// ADD COMPARISON DESTINATION
// ============================================

async function addComparisonDestination() {

    const input = document.getElementById("compareDestination");

    const button = document.getElementById("addDestinationBtn");

    if (!sourceLocation) {

        showMessage(
            "comparisonMessage",
            "Please select a source location in the calculator first.",
            "error"
        );

        return;
    }

    if (!input.value.trim()) {

        showMessage(
            "comparisonMessage",
            "Please enter a destination.",
            "error"
        );

        return;
    }

    if (comparisonDestinations.length >= 10) {

        showMessage(
            "comparisonMessage",
            "You can add a maximum of 10 destinations.",
            "error"
        );

        return;
    }

    try {

        button.disabled = true;

        showMessage(
            "comparisonMessage",
            "Searching destination...",
            "success"
        );

        const location = await searchLocation(input.value);

        const alreadyExists = comparisonDestinations.some(
            item =>
                item.name.toLowerCase() === location.name.toLowerCase()
        );

        if (alreadyExists) {
            throw new Error("This destination has already been added.");
        }

        comparisonDestinations.push(location);

        input.value = "";

        renderDestinationList();

        showMessage(
            "comparisonMessage",
            "Destination added successfully!",
            "success"
        );

    } catch (error) {

        showMessage(
            "comparisonMessage",
            error.message,
            "error"
        );

    } finally {

        button.disabled = false;

    }

}


// ============================================
// DISPLAY COMPARISON DESTINATIONS
// ============================================

function renderDestinationList() {

    const container = document.getElementById("destinationList");

    container.innerHTML = "";

    if (comparisonDestinations.length === 0) {

        container.textContent = "No destinations added yet.";

        return;
    }

    comparisonDestinations.forEach((location, index) => {

        const item = document.createElement("div");

        item.className = "destination-item";

        const name = document.createElement("span");
        name.textContent = location.name;

        const removeButton = document.createElement("button");

        removeButton.className = "remove-destination";
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.title = "Remove destination";

        removeButton.addEventListener("click", () => {

            comparisonDestinations.splice(index, 1);

            renderDestinationList();

        });

        item.appendChild(name);
        item.appendChild(removeButton);

        container.appendChild(item);

    });

}


// ============================================
// COMPARE DESTINATIONS
// ============================================

function compareDestinations() {

    if (!sourceLocation) {

        showMessage(
            "comparisonMessage",
            "Please select a source location first.",
            "error"
        );

        return;
    }

    if (comparisonDestinations.length === 0) {

        showMessage(
            "comparisonMessage",
            "Please add at least one destination.",
            "error"
        );

        return;
    }

    const results = comparisonDestinations.map(destination => {

        return {

            name: destination.name,

            distance: calculateHaversine(
                sourceLocation,
                destination
            )

        };

    });

    results.sort((a, b) => a.distance - b.distance);

    const table = document.getElementById("comparisonTable");

    table.innerHTML = "";

    results.forEach(result => {

        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        nameCell.textContent = result.name;

        const distanceCell = document.createElement("td");
        distanceCell.textContent = `${result.distance.toFixed(2)} km`;

        row.appendChild(nameCell);
        row.appendChild(distanceCell);

        table.appendChild(row);

    });

    showMessage(
        "comparisonMessage",
        `Compared ${results.length} destinations successfully.`,
        "success"
    );

}


// ============================================
// LOAD CALCULATION HISTORY
// ============================================

async function loadHistory() {

    const table = document.getElementById("historyTable");

    try {

        const response = await fetch(`${API_URL}/history`);

        const data = await response.json();

        if (!response.ok || data.status !== "success") {
            throw new Error(data.message || "Unable to load history.");
        }

        const history = Array.isArray(data)
            ? data
            : (data.history || []);

        table.innerHTML = "";

        document.getElementById("totalCalculations").textContent =
            data.total_records ?? history.length;

        if (history.length === 0) {

            table.innerHTML = `
                <tr>
                    <td colspan="4">No calculation history available.</td>
                </tr>
            `;

            return;
        }

        history.forEach((record, index) => {

            const row = document.createElement("tr");

            const idCell = document.createElement("td");
            idCell.textContent = record.id ?? index + 1;

            const sourceCell = document.createElement("td");
            sourceCell.textContent = record.source ?? "--";

            const destinationCell = document.createElement("td");
            destinationCell.textContent = record.destination ?? "--";

            const distanceCell = document.createElement("td");

            const distance = Number(
                record.distance_km ?? record.distance
            );

            distanceCell.textContent = Number.isFinite(distance)
                ? `${distance.toFixed(2)} km`
                : "--";

            row.appendChild(idCell);
            row.appendChild(sourceCell);
            row.appendChild(destinationCell);
            row.appendChild(distanceCell);

            table.appendChild(row);

        });

    } catch (error) {

        console.error("History error:", error);

        table.innerHTML = `
            <tr>
                <td colspan="4">Unable to load calculation history.</td>
            </tr>
        `;

    }

}


// ============================================
// RESET MAP
// ============================================

function resetMap() {

    clearMapLayers();

    map.setView([20.5937, 78.9629], 5);

}


// ============================================
// NAVIGATION ACTIVE LINK
// ============================================

function setupNavigation() {

    const links = document.querySelectorAll(".nav-link");

    links.forEach(link => {

        link.addEventListener("click", () => {

            links.forEach(item => item.classList.remove("active"));

            link.classList.add("active");

        });

    });

}


// ============================================
// EVENT LISTENERS
// ============================================

document.addEventListener("DOMContentLoaded", () => {

    initializeMap();

    setupNavigation();

    document.getElementById("searchSource")
        .addEventListener("click", handleSourceSearch);

    document.getElementById("searchDestination")
        .addEventListener("click", handleDestinationSearch);

    document.getElementById("calculateBtn")
        .addEventListener("click", calculateDistance);

    document.getElementById("roadRouteBtn")
        .addEventListener("click", getRoadRoute);

    document.getElementById("addDestinationBtn")
        .addEventListener("click", addComparisonDestination);

    document.getElementById("compareBtn")
        .addEventListener("click", compareDestinations);

    document.getElementById("refreshHistory")
        .addEventListener("click", loadHistory);

    document.getElementById("resetMap")
        .addEventListener("click", resetMap);

    loadHistory();

});
