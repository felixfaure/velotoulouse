import { useCallback, useEffect, useMemo, useState } from "react";
import {
    MapContainer,
    TileLayer,
    Marker,
    Popup,
    CircleMarker,
    useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const emptyIcon = new L.Icon({
    iconUrl:
        "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-grey.png",
    iconRetinaUrl:
        "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-grey.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
});

const fullIcon = new L.Icon({
    iconUrl:
        "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png",
    iconRetinaUrl:
        "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
});

const defaultIcon = new L.Icon({
    iconUrl:
        "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png",
    iconRetinaUrl:
        "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
});

// Helper component to expose the Leaflet map instance reliably
function MapBinder({ onReady }) {
    const map = useMap();
    useEffect(() => {
        if (map && onReady) onReady(map);
    }, [map, onReady]);
    return null;
}

const TOULOUSE_CENTER = [43.6045, 1.444];

// Compute occupancy percentage helper (0..1)
function getOccupancyPct(s) {
    const total =
        (s?.bike_stands ?? 0) ||
        (s?.available_bikes ?? 0) + (s?.available_bike_stands ?? 0);
    if (!total) return 0;
    const bikes =
        s?.available_bikes ??
        Math.max(total - (s?.available_bike_stands ?? 0), 0);
    return Math.max(0, Math.min(1, bikes / total));
}

export default function StationsMap() {
    const [stations, setStations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [userPos, setUserPos] = useState(null);
    const [hasAutoCentered, setHasAutoCentered] = useState(false);
    const [geoMsg, setGeoMsg] = useState(null);
    const [refreshTick, setRefreshTick] = useState(0);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sortBy, setSortBy] = useState("alpha"); // alpha | occAsc | occDesc
    const [filterBy, setFilterBy] = useState("all"); // all | empty | full | bikes | stands
    const [mapInstance, setMapInstance] = useState(null);

    // Helper to reliably recenter the map
    const centerMapTo = useCallback(
        (target) => {
            if (!mapInstance || !target) return;
            try {
                const currentZoom = mapInstance.getZoom();
                const desiredZoom = currentZoom < 13 ? 13 : currentZoom;
                // Ensure Leaflet recalculates size (useful after CSS shifts/panel)
                mapInstance.invalidateSize();
                // Smooth move first
                mapInstance.flyTo(target, desiredZoom, {
                    animate: true,
                    duration: 0.5,
                });
                // Fallback hard set after animation window
                setTimeout(() => {
                    // If still not roughly centered, force setView
                    const c = mapInstance.getCenter();
                    const dx = Math.abs(c.lat - target[0]);
                    const dy = Math.abs(c.lng - target[1]);
                    if (dx > 0.0005 || dy > 0.0005) {
                        mapInstance.setView(target, desiredZoom, {
                            animate: false,
                        });
                    }
                }, 600);
            } catch {
                // Last resort
                try {
                    mapInstance.setView(target, mapInstance.getZoom(), {
                        animate: true,
                    });
                } catch {
                    // ignore
                }
            }
        },
        [mapInstance]
    );

    useEffect(() => {
        let canceled = false;
        const controller = new AbortController();

        async function load() {
            setLoading(true);
            setError(null);
            try {
                const configuredUrl = import.meta.env.VITE_STATIONS_URL;
                const primaryUrl = configuredUrl || "/stations.json";
                let res = await fetch(primaryUrl, {
                    signal: controller.signal,
                });

                if (!res.ok) {
                    if (!configuredUrl) {
                        const fallbackRes = await fetch(
                            "/stations.sample.json",
                            {
                                signal: controller.signal,
                            }
                        );
                        if (!fallbackRes.ok)
                            throw new Error(`HTTP ${res.status}`);
                        res = fallbackRes;
                    } else {
                        throw new Error(`HTTP ${res.status}`);
                    }
                }

                const contentType = (
                    res.headers.get("content-type") || ""
                ).toLowerCase();
                if (!contentType.includes("application/json")) {
                    if (!configuredUrl) {
                        const trySample = await fetch("/stations.sample.json", {
                            signal: controller.signal,
                        });
                        const ct2 = (
                            trySample.headers.get("content-type") || ""
                        ).toLowerCase();
                        if (trySample.ok && ct2.includes("application/json")) {
                            res = trySample;
                        } else {
                            const txt = await res.text();
                            throw new Error(
                                `La réponse n'est pas du JSON (Content-Type: ${contentType}). Aperçu: ${txt.slice(
                                    0,
                                    120
                                )}`
                            );
                        }
                    } else {
                        const txt = await res.text();
                        throw new Error(
                            `La réponse n'est pas du JSON depuis VITE_STATIONS_URL. Content-Type: ${contentType}. Aperçu: ${txt.slice(
                                0,
                                120
                            )}`
                        );
                    }
                }

                const data = await res.json();
                if (!canceled)
                    setStations(
                        Array.isArray(data) ? data : data.records || []
                    );
            } catch (e) {
                if (!canceled && e.name !== "AbortError") setError(e.message);
            } finally {
                if (!canceled) setLoading(false);
            }
        }

        load();
        return () => {
            canceled = true;
            controller.abort();
        };
    }, [refreshTick]);

    useEffect(() => {
        const id = setInterval(() => setRefreshTick((t) => t + 1), 60000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        if (!navigator.geolocation) {
            setGeoMsg("Géolocalisation non supportée par ce navigateur.");
            return;
        }
        const watchId = navigator.geolocation.watchPosition(
            (pos) => {
                setUserPos([pos.coords.latitude, pos.coords.longitude]);
                setGeoMsg(null);
            },
            (err) => {
                console.warn("Geolocation error", err);
                const insecure =
                    typeof window !== "undefined" &&
                    window.isSecureContext === false;
                setGeoMsg(
                    insecure
                        ? "Géolocalisation bloquée (HTTPS requis sur mobile)."
                        : "Géolocalisation indisponible (permission refusée ?)."
                );
            },
            {
                enableHighAccuracy: true,
                maximumAge: 10000,
                timeout: 10000,
            }
        );
        return () => navigator.geolocation.clearWatch(watchId);
    }, []);

    // Center on user's position only once (first fix)
    useEffect(() => {
        if (userPos && mapInstance && !hasAutoCentered) {
            centerMapTo(userPos);
            setHasAutoCentered(true);
        }
    }, [userPos, mapInstance, hasAutoCentered, centerMapTo]);

    const filteredSortedStations = useMemo(() => {
        let list = stations.filter(
            (s) => (s?.status || "").toUpperCase() === "OPEN"
        );
        switch (filterBy) {
            case "empty":
                // no bikes available
                list = list.filter((s) => (s?.available_bikes ?? 0) === 0);
                break;
            case "full":
                // no stands available
                list = list.filter(
                    (s) => (s?.available_bike_stands ?? 0) === 0
                );
                break;
            case "bikes":
                // at least one bike available
                list = list.filter((s) => (s?.available_bikes ?? 0) > 0);
                break;
            case "stands":
                // at least one stand available
                list = list.filter((s) => (s?.available_bike_stands ?? 0) > 0);
                break;
            default:
            // all
        }
        const sorted = [...list];
        if (sortBy === "alpha") {
            sorted.sort((a, b) =>
                (a?.name || "").localeCompare(b?.name || "", "fr", {
                    sensitivity: "base",
                })
            );
        } else if (sortBy === "occAsc") {
            sorted.sort((a, b) => getOccupancyPct(a) - getOccupancyPct(b));
        } else if (sortBy === "occDesc") {
            sorted.sort((a, b) => getOccupancyPct(b) - getOccupancyPct(a));
        }
        return sorted;
    }, [stations, sortBy, filterBy]);

    const markers = useMemo(() => {
        return filteredSortedStations
            .filter(
                (s) => s && s.position && typeof s.available_bikes === "number"
            )
            .map((s) => {
                const isEmpty = (s?.available_bikes ?? 0) === 0;
                const isFull = (s?.available_bike_stands ?? 0) === 0;
                const icon = isEmpty
                    ? emptyIcon
                    : isFull
                    ? fullIcon
                    : defaultIcon;
                const position = [s.position.lat, s.position.lng];
                // derive totals for clearer popup info
                const total =
                    (s?.bike_stands ?? 0) ||
                    (s?.available_bikes ?? 0) + (s?.available_bike_stands ?? 0);
                const bikes = s?.available_bikes ?? 0;
                const free =
                    s?.available_bike_stands ?? Math.max(total - bikes, 0);
                return (
                    <Marker key={s.number} position={position} icon={icon}>
                        <Popup>
                            <div
                                style={{
                                    minWidth: 220,
                                }}
                            >
                                <strong>{s.name}</strong>
                                <div>{s.address}</div>
                                <div>Status: {s.status}</div>
                                <div>
                                    Vélos : {bikes}/{total}
                                </div>
                                <div>
                                    Parkings : {free}/{total}
                                </div>
                                <div>
                                    MAJ:{" "}
                                    {s.last_update
                                        ? new Date(
                                              s.last_update
                                          ).toLocaleString()
                                        : "n/a"}
                                </div>
                            </div>
                        </Popup>
                    </Marker>
                );
            });
    }, [filteredSortedStations]);

    return (
        <div
            className={`app-root ${sidebarOpen ? "panel-open" : ""}`}
            style={{
                height: "100vh",
                width: "100vw",
            }}
        >
            <MapContainer
                center={TOULOUSE_CENTER}
                zoom={13}
                style={{
                    height: "100%",
                    width: "100%",
                }}
            >
                <MapBinder onReady={setMapInstance} />
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {userPos && (
                    <CircleMarker
                        center={userPos}
                        radius={8}
                        pathOptions={{
                            color: "#1976d2",
                            fillColor: "#1976d2",
                            fillOpacity: 0.7,
                        }}
                    />
                )}
                {markers}
            </MapContainer>

            <div className="map-overlay">
                {loading && (
                    <div className="chip">Chargement des stations…</div>
                )}
                {error && <div className="chip error">Erreur API: {error}</div>}
                {geoMsg && <div className="chip error">{geoMsg}</div>}
            </div>

            <button
                className="refresh-btn"
                title="Actualiser"
                aria-label="Actualiser les stations"
                onClick={() => setRefreshTick((t) => t + 1)}
            >
                <span className="material-icons">refresh</span>
            </button>

            <button
                className="locate-btn"
                title="Me centrer"
                aria-label="Centrer sur ma position"
                onClick={() => {
                    if (!mapInstance) return;
                    if (userPos) {
                        centerMapTo(userPos);
                        return;
                    }
                    if (!navigator.geolocation) {
                        setGeoMsg(
                            "Géolocalisation non supportée par ce navigateur."
                        );
                        return;
                    }
                    setGeoMsg("Localisation en cours…");
                    navigator.geolocation.getCurrentPosition(
                        (pos) => {
                            const p = [
                                pos.coords.latitude,
                                pos.coords.longitude,
                            ];
                            setUserPos(p);
                            setGeoMsg(null);
                            centerMapTo(p);
                        },
                        (err) => {
                            console.warn("Locate click error", err);
                            const insecure =
                                typeof window !== "undefined" &&
                                window.isSecureContext === false;
                            setGeoMsg(
                                insecure
                                    ? "Géolocalisation bloquée (HTTPS requis sur mobile)."
                                    : "Impossible d'obtenir la position (permission refusée ?)."
                            );
                        },
                        { enableHighAccuracy: true, timeout: 8000 }
                    );
                }}
            >
                <span className="material-icons">my_location</span>
            </button>

            <button
                className="panel-toggle-btn"
                title={sidebarOpen ? "Fermer le panneau" : "Ouvrir le panneau"}
                aria-label="Panneau des stations"
                onClick={() => setSidebarOpen((v) => !v)}
            >
                <span className="material-icons">
                    {sidebarOpen ? "chevron_right" : "chevron_left"}
                </span>
            </button>

            <aside className={`side-panel ${sidebarOpen ? "open" : ""}`}>
                <div className="panel-header">
                    <div className="panel-title">Stations</div>
                    <div className="panel-controls">
                        <label>
                            Tri
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                            >
                                <option value="alpha">Alphabétique</option>
                                <option value="occAsc">Remplissage ↑</option>
                                <option value="occDesc">Remplissage ↓</option>
                            </select>
                        </label>
                        <label>
                            Filtre
                            <select
                                value={filterBy}
                                onChange={(e) => setFilterBy(e.target.value)}
                                style={{ marginLeft: 6 }}
                            >
                                <option value="all">Toutes</option>
                                <option value="empty">Vides</option>
                                <option value="full">Pleines</option>
                                <option value="bikes">Vélos disponibles</option>
                                <option value="stands">
                                    Places disponibles
                                </option>
                            </select>
                        </label>
                    </div>
                </div>

                <div className="panel-list">
                    {filteredSortedStations.map((s) => (
                        <button
                            key={s.number}
                            className={`station-item ${
                                s.available_bikes === 0 ? "empty" : "with"
                            }`}
                            onClick={() => {
                                if (mapInstance && s.position) {
                                    mapInstance.setView(
                                        [s.position.lat, s.position.lng],
                                        16,
                                        {
                                            animate: true,
                                        }
                                    );
                                }
                            }}
                        >
                            <div className="station-name">{s.name}</div>
                            <div className="station-meta">
                                <span className="badge with">
                                    Vélos: {s.available_bikes}
                                </span>
                                <span className="badge free">
                                    Places libres: {s.available_bike_stands}
                                </span>
                                <span className="badge pct">
                                    {Math.round(getOccupancyPct(s) * 100)}%
                                </span>
                            </div>
                            <div className="fillbar">
                                <div className="fillbar-track">
                                    <div
                                        className="fillbar-fill"
                                        style={{
                                            width: `${Math.round(
                                                getOccupancyPct(s) * 100
                                            )}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            </aside>
        </div>
    );
}
