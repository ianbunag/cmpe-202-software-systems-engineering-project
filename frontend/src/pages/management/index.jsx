import {useEffect, useState} from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {apiFetch} from '../../services/api.js';
import {
    LOAD_ERROR,
    MANAGEMENT_PATH,
    REMOVE_ERROR,
    STATUS_META,
    formatAddress,
    formatContact,
    formatGuests,
    formatHours,
    formatNightlyCost,
    formatTimestamp,
    interpretRemoveResponse,
    listingStatus,
    managementSummary,
    removeListingPath,
} from './management.js';

const PAPER_SX = {border: '1px solid', borderColor: 'divider', borderRadius: 3};

export default function ManagementPage() {
    useTitle('Listing Management');

    const [listings, setListings] = useState(null);
    const [loadError, setLoadError] = useState('');
    const [attempt, setAttempt] = useState(0);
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
            } else if (outcome.action === 'drop') {
                setListings((current) => current.filter((item) => item.listing_id !== listing.listing_id));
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

    const isLoading = listings === null && !loadError;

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
                        <Typography color="text.secondary" role="status">
                            {managementSummary(listings)}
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
                        ) : (
                            <TableContainer component={Paper} elevation={0} sx={PAPER_SX}>
                                <Table size="small" aria-label="All platform listings">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{fontWeight: 700}}>ID</TableCell>
                                            <TableCell sx={{fontWeight: 700}}>Listing</TableCell>
                                            <TableCell sx={{fontWeight: 700}}>Host</TableCell>
                                            <TableCell sx={{fontWeight: 700}}>Contact</TableCell>
                                            <TableCell sx={{fontWeight: 700}}>Hours</TableCell>
                                            <TableCell sx={{fontWeight: 700}} align="right">Rate</TableCell>
                                            <TableCell sx={{fontWeight: 700}} align="right">Capacity</TableCell>
                                            <TableCell sx={{fontWeight: 700}}>Status</TableCell>
                                            <TableCell sx={{fontWeight: 700}}>Created</TableCell>
                                            <TableCell sx={{fontWeight: 700}} align="right">Actions</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {listings.map((listing) => {
                                            const status = listingStatus(listing);
                                            const meta = STATUS_META[status];
                                            const isRemoved = status === 'removed';
                                            const isBusy = busyId === listing.listing_id;

                                            return (
                                                <TableRow key={listing.listing_id} hover>
                                                    <TableCell>{listing.listing_id}</TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2" sx={{fontWeight: 600}}>
                                                            {listing.name}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {formatAddress(listing)}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2">{listing.host?.name}</Typography>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {listing.host?.email}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2">{formatContact(listing)}</Typography>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="caption">{formatHours(listing)}</Typography>
                                                    </TableCell>
                                                    <TableCell align="right" sx={{whiteSpace: 'nowrap'}}>
                                                        {formatNightlyCost(listing.cost_cents)}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{whiteSpace: 'nowrap'}}>
                                                        {formatGuests(listing.max_guests)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Chip size="small" label={meta.label} color={meta.color}/>
                                                    </TableCell>
                                                    <TableCell sx={{whiteSpace: 'nowrap'}}>
                                                        {formatTimestamp(listing.created_at)}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{whiteSpace: 'nowrap'}}>
                                                        <Stack direction="row" spacing={1} sx={{justifyContent: 'flex-end'}}>
                                                            <Button
                                                                size="small"
                                                                variant="text"
                                                                onClick={() => setInspecting(listing)}
                                                                sx={{textTransform: 'none'}}
                                                            >
                                                                Details
                                                            </Button>
                                                            <Button
                                                                size="small"
                                                                variant="outlined"
                                                                color="error"
                                                                disabled={isRemoved || Boolean(busyId)}
                                                                onClick={() => setRemoving(listing)}
                                                                aria-label={`Remove ${listing.name}`}
                                                                sx={{textTransform: 'none', fontWeight: 700}}
                                                            >
                                                                {isBusy ? 'Removing…' : 'Remove'}
                                                            </Button>
                                                        </Stack>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </TableContainer>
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
                        &ldquo;{removing?.name}&rdquo; will be soft-deleted and hidden from customer search and booking.
                        Existing bookings will remain intact.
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
                            <DetailRow label="Listing ID">{inspecting.listing_id}</DetailRow>
                            <DetailRow label="Status">{STATUS_META[listingStatus(inspecting)].label}</DetailRow>
                            <DetailRow label="Address">{formatAddress(inspecting)}</DetailRow>
                            <DetailRow label="Host">{inspecting.host?.name} ({inspecting.host?.email})</DetailRow>
                            <DetailRow label="Contact">{formatContact(inspecting)}</DetailRow>
                            <DetailRow label="Hours">{formatHours(inspecting)}</DetailRow>
                            <DetailRow label="Rate">{formatNightlyCost(inspecting.cost_cents)}</DetailRow>
                            <DetailRow label="Max guests">{formatGuests(inspecting.max_guests)}</DetailRow>
                            <DetailRow label="Approved on">{formatTimestamp(inspecting.approved_on)}</DetailRow>
                            <DetailRow label="Deleted on">{formatTimestamp(inspecting.deleted_on)}</DetailRow>
                            <DetailRow label="Description">{inspecting.description}</DetailRow>
                            <DetailRow label="Amenities">{inspecting.amenities || 'None'}</DetailRow>
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={() => setInspecting(null)} sx={{textTransform: 'none'}}>Close</Button>
                </DialogActions>
            </Dialog>
        </Container>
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
