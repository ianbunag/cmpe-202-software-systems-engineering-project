import {useEffect, useRef, useState} from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {loadMapsLibrary} from '../../services/google-maps.js';
import {
    createInfoWindowContent,
    DEFAULT_CENTER,
    DEFAULT_ZOOM,
    getValidCoordinates,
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
    const mapInstance = useRef(null);
    const markersRef = useRef([]);
    const infoWindowRef = useRef(null);
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    const [loading, setLoading] = useState(() => Boolean(apiKey));
    const [error, setError] = useState(null);

    // Initialize Map instance once library is loaded
    useEffect(() => {
        if (!apiKey) return undefined;

        let active = true;

        loadMapsLibrary(apiKey)
            .then(() => {
                if (!active || !containerRef.current) return;
                const map = new window.google.maps.Map(containerRef.current, {
                    center,
                    zoom,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true,
                    zoomControl: true,
                });
                mapInstance.current = map;
                infoWindowRef.current = new window.google.maps.InfoWindow();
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

    // Update pins when rentals or map instance changes
    useEffect(() => {
        if (!mapInstance.current || !window.google?.maps) return undefined;

        // Clear existing markers
        markersRef.current.forEach(({marker, listener}) => {
            if (listener) window.google.maps.event.removeListener(listener);
            marker.setMap(null);
        });
        markersRef.current = [];

        if (infoWindowRef.current) {
            infoWindowRef.current.close();
        }

        const map = mapInstance.current;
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
            map.fitBounds(bounds, {top: 40, right: 40, bottom: 40, left: 40});
            if (validCount === 1) {
                const idleListener = window.google.maps.event.addListenerOnce(map, 'idle', () => {
                    if (map.getZoom() > 14) map.setZoom(14);
                });
                return () => window.google.maps.event.removeListener(idleListener);
            }
        } else if (center) {
            map.setCenter(center);
            map.setZoom(zoom);
        }

        return undefined;
    }, [rentals, onSelect, center, zoom]);

    // Highlight selected rental pin if selectedId changes
    useEffect(() => {
        if (!selectedId || !infoWindowRef.current || !mapInstance.current) return;
        const entry = markersRef.current.find((item) => String(item.id) === String(selectedId));
        if (entry) {
            infoWindowRef.current.setContent(createInfoWindowContent(entry.rental));
            infoWindowRef.current.open({anchor: entry.marker, map: mapInstance.current});
        }
    }, [selectedId]);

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
                sx={{width: '100%', height: '100%', minHeight: 350}}
            />
        </Paper>
    );
}
