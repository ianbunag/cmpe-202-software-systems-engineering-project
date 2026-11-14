import {useEffect, useRef, useState} from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {loadMapsLibrary, loadMarkerLibrary} from '../../services/google-maps.js';
import {
    createInfoWindowContent,
    DEFAULT_CENTER,
    DEFAULT_ZOOM,
    getValidCoordinates,
    MAX_AUTO_ZOOM,
} from './rentals-map-utils.js';

export {createInfoWindowContent, getValidCoordinates};

export default function RentalsMap({
    rentals = [],
    selectedId = null,
    onSelect = null,
    center = DEFAULT_CENTER,
    zoom = DEFAULT_ZOOM,
    sx = {},
}) {
    const containerRef = useRef(null);
    const [map, setMap] = useState(null);
    const markersRef = useRef([]);
    const infoWindowRef = useRef(null);
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    const [loading, setLoading] = useState(() => Boolean(apiKey));
    const [error, setError] = useState(null);

    // Initialize Map instance once libraries are loaded
    useEffect(() => {
        if (!apiKey) return undefined;

        let active = true;

        Promise.all([loadMapsLibrary(apiKey), loadMarkerLibrary(apiKey)])
            .then(() => {
                if (!active || !containerRef.current) return;
                const mapInstance = new window.google.maps.Map(containerRef.current, {
                    center,
                    zoom,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true,
                    zoomControl: true,
                });
                infoWindowRef.current = new window.google.maps.InfoWindow();
                setMap(mapInstance);
                setLoading(false);
            })
            .catch(() => {
                if (active) {
                    setError('Google Maps could not be loaded. Please check your connection.');
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, [apiKey, center, zoom]);

    // Ensure map redraws accurately when container resizes
    useEffect(() => {
        if (!map || !containerRef.current) return undefined;
        const observer = new ResizeObserver(() => {
            window.google.maps?.event?.trigger(map, 'resize');
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, [map]);

    // Update pins & fit bounds whenever rentals or map changes
    useEffect(() => {
        if (!map || !window.google?.maps) return undefined;

        // Clear existing markers
        markersRef.current.forEach(({marker, listener}) => {
            if (listener) window.google.maps.event.removeListener(listener);
            marker.setMap(null);
        });
        markersRef.current = [];

        if (infoWindowRef.current) {
            infoWindowRef.current.close();
        }

        const bounds = new window.google.maps.LatLngBounds();
        let validCount = 0;

        for (const rental of rentals) {
            const coords = getValidCoordinates(rental);
            if (!coords) continue;

            validCount++;
            bounds.extend(coords);

            const marker = new window.google.maps.Marker({
                position: coords,
                map,
                title: rental.name,
            });

            const listener = marker.addListener('click', () => {
                infoWindowRef.current.setContent(createInfoWindowContent(rental));
                infoWindowRef.current.open({anchor: marker, map});
                if (onSelect) onSelect(rental.id);
            });

            markersRef.current.push({id: rental.id, marker, listener, rental});
        }

        if (validCount > 0) {
            window.google.maps.event.trigger(map, 'resize');
            // Fit all pins with 50px margins so no pins are cut off at edges
            map.fitBounds(bounds, {top: 50, right: 50, bottom: 50, left: 50});

            // Prevent over-zooming when pins are in the same neighborhood or only 1 pin exists
            const idleListener = window.google.maps.event.addListenerOnce(map, 'idle', () => {
                if (map.getZoom() > MAX_AUTO_ZOOM) {
                    map.setZoom(MAX_AUTO_ZOOM);
                }
            });
            return () => window.google.maps.event.removeListener(idleListener);
        }

        if (center) {
            map.setCenter(center);
            map.setZoom(zoom);
        }

        return undefined;
    }, [map, rentals, onSelect, center, zoom]);

    // Highlight selected rental pin if selectedId changes
    useEffect(() => {
        if (!selectedId || !infoWindowRef.current || !map) return;
        const entry = markersRef.current.find((item) => String(item.id) === String(selectedId));
        if (entry) {
            infoWindowRef.current.setContent(createInfoWindowContent(entry.rental));
            infoWindowRef.current.open({anchor: entry.marker, map});
        }
    }, [map, selectedId]);

    if (!apiKey) {
        return (
            <Paper
                variant="outlined"
                sx={{
                    p: 3,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 350,
                    bgcolor: 'action.hover',
                    borderRadius: 3,
                    ...sx,
                }}
            >
                <Typography color="text.secondary" variant="body2">
                    Google Maps API key is required to display the map.
                </Typography>
            </Paper>
        );
    }

    if (error) {
        return (
            <Paper
                variant="outlined"
                sx={{
                    p: 3,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 350,
                    borderRadius: 3,
                    ...sx,
                }}
            >
                <Alert severity="warning">{error}</Alert>
            </Paper>
        );
    }

    return (
        <Paper
            variant="outlined"
            sx={{
                position: 'relative',
                overflow: 'hidden',
                borderRadius: 3,
                minHeight: 350,
                ...sx,
            }}
        >
            {loading && (
                <Box
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: 'background.paper',
                        zIndex: 1,
                    }}
                >
                    <CircularProgress size={36}/>
                </Box>
            )}
            <Box
                ref={containerRef}
                role="region"
                aria-label="Rental locations map"
                sx={{
                    width: '100%',
                    height: '100%',
                    minHeight: 350,
                    // Strictly scoped to the InfoWindows rendered inside this map container:
                    '& .gm-style .gm-style-iw-c': {
                        padding: '12px 14px !important',
                    },
                    '& .gm-style .gm-style-iw-chr': {
                        height: '0 !important',
                        minHeight: '0 !important',
                        margin: '0 !important',
                        padding: '0 !important',
                    },
                    '& .gm-style .gm-ui-hover-effect': {
                        top: '2px !important',
                        right: '2px !important',
                        position: 'absolute !important',
                    },
                    '& .gm-style .gm-style-iw-d': {
                        overflow: 'hidden !important',
                        padding: '0 !important',
                    },
                }}
            />
        </Paper>
    );
}
