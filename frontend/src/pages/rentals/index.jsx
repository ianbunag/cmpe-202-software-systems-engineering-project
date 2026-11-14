import {useEffect, useState} from 'react';
import {useSearchParams} from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {apiFetch} from '../../services/api.js';
import RentalCard from './rental-card.jsx';
import {hasSearch, toBackendQuery, toSearchParams} from './rental-search.js';
import RentalsMap from './rentals-map.jsx';
import SearchForm from './search-form.jsx';

export default function RentalsPage() {
    useTitle('Vacation Rentals');
    const [searchParams, setSearchParams] = useSearchParams();
    const [selectedId, setSelectedId] = useState(null);
    const query = searchParams.toString();
    const searching = hasSearch(searchParams);
    const [result, setResult] = useState({query: null, rentals: [], nights: 0, error: null, errors: {}});
    const loading = searching && result.query !== query;

    useEffect(() => {
        if (!searching) return undefined;
        let active = true;
        fetchRentals(query).then((next) => active && setResult({query, ...next}));
        return () => {
            active = false;
        };
    }, [query, searching]);

    const shown = searching && !loading ? result : {rentals: [], error: null, errors: {}};

    const searchLat = searchParams.get('latitude');
    const searchLng = searchParams.get('longitude');
    const searchCenter = searchLat && searchLng && !Number.isNaN(Number(searchLat)) && !Number.isNaN(Number(searchLng))
        ? {lat: Number(searchLat), lng: Number(searchLng)}
        : undefined;

    return (
        <Container maxWidth="lg" sx={{py: {xs: 6, md: 8}}}>
            <Typography variant="h4" component="h1" sx={{fontWeight: 800, mb: 1}}>
                Vacation Rentals
            </Typography>
            <Typography color="text.secondary" sx={{mb: 4}}>
                Search approved homes for stays of up to 14 nights.
            </Typography>

            <SearchForm
                key={query}
                params={searchParams}
                serverErrors={shown.errors}
                onSearch={(values) => setSearchParams(toSearchParams(values))}
                onClear={() => {
                    setSearchParams({});
                    setSelectedId(null);
                }}
            />

            <Stack component="section" aria-label="Search results" aria-busy={loading} spacing={3} sx={{mt: 4}}>
                {loading && <CircularProgressBar size={40} sx={{alignSelf: 'center', my: 4}}/>}
                {shown.error && <Alert severity="error">{shown.error}</Alert>}
                {!searching && <Typography color="text.secondary">Enter your trip details to see available homes.</Typography>}
                {searching && !loading && !shown.error && (
                    <Typography role="status" color="text.secondary">
                        {shown.rentals.length
                            ? `${shown.rentals.length} ${shown.rentals.length === 1 ? 'home' : 'homes'} found`
                            : 'No homes match your search. Try different dates or a wider location.'}
                    </Typography>
                )}
                {shown.rentals.length > 0 && (
                    <Grid container spacing={3} sx={{alignItems: 'flex-start'}}>
                        <Grid size={{xs: 12, lg: 7}}>
                            <Stack spacing={3}>
                                {shown.rentals.map((rental) => (
                                    <RentalCard
                                        key={rental.id}
                                        rental={rental}
                                        nights={shown.nights}
                                        searchQuery={query}
                                        selected={String(selectedId) === String(rental.id)}
                                        onSelect={setSelectedId}
                                    />
                                ))}
                            </Stack>
                        </Grid>
                        <Grid size={{xs: 12, lg: 5}}>
                            <Box
                                sx={{
                                    position: {lg: 'sticky'},
                                    top: {lg: 88},
                                    height: {xs: 400, lg: 'calc(100vh - 120px)'},
                                    minHeight: 400,
                                }}
                            >
                                <RentalsMap
                                    rentals={shown.rentals}
                                    selectedId={selectedId}
                                    onSelect={setSelectedId}
                                    center={searchCenter}
                                    sx={{height: '100%'}}
                                />
                            </Box>
                        </Grid>
                    </Grid>
                )}
            </Stack>
        </Container>
    );
}

async function fetchRentals(query) {
    try {
        const backendQuery = toBackendQuery(new URLSearchParams(query));
        const response = await apiFetch(`/customer/rentals?${backendQuery}`);
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) {
            return {
                rentals: [],
                nights: 0,
                error: body?.message || 'Rentals could not be loaded. Please try again.',
                errors: body?.errors || {},
            };
        }
        return {rentals: body.rentals, nights: body.search.nights, error: null, errors: {}};
    } catch {
        return {rentals: [], nights: 0, error: 'Rentals could not be loaded. Check your connection and try again.', errors: {}};
    }
}
