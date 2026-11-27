import {useEffect, useMemo, useState} from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {apiFetch} from '../../services/api.js';
import RentalPhotos from '../rentals/rental-photos.jsx';
import {
    LOAD_ERROR,
    MANAGEMENT_PATH,
    REMOVE_ERROR,
    STATUS_FILTERS,
    STATUS_META,
    countByStatus,
    filterListings,
    formatAddress,
    formatContact,
    formatGuests,
    formatHost,
    formatHours,
    formatNightlyCost,
    formatStayHours,
    formatTimestamp,
    interpretRemoveResponse,
    listingStatus,
    managementSummary,
    photoList,
    removeListingPath,
} from './management.js';

const PAPER_SX = {border: '1px solid', borderColor: 'divider', borderRadius: 3};

const DETAIL_GRID_SX = {
    display: 'grid',
    gap: 2,
    gridTemplateColumns: {
        xs: 'repeat(2, minmax(0, 1fr))',
        sm: 'repeat(3, minmax(0, 1fr))',
        md: '1.1fr 1.15fr 1.6fr 0.9fr 0.75fr 0.85fr',
    },
    pt: 1.25,
    borderTop: '1px solid',
    borderColor: 'divider',
};

export default function ManagementPage() {
    useTitle('Listing Management');

    const [listings, setListings] = useState(null);
    const [loadError, setLoadError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [statusFilter, setStatusFilter] = useState('all');
    const [query, setQuery] = useState('');
    const [removing, setRemoving] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [inspecting, setInspecting] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        apiFetch(MANAGEMENT_PATH, {signal: controller.signal})
            .then(async (response) => {
                const body = await response.json().catch(() => null);
                if (!response.ok || !body?.success || !Array.isArray(body.listings)) {
                    throw new Error(body?.message || LOAD_ERROR);
                }
                return body.listings;
            })
            .then((rows) => {
                setListings(rows);
                setLoadError('');
            })
            .catch((error) => {
                if (error.name === 'AbortError') return;
                setLoadError(error instanceof TypeError ? LOAD_ERROR : error.message);
            });

        return () => controller.abort();
    }, [attempt]);

    const counts = useMemo(
        () => (listings ? countByStatus(listings) : {all: 0, approved: 0, pending: 0, removed: 0}),
        [listings],
    );

    const visibleListings = useMemo(
        () => (listings ? filterListings(listings, {status: statusFilter, query}) : []),
        [listings, statusFilter, query],
    );

    async function confirmRemove(listing) {
        setBusyId(listing.listing_id);
        setNotice(null);

        try {
            const response = await apiFetch(removeListingPath(listing.listing_id), {method: 'DELETE'});
            const body = await response.json().catch(() => null);
            const outcome = interpretRemoveResponse(response, body, listing.name);

            if (outcome.action === 'mark-removed') {
                const now = new Date().toISOString();
                setListings((current) => current.map((item) => (
                    item.listing_id === listing.listing_id
                        ? {...item, status: 'removed', deleted_on: item.deleted_on || now}
                        : item
                )));
                setInspecting((current) => (current?.listing_id === listing.listing_id ? null : current));
            } else if (outcome.action === 'drop') {
                setListings((current) => current.filter((item) => item.listing_id !== listing.listing_id));
                setInspecting((current) => (current?.listing_id === listing.listing_id ? null : current));
            }

            setNotice({severity: outcome.severity, message: outcome.message});
        } catch {
            setNotice({severity: 'error', message: REMOVE_ERROR});
        } finally {
            setBusyId(null);
            setRemoving(null);
        }
    }

    function retryLoad() {
        setLoadError('');
        setAttempt((count) => count + 1);
    }

    function clearFilters() {
        setStatusFilter('all');
        setQuery('');
    }

    const isLoading = listings === null && !loadError;
    const isFiltered = statusFilter !== 'all' || query.trim() !== '';

    return (
        <Container maxWidth="lg" sx={{py: {xs: 4, md: 6}}}>
            <Stack spacing={3}>
                <Box>
                    <Typography variant="h4" component="h1" sx={{fontWeight: 800}}>
                        Listing Management
                    </Typography>
                    <Typography color="text.secondary">
                        View and manage all property listings across the platform.
                    </Typography>
                </Box>

                {notice && (
                    <Alert severity={notice.severity} sx={{borderRadius: 2}} onClose={() => setNotice(null)}>
                        {notice.message}
                    </Alert>
                )}

                {loadError && (
                    <Alert
                        severity="error"
                        sx={{borderRadius: 2}}
                        action={<Button color="inherit" size="small" onClick={retryLoad}>Try again</Button>}
                    >
                        {loadError}
                    </Alert>
                )}

                {isLoading && (
                    <Box sx={{display: 'flex', justifyContent: 'center', py: 8}}>
                        <CircularProgressBar size={40}/>
                    </Box>
                )}

                {listings && (
                    <>
                        {listings.length > 0 && (
                            <Stack
                                direction={{xs: 'column', md: 'row'}}
                                spacing={2}
                                sx={{alignItems: {md: 'center'}, justifyContent: 'space-between'}}
                            >
                                <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap: 'wrap'}}>
                                    {STATUS_FILTERS.map(({key, label}) => {
                                        const selected = statusFilter === key;
                                        const chipColor = selected
                                            ? (key === 'all' ? 'primary' : STATUS_META[key].color)
                                            : 'default';
                                        return (
                                            <Chip
                                                key={key}
                                                clickable
                                                label={`${label} (${counts[key]})`}
                                                color={chipColor}
                                                variant={selected ? 'filled' : 'outlined'}
                                                onClick={() => setStatusFilter(key)}
                                                aria-pressed={selected}
                                            />
                                        );
                                    })}
                                </Stack>
                                <TextField
                                    size="small"
                                    placeholder="Search listing, location, or host"
                                    aria-label="Search listings"
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                    sx={{minWidth: {md: 300}}}
                                    slotProps={{
                                        input: {
                                            endAdornment: query ? (
                                                <InputAdornment position="end">
                                                    <Button
                                                        size="small"
                                                        onClick={() => setQuery('')}
                                                        sx={{textTransform: 'none', minWidth: 0}}
                                                    >
                                                        Clear
                                                    </Button>
                                                </InputAdornment>
                                            ) : null,
                                        },
                                    }}
                                />
                            </Stack>
                        )}

                        <Typography color="text.secondary" variant="body2" role="status">
                            {isFiltered
                                ? `Showing ${visibleListings.length} of ${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}`
                                : managementSummary(listings)}
                        </Typography>

                        {listings.length === 0 ? (
                            <Paper elevation={0} sx={{...PAPER_SX, p: 5, textAlign: 'center'}}>
                                <Typography variant="h6" component="h2" sx={{fontWeight: 700}}>
                                    No listings yet
                                </Typography>
                                <Typography color="text.secondary">
                                    Listings submitted by hosts will appear here.
                                </Typography>
                            </Paper>
                        ) : visibleListings.length === 0 ? (
                            <Paper elevation={0} sx={{...PAPER_SX, p: 5, textAlign: 'center'}}>
                                <Typography variant="h6" component="h2" sx={{fontWeight: 700}}>
                                    No listings match your filters
                                </Typography>
                                <Typography color="text.secondary" sx={{mb: 2}}>
                                    Try clearing your search or selecting another status.
                                </Typography>
                                <Button variant="outlined" onClick={clearFilters} sx={{textTransform: 'none'}}>
                                    Clear filters
                                </Button>
                            </Paper>
                        ) : (
                            <Stack spacing={1.5}>
                                {visibleListings.map((listing) => (
                                    <ListingCard
                                        key={listing.listing_id}
                                        listing={listing}
                                        busyId={busyId}
                                        onInspect={() => setInspecting(listing)}
                                        onRemove={() => setRemoving(listing)}
                                    />
                                ))}
                            </Stack>
                        )}
                    </>
                )}
            </Stack>

            <Dialog
                open={Boolean(removing)}
                onClose={() => !busyId && setRemoving(null)}
                aria-labelledby="remove-dialog-title"
                aria-describedby="remove-dialog-description"
            >
                <DialogTitle id="remove-dialog-title">Remove this listing?</DialogTitle>
                <DialogContent>
                    <DialogContentText id="remove-dialog-description">
                        &ldquo;{removing?.name}&rdquo; will no longer be visible to customers or accept new bookings.
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={() => setRemoving(null)} disabled={Boolean(busyId)} sx={{textTransform: 'none'}}>
                        Cancel
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        disabled={Boolean(busyId)}
                        onClick={() => confirmRemove(removing)}
                        sx={{textTransform: 'none', fontWeight: 700}}
                    >
                        {busyId ? 'Removing…' : 'Remove listing'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog
                open={Boolean(inspecting)}
                onClose={() => setInspecting(null)}
                maxWidth="sm"
                fullWidth
                aria-labelledby="details-dialog-title"
            >
                <DialogTitle id="details-dialog-title">{inspecting?.name}</DialogTitle>
                <DialogContent dividers>
                    {inspecting && (
                        <Stack spacing={1.5}>
                            <RentalPhotos
                                key={inspecting.listing_id}
                                name={inspecting.name}
                                photos={photoList(inspecting)}
                            />
                            <DetailRow label="Status">{STATUS_META[listingStatus(inspecting)].label}</DetailRow>
                            <DetailRow label="Address">{formatAddress(inspecting)}</DetailRow>
                            <DetailRow label="Host">{formatHost(inspecting.host)}</DetailRow>
                            <DetailRow label="Contact">{formatContact(inspecting)}</DetailRow>
                            <DetailRow label="Hours">{formatHours(inspecting)}</DetailRow>
                            <DetailRow label="Rate">{formatNightlyCost(inspecting.cost_cents)}</DetailRow>
                            <DetailRow label="Max guests">{formatGuests(inspecting.max_guests)}</DetailRow>
                            <DetailRow label="Created on">{formatTimestamp(inspecting.created_at)}</DetailRow>
                            {inspecting.approved_on && (
                                <DetailRow label="Approved on">{formatTimestamp(inspecting.approved_on)}</DetailRow>
                            )}
                            {inspecting.deleted_on && (
                                <DetailRow label="Removed on">{formatTimestamp(inspecting.deleted_on)}</DetailRow>
                            )}
                            <DetailRow label="Description">{inspecting.description}</DetailRow>
                            <DetailRow label="Amenities">{inspecting.amenities || 'None'}</DetailRow>
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    {inspecting && listingStatus(inspecting) !== 'removed' && (
                        <Button
                            color="error"
                            variant="outlined"
                            disabled={Boolean(busyId)}
                            onClick={() => setRemoving(inspecting)}
                            sx={{textTransform: 'none', fontWeight: 700, mr: 'auto'}}
                        >
                            Remove
                        </Button>
                    )}
                    <Button onClick={() => setInspecting(null)} sx={{textTransform: 'none'}}>Close</Button>
                </DialogActions>
            </Dialog>
        </Container>
    );
}

function ListingCard({listing, busyId, onInspect, onRemove}) {
    const status = listingStatus(listing);
    const meta = STATUS_META[status];
    const isRemoved = status === 'removed';
    const isBusy = busyId === listing.listing_id;

    return (
        <Paper
            component="article"
            elevation={0}
            sx={{...PAPER_SX, px: 2.5, py: 2, ...(isRemoved && {bgcolor: 'action.hover'})}}
        >
            <Stack
                direction={{xs: 'column', sm: 'row'}}
                spacing={1.5}
                sx={{alignItems: {sm: 'center'}, justifyContent: 'space-between'}}
            >
                <Stack direction="row" spacing={1.25} sx={{alignItems: 'center', minWidth: 0}}>
                    <ButtonBase
                        onClick={onInspect}
                        sx={{
                            textAlign: 'left',
                            borderRadius: 1,
                            minWidth: 0,
                            '&:hover': {textDecoration: 'underline'},
                        }}
                    >
                        <Typography variant="subtitle1" component="span" noWrap sx={{fontWeight: 700}}>
                            {listing.name}
                        </Typography>
                    </ButtonBase>
                    <Chip size="small" label={meta.label} color={meta.color}/>
                </Stack>

                <Stack direction="row" spacing={1} sx={{flexShrink: 0}}>
                    <Button
                        size="small"
                        variant="text"
                        onClick={onInspect}
                        sx={{textTransform: 'none'}}
                    >
                        Details
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={isRemoved || Boolean(busyId)}
                        onClick={onRemove}
                        aria-label={`Remove ${listing.name}`}
                        sx={{textTransform: 'none', fontWeight: 700}}
                    >
                        {isBusy ? 'Removing…' : 'Remove'}
                    </Button>
                </Stack>
            </Stack>

            <Typography variant="body2" color="text.secondary" sx={{mt: 0.25, mb: 1.25}}>
                {formatAddress(listing)}
            </Typography>

            <Box sx={DETAIL_GRID_SX}>
                <CardField label="Host" value={listing.host?.name || '—'}/>
                <CardField label="Contact" value={listing.phone_number}/>
                <CardField label="Hours" value={formatStayHours(listing)}/>
                <CardField label="Rate" value={formatNightlyCost(listing.cost_cents)}/>
                <CardField label="Capacity" value={formatGuests(listing.max_guests)}/>
                <CardField label="Created" value={formatTimestamp(listing.created_at)}/>
            </Box>
        </Paper>
    );
}

function CardField({label, value}) {
    return (
        <Box sx={{minWidth: 0}}>
            <Typography variant="caption" color="text.secondary" sx={{display: 'block', fontWeight: 600}}>
                {label}
            </Typography>
            <Typography variant="body2" noWrap title={value}>
                {value}
            </Typography>
        </Box>
    );
}

function DetailRow({label, children}) {
    return (
        <Typography variant="body2" sx={{whiteSpace: 'pre-line'}}>
            <Box component="span" sx={{fontWeight: 600}}>{label}: </Box>
            {children}
        </Typography>
    );
}
