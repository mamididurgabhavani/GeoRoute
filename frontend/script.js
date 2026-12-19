
// ==========================================
// GEOROUTE - MAIN JAVASCRIPT
// ==========================================

const API_URL = "http://https://georoute-api.onrender.com/api";


// ==========================================
// LOCATION VARIABLES
// ==========================================

let sourceLocation = null;
let destinationLocation = null;

let comparisonSearchResult = null;
let comparisonDestinations = [];


// ==========================================
// MAP INITIALIZATION
// ==========================================

const map = L.map("map").setView(
    [20.5937, 78.9629],
    5
);

L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
    }
).addTo(map);


// Keep track of markers and lines separately
let mapMarkers = [];
let mapLines = [];


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function showMessage(message, isError = false) {

    const element = document.getElementById("message");

    element.textContent = message;

    element.style.color = isError
        ? "#f87171"
        : "#4ade80";
}


function showComparisonMessage(message, isError = false) {

    const element = document.getElementById(
        "comparisonMessage"
    );

    element.textContent = message;

    element.style.color = isError
        ? "#f87171"
        : "#4ade80";
}


function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, character => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];

    });

}


function clearMapLayers() {

    mapMarkers.forEach(marker => {
        map.removeLayer(marker);
    });

    mapLines.forEach(line => {
        map.removeLayer(line);
    });

    mapMarkers = [];
    mapLines = [];

}


// ==========================================
// LOCATION SEARCH
// ==========================================

async function searchLocation(city, type) {

    city = city.trim();

    if (!city) {

        showMessage(
            "Please enter a location name.",
            true
        );

        return;

    }

    showMessage("Searching location...");

    try {

        const response = await fetch(
            `${API_URL}/search-location?q=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Location search failed"
            );

        }

        const location = {

            name: data.location,

            latitude: Number(data.latitude),

            longitude: Number(data.longitude)

        };


        if (
            !Number.isFinite(location.latitude) ||
            !Number.isFinite(location.longitude)
        ) {

            throw new Error("Invalid geographical coordinates.");

        }


        if (type === "source") {

            sourceLocation = location;

            document.getElementById(
                "sourceInfo"
            ).textContent = `Selected: ${location.name}`;

        } else {

            destinationLocation = location;

            document.getElementById(
                "destinationInfo"
            ).textContent = `Selected: ${location.name}`;

        }

        showMessage(
            "Location found successfully!"
        );

    } catch (error) {

        if (type === "source") {

            sourceLocation = null;

            document.getElementById(
                "sourceInfo"
            ).textContent = "No location selected";

        } else {

            destinationLocation = null;

            document.getElementById(
                "destinationInfo"
            ).textContent = "No location selected";

        }

        showMessage(error.message, true);

    }

}


// ==========================================
// SOURCE LOCATION BUTTON
// ==========================================

document.getElementById("searchSource")
    .addEventListener("click", async function () {

        this.disabled = true;

        try {

            const city = document.getElementById(
                "source"
            ).value;

            await searchLocation(city, "source");

        } finally {

            this.disabled = false;

        }

    });


// ==========================================
// DESTINATION LOCATION BUTTON
// ==========================================

document.getElementById("searchDestination")
    .addEventListener("click", async function () {

        this.disabled = true;

        try {

            const city = document.getElementById(
                "destination"
            ).value;

            await searchLocation(city, "destination");

        } finally {

            this.disabled = false;

        }

    });


// Clear selected locations if user edits their input

document.getElementById("source")
    .addEventListener("input", () => {

        sourceLocation = null;

        document.getElementById(
            "sourceInfo"
        ).textContent = "Search again to select this location";

    });


document.getElementById("destination")
    .addEventListener("input", () => {

        destinationLocation = null;

        document.getElementById(
            "destinationInfo"
        ).textContent = "Search again to select this location";

    });


// ==========================================
// DISTANCE CALCULATION
// ==========================================

document.getElementById("calculateBtn")
    .addEventListener("click", calculateDistance);


async function calculateDistance() {

    if (!sourceLocation || !destinationLocation) {

        showMessage(
            "Please search and select both locations first.",
            true
        );

        return;

    }


    const button = document.getElementById(
        "calculateBtn"
    );

    button.disabled = true;

    button.textContent = "Calculating...";


    try {

        const response = await fetch(
            `${API_URL}/calculate`,
            {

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

            }
        );


        const data = await response.json();


        if (!response.ok) {

            throw new Error(
                data.error || "Distance calculation failed"
            );

        }


        // Display distance result

        document.getElementById(
            "resultCard"
        ).hidden = false;


        document.getElementById(
            "distanceResult"
        ).textContent = `${data.distance_km} KM`;


        document.getElementById(
            "routeResult"
        ).textContent =
            `${data.source} → ${data.destination}`;


        showMessage(
            "Distance calculated successfully!"
        );


        // Show locations on map

        displayLocations();


        // Refresh history

        await loadHistory();


    } catch (error) {

        showMessage(error.message, true);

    } finally {

        button.disabled = false;

        button.textContent = "Calculate Distance →";

    }

}


// ==========================================
// DISPLAY TWO LOCATIONS ON MAP
// ==========================================

function displayLocations() {

    clearMapLayers();


    const sourceCoordinates = [

        sourceLocation.latitude,

        sourceLocation.longitude

    ];


    const destinationCoordinates = [

        destinationLocation.latitude,

        destinationLocation.longitude

    ];


    const sourceMarker = L.marker(sourceCoordinates)
        .addTo(map)
        .bindPopup(
            `<b>Source</b><br>${escapeHTML(sourceLocation.name)}`
        );


    const destinationMarker = L.marker(destinationCoordinates)
        .addTo(map)
        .bindPopup(
            `<b>Destination</b><br>${escapeHTML(destinationLocation.name)}`
        );


    mapMarkers.push(sourceMarker);
    mapMarkers.push(destinationMarker);


    const routeLine = L.polyline(
        [
            sourceCoordinates,
            destinationCoordinates
        ],
        {

            color: "#38bdf8",

            weight: 4,

            dashArray: "8, 8"

        }
    ).addTo(map);


    mapLines.push(routeLine);


    map.fitBounds(
        routeLine.getBounds(),
        {
            padding: [40, 40]
        }
    );

}


// ==========================================
// COMPARISON - SEARCH DESTINATION
// ==========================================

document.getElementById("searchCompareDestination")
    .addEventListener("click", searchComparisonLocation);


async function searchComparisonLocation() {

    const input = document.getElementById(
        "compareDestination"
    );

    const city = input.value.trim();

    if (!city) {

        showComparisonMessage(
            "Please enter a destination.",
            true
        );

        return;

    }


    const button = document.getElementById(
        "searchCompareDestination"
    );

    button.disabled = true;

    button.textContent = "Searching...";


    try {

        const response = await fetch(
            `${API_URL}/search-location?q=${encodeURIComponent(city)}`
        );

        const data = await response.json();


        if (!response.ok) {

            throw new Error(
                data.error || "Location not found"
            );

        }


        comparisonSearchResult = {

            name: data.location,

            latitude: Number(data.latitude),

            longitude: Number(data.longitude)

        };


        document.getElementById(
            "compareLocationInfo"
        ).textContent = `Found: ${data.location}`;


        showComparisonMessage(
            "Destination found. Click Add Destination."
        );


    } catch (error) {

        comparisonSearchResult = null;

        document.getElementById(
            "compareLocationInfo"
        ).textContent = "No destination selected";

        showComparisonMessage(
            error.message,
            true
        );

    } finally {

        button.disabled = false;

        button.textContent = "Search Destination";

    }

}


// ==========================================
// ADD DESTINATION
// ==========================================

document.getElementById("addDestinationBtn")
    .addEventListener("click", addDestination);


function addDestination() {

    if (!sourceLocation) {

        showComparisonMessage(
            "First select a starting location in the Distance Calculator.",
            true
        );

        return;

    }


    if (!comparisonSearchResult) {

        showComparisonMessage(
            "Search a destination before adding it.",
            true
        );

        return;

    }


    const duplicate = comparisonDestinations.some(
        item =>

            item.latitude === comparisonSearchResult.latitude &&

            item.longitude === comparisonSearchResult.longitude

    );


    if (duplicate) {

        showComparisonMessage(
            "This destination is already added.",
            true
        );

        return;

    }


    if (comparisonDestinations.length >= 10) {

        showComparisonMessage(
            "Maximum 10 destinations allowed.",
            true
        );

        return;

    }


    if (
        comparisonSearchResult.latitude === sourceLocation.latitude &&
        comparisonSearchResult.longitude === sourceLocation.longitude
    ) {

        showComparisonMessage(
            "Starting location cannot be added as a destination.",
            true
        );

        return;

    }


    comparisonDestinations.push(
        comparisonSearchResult
    );


    comparisonSearchResult = null;


    document.getElementById(
        "compareDestination"
    ).value = "";


    document.getElementById(
        "compareLocationInfo"
    ).textContent = "No destination selected";


    updateDestinationList();


    showComparisonMessage(
        "Destination added successfully!"
    );

}


// ==========================================
// DISPLAY DESTINATION LIST
// ==========================================

function updateDestinationList() {

    const list = document.getElementById(
        "destinationList"
    );

    list.innerHTML = "";


    if (comparisonDestinations.length === 0) {

        list.textContent = "No destinations added yet.";

        return;

    }


    comparisonDestinations.forEach(
        (destination, index) => {

            const item = document.createElement("div");

            item.className = "destination-item";


            const name = document.createElement("span");

            name.textContent = destination.name;


            const removeButton = document.createElement("button");

            removeButton.className = "remove-destination";

            removeButton.textContent = "×";

            removeButton.setAttribute(
                "aria-label",
                `Remove ${destination.name}`
            );


            removeButton.addEventListener(
                "click",
                () => {

                    comparisonDestinations.splice(
                        index,
                        1
                    );

                    updateDestinationList();

                    document.getElementById(
                        "comparisonResults"
                    ).hidden = true;

                    showComparisonMessage(
                        "Destination removed. Compare again to update results."
                    );

                }
            );


            item.appendChild(name);

            item.appendChild(removeButton);

            list.appendChild(item);

        }
    );

}


// ==========================================
// COMPARE DESTINATIONS
// ==========================================

document.getElementById("compareBtn")
    .addEventListener("click", compareDestinations);


async function compareDestinations() {

    if (!sourceLocation) {

        showComparisonMessage(
            "Please select a starting location first.",
            true
        );

        return;

    }


    if (comparisonDestinations.length === 0) {

        showComparisonMessage(
            "Please add at least one destination.",
            true
        );

        return;

    }


    const button = document.getElementById(
        "compareBtn"
    );

    button.disabled = true;

    button.textContent = "Comparing destinations...";


    try {

        const results = [];


        // Calculate distance for each destination

        for (
            const destination of comparisonDestinations
        ) {

            const response = await fetch(
                `${API_URL}/calculate`,
                {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({

                        source: sourceLocation.name,

                        destination: destination.name,

                        lat1: sourceLocation.latitude,

                        lon1: sourceLocation.longitude,

                        lat2: destination.latitude,

                        lon2: destination.longitude

                    })

                }
            );


            const data = await response.json();


            if (!response.ok) {

                throw new Error(
                    data.error || "Distance calculation failed"
                );

            }


            results.push({

                name: destination.name,

                distance: data.distance_km,

                latitude: destination.latitude,

                longitude: destination.longitude

            });

        }


        // Sort shortest distance first

        results.sort(
            (a, b) => a.distance - b.distance
        );


        // Display table

        displayComparisonResults(results);


        // Display map

        displayComparisonMap(results);


        // Refresh history

        await loadHistory();


        showComparisonMessage(
            "Destination comparison completed successfully!"
        );


    } catch (error) {

        showComparisonMessage(
            error.message,
            true
        );

    } finally {

        button.disabled = false;

        button.textContent = "Compare All Destinations";

    }

}


// ==========================================
// DISPLAY COMPARISON TABLE
// ==========================================

function displayComparisonResults(results) {

    const table = document.getElementById(
        "comparisonTable"
    );

    table.innerHTML = "";


    results.forEach((item, index) => {

        const row = document.createElement("tr");


        const rank = document.createElement("td");

        rank.textContent = index + 1;


        const name = document.createElement("td");

        name.textContent = item.name;


        const distance = document.createElement("td");

        distance.textContent = `${item.distance} km`;


        row.appendChild(rank);

        row.appendChild(name);

        row.appendChild(distance);


        table.appendChild(row);

    });


    document.getElementById(
        "comparisonResults"
    ).hidden = false;

}


// ==========================================
// DISPLAY MULTIPLE DESTINATIONS ON MAP
// ==========================================

function displayComparisonMap(results) {

    clearMapLayers();


    const sourceCoordinates = [

        sourceLocation.latitude,

        sourceLocation.longitude

    ];


    const sourceMarker = L.marker(sourceCoordinates)
        .addTo(map)
        .bindPopup(
            `<b>Starting Location</b><br>${escapeHTML(sourceLocation.name)}`
        );


    mapMarkers.push(sourceMarker);


    const allCoordinates = [
        sourceCoordinates
    ];


    results.forEach(destination => {

        const coordinates = [

            destination.latitude,

            destination.longitude

        ];


        allCoordinates.push(coordinates);


        const marker = L.marker(coordinates)
            .addTo(map)
            .bindPopup(

                `<b>${escapeHTML(destination.name)}</b><br>` +

                `Distance: ${destination.distance} km`

            );


        mapMarkers.push(marker);


        const line = L.polyline(

            [
                sourceCoordinates,
                coordinates
            ],

            {

                color: "#38bdf8",

                weight: 3,

                dashArray: "7, 7"

            }

        ).addTo(map);


        mapLines.push(line);

    });


    map.fitBounds(
        allCoordinates,
        {
            padding: [40, 40]
        }
    );

}


// ==========================================
// CALCULATION HISTORY
// ==========================================

async function loadHistory() {

    try {

        const response = await fetch(
            `${API_URL}/history`
        );


        if (!response.ok) {

            throw new Error(
                "Unable to load history"
            );

        }


        const records = await response.json();


        const table = document.getElementById(
            "historyTable"
        );

        table.innerHTML = "";


        if (!records.length) {

            const row = document.createElement("tr");

            const cell = document.createElement("td");

            cell.colSpan = 5;

            cell.textContent = "No calculations yet.";

            row.appendChild(cell);

            table.appendChild(row);

        } else {

            records.forEach(record => {

                const row = document.createElement("tr");


                const values = [

                    record.id,

                    record.source,

                    record.destination,

                    `${record.distance_km} km`,

                    record.created_at

                ];


                values.forEach(value => {

                    const cell = document.createElement("td");

                    cell.textContent = value;

                    row.appendChild(cell);

                });


                table.appendChild(row);

            });

        }


        // Update dashboard statistics

        document.getElementById(
            "totalCalculations"
        ).textContent = records.length;


        document.getElementById(
            "lastDistance"
        ).textContent = records.length

            ? `${records[0].distance_km} km`

            : "--";


    } catch (error) {

        console.error(
            "History error:",
            error
        );


        document.getElementById(
            "historyTable"
        ).innerHTML = "";


        const row = document.createElement("tr");

        const cell = document.createElement("td");

        cell.colSpan = 5;

        cell.textContent = "Unable to load history.";

        row.appendChild(cell);

        document.getElementById(
            "historyTable"
        ).appendChild(row);

    }

}


// ==========================================
// REFRESH HISTORY
// ==========================================

document.getElementById("refreshHistory")
    .addEventListener("click", loadHistory);


// ==========================================
// RESET MAP
// ==========================================

document.getElementById("resetMap")
    .addEventListener("click", () => {

        clearMapLayers();

        map.setView(
            [20.5937, 78.9629],
            5
        );

        showMessage(
            "Map reset successfully."
        );

    });


// ==========================================
// SIDEBAR NAVIGATION
// ==========================================

document.querySelectorAll(".nav-link")
    .forEach(link => {

        link.addEventListener("click", () => {

            document.querySelectorAll(".nav-link")
                .forEach(item => {

                    item.classList.remove("active");

                });


            link.classList.add("active");

        });

    });


// ==========================================
// INITIALIZE APPLICATION
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    loadHistory();

    // Fix Leaflet sizing after the page loads
    setTimeout(() => {

        map.invalidateSize();

    }, 200);

});
