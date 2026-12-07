import {useEffect, useState} from 'react';
import {Link, useNavigate, useParams, useSearchParams} from 'react-router';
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
import Rating from '@mui/material/Rating';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import NotFoundPage from '../../components/not-found-page.jsx';
import useTitle from '../../hooks/use-title.js';
import {BOOKINGS_PATH, bookFailureMessage, toBookingRequest} from '../bookings/bookings.js';
import {apiFetch} from '../../services/api.js';
import RentalPhotos from './rental-photos.jsx';
import RentalsMap, {getValidCoordinates} from './rentals-map.jsx';
import {
    formatCents, formatStayDate, formatTime, formatWindow, hasSearch, isListingId, rentalRequestPath, toStayQuery,
} from './rental-search.js';

export default function RentalDetailsPage() {
    const {id} = useParams();
    const [searchParams] = useSearchParams();
    const requestPath = isListingId(id) ? rentalRequestPath(id, toStayQuery(searchParams)) : null;
    const [result, setResult] = useState({path: null});
    const loading = requestPath !== null && result.path !== requestPath;
    const notFound = requestPath === null || (!loading && result.notFound);
    const shown = loading ? {} : result;
    // NotFoundPage sets its own title, so this one stays out of the way on a 404.
    useTitle(notFound ? null : shown.rental?.name ?? 'Rental Details');

    useEffect(() => {
        if (!requestPath) return undefined;
        let active = true;
        fetchRental(requestPath).then((next) => active && setResult({path: requestPath, ...next}));
        return () => {
            active = false;
        };
    }, [requestPath]);

    if (notFound) return <NotFoundPage/>;
    const searchPath = hasSearch(searchParams) ? `/rentals?${searchParams.toString()}` : '/rentals';

    return (
        <Container maxWidth="lg" aria-busy={loading} sx={{py: {xs: 6, md: 8}}}>
            <Button component={Link} to={searchPath} sx={{textTransform: 'none', fontWeight: 700, ml: -1, mb: 3}}>
                Back to search
            </Button>
            {loading && <CircularProgressBar size={40} sx={{display: 'block', mx: 'auto', my: 4}}/>}
            {shown.error && <Alert severity="error">{shown.error}</Alert>}
            {shown.rental && <RentalDetails key={requestPath} rental={shown.rental} stay={shown.stay}/>}
        </Container>
    );
}

export function RentalDetails({rental, stay, photoActions = null, sidebar = null, bookingTimes = null}) {
    const {address, contact, operatingHours} = rental;
    const hasCoordinates = Boolean(getValidCoordinates(rental));

    return (
        <Stack spacing={4}>
            <Box>
                <Typography variant="h4" component="h1" sx={{fontWeight: 800}}>{rental.name}</Typography>
                <Typography color="text.secondary">
                    {address.streetAddress}, {address.city}, {address.state} {address.zipCode}
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap: 'wrap', mt: 1.5}}>
                    <Chip size="small" label={'$'.repeat(rental.costRating)} aria-label={`Cost rating ${rental.costRating} of 4`}/>
                    <Chip size="small" label={ratingLabel(rental)}/>
                    <Chip size="small" label={`Booked ${rental.timesBooked} ${rental.timesBooked === 1 ? 'time' : 'times'}`}/>
                    <Chip size="small" label={`Up to ${rental.maxGuests} guests`}/>
                </Stack>
            </Box>

            <Grid container spacing={4}>
                <Grid size={{xs: 12, md: 7}}>
                    <RentalPhotos name={rental.name} photos={rental.photos} autoPlay/>
                    {photoActions && <Box sx={{mt: 2}}>{photoActions}</Box>}
                </Grid>
                <Grid size={{xs: 12, md: 5}}>
                    {sidebar || <BookingPanel rental={rental} stay={stay}/>}
                </Grid>
            </Grid>

            <Section title="About this home">{rental.description}</Section>
            <Section title="Amenities">{rental.amenities || 'None listed'}</Section>
            <Section title="Location">
                <Typography color="text.secondary">
                    {address.streetAddress}, {address.city}, {address.state} {address.zipCode}
                </Typography>
                {hasCoordinates && (
                    <Box sx={{mt: 2, height: {xs: 320, md: 400}, width: '100%'}}>
                        <RentalsMap rentals={[rental]} />
                    </Box>
                )}
            </Section>
            <Section title="Contact">
                {contact.phoneNumber}{contact.email && ` · ${contact.email}`}
            </Section>
            <Section title="Operating hours">
                Check-in {formatTime(rental.checkInTime)} · Check-out {formatTime(rental.checkOutTime)}
                {operatingHours && ` · Host available ${formatTime(operatingHours.start)} – ${formatTime(operatingHours.end)}`}
            </Section>
            <Section title="Available booking times">{bookingTimes ?? bookingTimesText(rental, stay)}</Section>
            <Section title="Reviews and ratings">
                <Typography>{ratingLabel(rental)}</Typography>
                <ReviewList reviews={rental.reviews ?? []}/>
            </Section>
        </Stack>
    );
}

function BookingPanel({rental, stay}) {
    const [confirming, setConfirming] = useState(false);

    return (
        <Paper component="section" aria-label="Booking" elevation={0} sx={{p: 3, borderRadius: 3, border: 1, borderColor: 'divider'}}>
            <Stack spacing={2}>
                <Box>
                    <Typography component="span" variant="h5" sx={{fontWeight: 700}}>{formatCents(rental.costCents)}</Typography>
                    <Typography component="span" color="text.secondary"> / night</Typography>
                    {stay && (
                        <>
                            <Typography variant="body2" color="text.secondary">
                                {formatCents(rental.totalCostCents)} for {stay.nights} {stay.nights === 1 ? 'night' : 'nights'}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {formatStayDate(stay.checkInDate)} – {formatStayDate(stay.checkOutDate)} · {stay.guests} {stay.guests === 1 ? 'guest' : 'guests'}
                            </Typography>
                        </>
                    )}
                </Box>
                <BookingAction rental={rental} stay={stay} onBook={() => setConfirming(true)}/>
            </Stack>
            {confirming && <BookStayDialog rental={rental} stay={stay} onClose={() => setConfirming(false)}/>}
        </Paper>
    );
}

function BookStayDialog({rental, stay, onClose}) {
    const navigate = useNavigate();
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(null);

    const confirm = async () => {
        setPending(true);
        setError(null);
        const outcome = await requestBooking(rental.id, stay);
        if (outcome.booking) {
            return navigate('/bookings', {state: {notice: `Your stay at ${rental.name} is booked.`}});
        }
        setPending(false);
        setError(outcome.error);
    };

    return (
        <Dialog open onClose={pending ? undefined : onClose} aria-labelledby="book-stay-title">
            <DialogTitle id="book-stay-title">Confirm your booking</DialogTitle>
            <DialogContent>
                <DialogContentText>
                    {rental.name}, {formatStayDate(stay.checkInDate)} – {formatStayDate(stay.checkOutDate)} ·{' '}
                    {stay.guests} {stay.guests === 1 ? 'guest' : 'guests'} · Total {formatCents(rental.totalCostCents)}.
                    No payment is taken online.
                </DialogContentText>
                {error && <Alert severity="error" sx={{mt: 2}}>{error}</Alert>}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={pending} sx={{textTransform: 'none', fontWeight: 700}}>Go back</Button>
                <Button onClick={confirm} disabled={pending} variant="contained" sx={{textTransform: 'none', fontWeight: 700}}>
                    {pending ? 'Booking…' : 'Confirm booking'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

function BookingAction({rental, stay, onBook}) {
    const sx = {textTransform: 'none', fontWeight: 700};
    if (!stay) return <Button component={Link} to="/rentals" variant="contained" sx={sx}>Choose dates</Button>;
    if (rental.isAvailable) return <Button variant="contained" onClick={onBook} sx={sx}>Book</Button>;
    return (
        <Button variant="contained" disabled sx={sx}>
            {stay.guests > rental.maxGuests ? 'Too many guests for this home' : 'Unavailable for these dates'}
        </Button>
    );
}

function Section({title, children}) {
    return (
        <Box component="section">
            <Typography variant="h6" component="h2" sx={{fontWeight: 700, mb: 0.5}}>{title}</Typography>
            {typeof children === 'string' ? (
                <Typography sx={{whiteSpace: 'pre-line'}}>{children}</Typography>
            ) : (
                <Box>{children}</Box>
            )}
        </Box>
    );
}

function ReviewList({reviews}) {
    if (!reviews.length) return null;

    return (
        <Stack component="ul" spacing={2} sx={{listStyle: 'none', p: 0, m: 0, mt: 2}}>
            {reviews.map((review) => (
                <Box component="li" key={review.id} sx={{borderTop: 1, borderColor: 'divider', pt: 2}}>
                    <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                        <Typography sx={{fontWeight: 700}}>{review.reviewerName}</Typography>
                        <Rating value={review.rating} readOnly size="small" aria-label={`${review.rating} out of 5 stars`}/>
                        <Typography variant="body2" color="text.secondary">
                            {formatStayDate(review.createdAt.slice(0, 10))}
                        </Typography>
                    </Stack>
                    <Typography sx={{whiteSpace: 'pre-line', mt: 0.5}}>{review.comment}</Typography>
                </Box>
            ))}
        </Stack>
    );
}

function ratingLabel(rental) {
    return rental.rating === null ? 'No reviews yet' : `${rental.rating.toFixed(1)} ★ (${rental.reviewCount})`;
}

function bookingTimesText(rental, stay) {
    if (!stay) return 'Choose dates to see booking times.';
    const times = rental.availableTimes.length ? rental.availableTimes.map(formatWindow).join(', ') : 'No booking times';
    return `${formatStayDate(stay.checkInDate)}: ${times}`;
}

async function fetchRental(path) {
    try {
        const response = await apiFetch(path);
        if (response.status === 404) return {notFound: true};
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) {
            return {error: body?.message || 'This rental could not be loaded. Please try again.'};
        }
        return {rental: body.rental, stay: body.stay};
    } catch {
        return {error: 'This rental could not be loaded. Check your connection and try again.'};
    }
}

async function requestBooking(rentalId, stay) {
    try {
        const response = await apiFetch(BOOKINGS_PATH, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(toBookingRequest(rentalId, stay)),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) return {error: bookFailureMessage(response.status, body)};
        return {booking: body.booking};
    } catch {
        return {error: 'The booking could not be created. Check your connection and try again.'};
    }
}
