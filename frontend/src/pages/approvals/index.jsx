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
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {apiFetch} from '../../services/api.js';
import RentalPhotos from '../rentals/rental-photos.jsx';
import {
    ACTION_ERROR,
    APPROVALS_PATH,
    DECISIONS,
    LOAD_ERROR,
    formatAddress,
    formatContact,
    formatGuests,
    formatHours,
    formatNightlyCost,
    formatSubmitted,
    interpretReviewResponse,
    photoList,
    queueSummary,
    reviewPath,
} from './approvals.js';

const PAPER_SX = {border: '1px solid', borderColor: 'divider', borderRadius: 3};

export default function ApprovalsPage() {
    useTitle('Listing Approvals');

    const [listings, setListings] = useState(null);
    const [loadError, setLoadError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [busy, setBusy] = useState(null);
    const [notice, setNotice] = useState(null);
    const [rejecting, setRejecting] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        apiFetch(APPROVALS_PATH, {signal: controller.signal})
            .then(async (response) => {
                const body = await response.json().catch(() => null);
                if (!response.ok || !body?.success || !Array.isArray(body.listings)) {
                    throw new Error(body?.message || LOAD_ERROR);
                }
                return body.listings;
            })
            .then((queue) => {
                setListings(queue);
                setLoadError('');
            })
            .catch((error) => {
                if (error.name === 'AbortError') return;
                setLoadError(error instanceof TypeError ? LOAD_ERROR : error.message);
            });

        return () => controller.abort();
    }, [attempt]);

    async function review(listing, decision) {
        setBusy({listingId: listing.listing_id, decision});
        setNotice(null);

        try {
            const response = await apiFetch(reviewPath(listing.listing_id, decision), {method: 'POST'});
            const body = await response.json().catch(() => null);
            const outcome = interpretReviewResponse(response, body, {name: listing.name, decision});
            if (outcome.removeFromQueue) {
                setListings((current) => current.filter((item) => item.listing_id !== listing.listing_id));
            }
            setNotice({severity: outcome.severity, message: outcome.message});
        } catch {
            setNotice({severity: 'error', message: ACTION_ERROR});
        } finally {
            setBusy(null);
            setRejecting(null);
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
                        Listing Approvals
                    </Typography>
                    <Typography color="text.secondary">
                        Review newly submitted listings. Approved listings are published; rejected listings are removed.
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
                        <Typography color="text.secondary" role="status">{queueSummary(listings.length)}</Typography>
                        {listings.length === 0 && (
                            <Paper elevation={0} sx={{...PAPER_SX, p: 5, textAlign: 'center'}}>
                                <Typography variant="h6" component="h2" sx={{fontWeight: 700}}>
                                    You&apos;re all caught up
                                </Typography>
                                <Typography color="text.secondary">
                                    New listings will appear here as soon as hosts submit them.
                                </Typography>
                            </Paper>
                        )}
                        {listings.map((listing) => (
                            <PendingListingCard
                                key={listing.listing_id}
                                listing={listing}
                                busy={busy}
                                onApprove={() => review(listing, 'approve')}
                                onReject={() => setRejecting(listing)}
                            />
                        ))}
                    </>
                )}
            </Stack>

            <Dialog
                open={Boolean(rejecting)}
                onClose={() => !busy && setRejecting(null)}
                aria-labelledby="reject-dialog-title"
                aria-describedby="reject-dialog-description"
            >
                <DialogTitle id="reject-dialog-title">Reject this listing?</DialogTitle>
                <DialogContent>
                    <DialogContentText id="reject-dialog-description">
                        &ldquo;{rejecting?.name}&rdquo; will be removed from the queue and will not be published.
                        This cannot be undone from this page.
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={() => setRejecting(null)} disabled={Boolean(busy)} sx={{textTransform: 'none'}}>
                        Cancel
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        disabled={Boolean(busy)}
                        onClick={() => review(rejecting, 'reject')}
                        sx={{textTransform: 'none', fontWeight: 700}}
                    >
                        {busy?.decision === 'reject' ? DECISIONS.reject.progress : 'Reject listing'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Container>
    );
}

function PendingListingCard({listing, busy, onApprove, onReject}) {
    const nameId = `pending-${listing.listing_id}-name`;
    const isApproving = busy?.listingId === listing.listing_id && busy.decision === 'approve';

    return (
        <Paper component="article" aria-labelledby={nameId} elevation={0} sx={{...PAPER_SX, p: 3}}>
            <Grid container spacing={3}>
                <Grid size={{xs: 12, md: 4}}>
                    <RentalPhotos name={listing.name} photos={photoList(listing)}/>
                </Grid>
                <Grid size={{xs: 12, md: 8}}>
                    <Stack spacing={1.5}>
                        <Box>
                            <Typography id={nameId} variant="h6" component="h2" sx={{fontWeight: 700}}>
                                {listing.name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">{formatAddress(listing)}</Typography>
                        </Box>

                        <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap: 'wrap'}}>
                            <Chip size="small" label={formatNightlyCost(listing.cost_cents)}/>
                            <Chip size="small" label={formatGuests(listing.max_guests)}/>
                            <Chip size="small" variant="outlined" label={`Submitted ${formatSubmitted(listing.submitted_on)}`}/>
                        </Stack>

                        <Typography variant="body2" sx={{whiteSpace: 'pre-line'}}>{listing.description}</Typography>
                        {listing.amenities && <Detail label="Amenities">{listing.amenities}</Detail>}
                        <Detail label="Host">{listing.host.name} · {listing.host.email}</Detail>
                        <Detail label="Listing contact">{formatContact(listing)}</Detail>
                        <Detail label="Hours">{formatHours(listing)}</Detail>

                        <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5} sx={{pt: 1, justifyContent: 'flex-end'}}>
                            <Button
                                variant="outlined"
                                color="error"
                                disabled={Boolean(busy)}
                                onClick={onReject}
                                aria-label={`Reject ${listing.name}`}
                                sx={{textTransform: 'none', fontWeight: 700}}
                            >
                                {DECISIONS.reject.label}
                            </Button>
                            <Button
                                variant="contained"
                                disabled={Boolean(busy)}
                                onClick={onApprove}
                                aria-label={`Approve ${listing.name}`}
                                sx={{textTransform: 'none', fontWeight: 700}}
                            >
                                {isApproving ? DECISIONS.approve.progress : DECISIONS.approve.label}
                            </Button>
                        </Stack>
                    </Stack>
                </Grid>
            </Grid>
        </Paper>
    );
}

function Detail({label, children}) {
    return (
        <Typography variant="body2">
            <Box component="span" sx={{fontWeight: 600}}>{label}: </Box>
            {children}
        </Typography>
    );
}
