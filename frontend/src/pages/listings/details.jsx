import {useEffect, useRef, useState} from 'react';
import {Link, Navigate, useNavigate, useParams} from 'react-router';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import NotFoundPage from '../../components/not-found-page.jsx';
import useAuth from '../../hooks/use-auth.js';
import useTitle from '../../hooks/use-title.js';
import {apiFetch} from '../../services/api.js';
import {RentalDetails} from '../rentals/details.jsx';
import {formatCents} from '../rentals/rental-search.js';
import {deleteListing, fetchListingDetails, formatScheduleRow, listingDetailsPath, loginAsGuest} from './listing-details.js';

export default function ListingDetailsPage() {
    const {id} = useParams();
    const path = listingDetailsPath(id);
    const [result, setResult] = useState({path: null});
    const loading = path !== null && result.path !== path;
    const notFound = path === null || (!loading && result.notFound);
    const shown = loading ? {} : result;
    useTitle(notFound ? null : shown.listing?.name ?? 'Listing');

    useEffect(() => {
        if (!path) return undefined;
        let active = true;
        fetchListingDetails(id, apiFetch).then((next) => active && setResult({path, ...next}));
        return () => {active = false;};
    }, [id, path]);

    if (notFound) return <NotFoundPage/>;
    if (shown.forbidden) return <Navigate to="/listings/error" replace/>;
    return (
        <Container maxWidth="lg" aria-busy={loading} sx={{py: {xs: 6, md: 8}}}>
            <Button component={Link} to="/listings" sx={{textTransform: 'none', fontWeight: 700, ml: -1, mb: 3}}>Back to listings</Button>
            {loading && <CircularProgressBar size={40} sx={{display: 'block', mx: 'auto', my: 4}}/>}
            {shown.error && <Alert severity="error">{shown.error}</Alert>}
            {shown.listing && <HostListing key={path} listing={shown.listing}/>}
        </Container>
    );
}

function HostListing({listing}) {
    return (
        <Stack spacing={3}>
            <Alert severity={listing.isOwner ? 'success' : 'info'} variant="filled" sx={{fontWeight: 700}}>
                {listing.isOwner ? 'You own this listing' : "You are viewing someone else's listing"}
            </Alert>
            <RentalDetails
                rental={listing}
                photoActions={<ListingActions listing={listing}/>}
                sidebar={
                    <Paper variant="outlined" sx={{p: 3, borderRadius: 3}}>
                        <Typography variant="h5" sx={{fontWeight: 700}}>{formatCents(listing.costCents)} / night</Typography>
                        <Typography color="text.secondary" sx={{mt: 1}}>Up to {listing.maxGuests} guests</Typography>
                    </Paper>
                }
                bookingTimes={listing.availability.length ? (
                    <Stack component="ul" spacing={1} sx={{pl: 3, my: 0}}>
                        {listing.availability.map((row, index) => <Typography component="li" key={index}>{formatScheduleRow(row)}</Typography>)}
                    </Stack>
                ) : 'No booking times have been set.'}
            />
        </Stack>
    );
}

function ListingActions({listing}) {
    const {logout} = useAuth();
    const navigate = useNavigate();
    const pending = useRef(false);
    const [signingOut, setSigningOut] = useState(false);
    const [error, setError] = useState('');
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const deletePending = useRef(false);

    function cancelDelete() {
        if (!deletePending.current) setConfirmDelete(false);
    }

    async function handleDelete() {
        if (deletePending.current) return;
        deletePending.current = true;
        setDeleting(true);
        await deleteListing(listing.id, apiFetch, navigate);
    }

    async function handleGuestLogin() {
        if (pending.current) return;
        pending.current = true;
        setSigningOut(true);
        try {
            await loginAsGuest(logout, navigate);
        } catch {
            pending.current = false;
            setSigningOut(false);
            setError('Could not sign out. Please try again.');
        }
    }

    if (listing.isOwner) return (
        <>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={2}>
                <Button component={Link} to={`/listings/${listing.id}/edit`} variant="contained" color="primary" sx={{textTransform: 'none'}}>Edit Listing</Button>
                <Button type="button" variant="contained" color="error" onClick={() => setConfirmDelete(true)} sx={{textTransform: 'none'}}>Delete Listing</Button>
            </Stack>
            <Dialog open={confirmDelete} onClose={cancelDelete} fullWidth maxWidth="xs" aria-labelledby="delete-listing-confirmation" aria-busy={deleting}>
                <DialogTitle id="delete-listing-confirmation" sx={{textAlign: 'center', pt: 3}}>
                    Deletion of Listing cannot be Recovered, Are you sure?
                </DialogTitle>
                <DialogActions sx={{justifyContent: 'center', px: 3, pb: 3}}>
                    <Button type="button" variant="contained" color="error" disabled={deleting} onClick={handleDelete} sx={{textTransform: 'none'}}>
                        {deleting ? 'Deleting…' : 'Yes, Delete'}
                    </Button>
                    <Button type="button" variant="contained" autoFocus disabled={deleting} onClick={cancelDelete} sx={{textTransform: 'none', color: 'common.white', bgcolor: 'grey.600', '&:hover': {bgcolor: 'grey.700'}}}>Cancel</Button>
                </DialogActions>
            </Dialog>
        </>
    );
    return (
        <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <Button type="button" variant="contained" color="success" disabled={signingOut} onClick={handleGuestLogin} sx={{textTransform: 'none', alignSelf: 'flex-start'}}>
                {signingOut ? 'Signing out…' : 'Login as Guest to Book'}
            </Button>
        </Stack>
    );
}
