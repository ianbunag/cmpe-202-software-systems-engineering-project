import {useEffect, useState} from 'react';
import {Link, useLocation} from 'react-router';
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
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {apiFetch} from '../../services/api.js';
import {formatCents, formatStayDate} from '../rentals/rental-search.js';
import {
    BOOKINGS_PATH, CANCEL_REQUEST_BODY, bookingRequestPath, cancelFailureMessage, groupBookings, nightsBetween, pluralize,
    rentalPath, statusLabel,
} from './bookings.js';

const SECTIONS = [
    {key: 'upcoming', title: 'Upcoming stays'},
    {key: 'past', title: 'Past stays'},
    {key: 'canceled', title: 'Canceled bookings'},
];
const BUTTON_SX = {textTransform: 'none', fontWeight: 700};

export default function BookingsPage() {
    useTitle('My Bookings');
    // Bumping the version refetches the list, so the page always shows what the server stored.
    const [version, setVersion] = useState(0);
    const [result, setResult] = useState({version: null});
    const [cancelTarget, setCancelTarget] = useState(null);
    // A booking made on the details page arrives with a confirmation message.
    const [notice, setNotice] = useState(useLocation().state?.notice ?? null);
    const loading = result.version !== version;

    useEffect(() => {
        let active = true;
        fetchBookings().then((next) => active && setResult({version, ...next}));
        return () => {
            active = false;
        };
    }, [version]);

    const onCanceled = (booking) => {
        setCancelTarget(null);
        setNotice(`Your booking at ${booking.listing.name} was canceled.`);
        setVersion((current) => current + 1);
    };

    return (
        <Container maxWidth="md" aria-busy={loading} sx={{py: {xs: 6, md: 8}}}>
            <Typography variant="h4" component="h1" sx={{fontWeight: 800, mb: 1}}>My Bookings</Typography>
            <Typography color="text.secondary" sx={{mb: 4}}>View your stays and cancel upcoming reservations.</Typography>
            {notice && <Alert severity="success" role="status" onClose={() => setNotice(null)} sx={{mb: 3}}>{notice}</Alert>}
            {loading && result.version === null && <CircularProgressBar size={40} sx={{display: 'block', mx: 'auto', my: 4}}/>}
            {result.error && <Alert severity="error">{result.error}</Alert>}
            {result.bookings && <BookingSections bookings={result.bookings} onCancel={setCancelTarget}/>}
            {cancelTarget && (
                <CancelDialog booking={cancelTarget} onClose={() => setCancelTarget(null)} onCanceled={onCanceled}/>
            )}
        </Container>
    );
}

function BookingSections({bookings, onCancel}) {
    if (!bookings.length) {
        return (
            <Stack spacing={2} sx={{alignItems: 'flex-start'}}>
                <Typography>You don&apos;t have any bookings yet.</Typography>
                <Button component={Link} to="/rentals" variant="contained" sx={BUTTON_SX}>Find a rental</Button>
            </Stack>
        );
    }
    const groups = groupBookings(bookings);

    return (
        <Stack spacing={5}>
            {SECTIONS.filter(({key}) => groups[key].length).map(({key, title}) => (
                <Box component="section" key={key} aria-labelledby={`bookings-${key}`}>
                    <Typography id={`bookings-${key}`} variant="h6" component="h2" sx={{fontWeight: 700, mb: 2}}>{title}</Typography>
                    <Stack spacing={2}>
                        {groups[key].map((booking) => <BookingCard key={booking.id} booking={booking} onCancel={onCancel}/>)}
                    </Stack>
                </Box>
            ))}
        </Stack>
    );
}

function BookingCard({booking, onCancel}) {
    const {listing} = booking;
    const listingPath = rentalPath(listing);
    const nights = nightsBetween(booking.checkInDate, booking.checkOutDate);

    return (
        <Paper component="article" elevation={0} sx={{p: 3, borderRadius: 3, border: 1, borderColor: 'divider'}}>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={2} sx={{justifyContent: 'space-between'}}>
                <Box>
                    <Typography variant="h6" component="h3" sx={{fontWeight: 700}}>
                        {listingPath ? <Link to={listingPath}>{listing.name}</Link> : listing.name}
                    </Typography>
                    <Typography color="text.secondary">
                        {listing.city}, {listing.state}{!listingPath && ' · No longer listed'}
                    </Typography>
                    <Typography sx={{mt: 1}}>
                        Check-in {formatStayDate(booking.checkInDate)} · Check-out {formatStayDate(booking.checkOutDate)}
                    </Typography>
                    <Typography color="text.secondary">
                        {pluralize(nights, 'night')} · {pluralize(booking.guests, 'guest')} · Total {formatCents(booking.totalCostCents)}
                    </Typography>
                    {booking.canceledOn && (
                        <Typography variant="body2" color="text.secondary">
                            Canceled {formatStayDate(booking.canceledOn.slice(0, 10))}
                        </Typography>
                    )}
                </Box>
                <Stack spacing={1} sx={{alignItems: {xs: 'flex-start', sm: 'flex-end'}, flexShrink: 0}}>
                    <Chip size="small" label={statusLabel(booking.status)}/>
                    {booking.canCancel && (
                        <Button variant="outlined" color="error" onClick={() => onCancel(booking)} sx={BUTTON_SX}>
                            Cancel booking
                        </Button>
                    )}
                </Stack>
            </Stack>
        </Paper>
    );
}

function CancelDialog({booking, onClose, onCanceled}) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(null);

    const confirm = async () => {
        setPending(true);
        setError(null);
        const outcome = await requestCancel(booking.id);
        if (outcome.booking) return onCanceled(outcome.booking);
        setPending(false);
        setError(outcome.error);
    };

    return (
        <Dialog open onClose={pending ? undefined : onClose} aria-labelledby="cancel-booking-title">
            <DialogTitle id="cancel-booking-title">Cancel this booking?</DialogTitle>
            <DialogContent>
                <DialogContentText>
                    {booking.listing.name}, {formatStayDate(booking.checkInDate)} – {formatStayDate(booking.checkOutDate)}.
                    A canceled booking can&apos;t be restored.
                </DialogContentText>
                {error && <Alert severity="error" sx={{mt: 2}}>{error}</Alert>}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={pending} sx={BUTTON_SX}>Keep booking</Button>
                <Button onClick={confirm} disabled={pending} color="error" variant="contained" sx={BUTTON_SX}>
                    {pending ? 'Canceling…' : 'Cancel booking'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

async function fetchBookings() {
    try {
        const response = await apiFetch(BOOKINGS_PATH);
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success || !Array.isArray(body.bookings)) {
            return {error: body?.message || 'Your bookings could not be loaded. Please try again.'};
        }
        return {bookings: body.bookings};
    } catch {
        return {error: 'Your bookings could not be loaded. Check your connection and try again.'};
    }
}

async function requestCancel(id) {
    const path = bookingRequestPath(id);
    if (!path) return {error: cancelFailureMessage(404)};
    try {
        const response = await apiFetch(path, {
            method: 'PATCH',
            headers: {'Content-Type': 'application/json'},
            body: CANCEL_REQUEST_BODY,
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) return {error: cancelFailureMessage(response.status, body)};
        return {booking: body.booking};
    } catch {
        return {error: 'The booking could not be canceled. Check your connection and try again.'};
    }
}
