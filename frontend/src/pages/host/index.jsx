import {useState} from 'react';
import {Link, Navigate} from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {formatStayDate} from '../rentals/rental-search.js';
import {dashboardPaths, formatMoney, PERIOD_OPTIONS} from './host-dashboard.js';
import ListingStatus from './listing-status.jsx';
import useHostData from './use-host-data.js';

export default function HostDashboardPage() {
    useTitle('Host Dashboard');
    const [days, setDays] = useState(30);
    const [zipInput, setZipInput] = useState('');
    const [zip, setZip] = useState('');
    const result = useHostData(dashboardPaths(days, zip));
    const analytics = result.data?.[0].analytics;
    const bookings = result.data?.[1].bookings;
    const zipError = zipInput !== '' && !/^\d{5}$/.test(zipInput);
    if (result.forbidden) return <Navigate to="/listings/error" replace/>;
    return (
        <Container maxWidth="lg" sx={{py: {xs: 4, md: 6}}} aria-busy={Boolean(result.loading)}>
            <Stack spacing={3}>
                <Stack direction={{xs: 'column', sm: 'row'}} spacing={2} sx={{justifyContent: 'space-between'}}>
                    <Box><Typography variant="h4" component="h1" fontWeight={800}>Host Dashboard</Typography>
                        <Typography color="text.secondary">Your properties, guests, and booking performance.</Typography></Box>
                    <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                        <Button component={Link} to="/listings" variant="outlined">Manage Listings</Button>
                        <Button component={Link} to="/listings/new" variant="contained">New Listing</Button>
                    </Stack>
                </Stack>
                <Paper variant="outlined" sx={{p: 3, borderRadius: 3}}>
                    <Stack direction={{xs: 'column', sm: 'row'}} spacing={3}>
                        <Box><Typography id="host-period-label" variant="body2" sx={{mb: 1}}>Period</Typography>
                            <ToggleButtonGroup exclusive aria-labelledby="host-period-label" value={days} onChange={(_, value) => value !== null && setDays(value)}>
                                {PERIOD_OPTIONS.map((value) => <ToggleButton value={value} key={value}>{value} days</ToggleButton>)}
                            </ToggleButtonGroup>
                        </Box>
                        <TextField label="ZIP code" value={zipInput} error={zipError} helperText={zipError ? 'Enter all 5 digits to apply a ZIP filter.' : 'Leave blank for all ZIP codes.'}
                            slotProps={{htmlInput: {inputMode: 'numeric', maxLength: 5}}}
                            onChange={(event) => {
                                const value = event.target.value.replace(/\D/g, '').slice(0, 5);
                                setZipInput(value); if (value === '' || /^\d{5}$/.test(value)) setZip(value);
                            }}/>
                    </Stack>
                </Paper>
                {result.loading && <CircularProgressBar size={40} sx={{alignSelf: 'center', my: 4}}/>}
                {result.error && <Alert severity="error" action={<Button color="inherit" onClick={result.retry}>Try again</Button>}>{result.error}</Alert>}
                {analytics && <>
                    <Typography variant="body2" color="text.secondary">
                        As of {formatStayDate(analytics.as_of)} (UTC) · {analytics.zip_code ? `ZIP ${analytics.zip_code}` : 'All ZIP codes'}.
                        {' '}Occupied nights: {formatStayDate(analytics.windows.occupied.start)} – {formatStayDate(analytics.windows.occupied.end)}.
                        {' '}Reserved nights: {formatStayDate(analytics.windows.reserved.start)} – {formatStayDate(analytics.windows.reserved.end)}.
                        {' '}Listing counts reflect current inventory.
                    </Typography>
                    <SummaryCards analytics={analytics}/>
                    <ZipBreakdown rows={analytics.zip_codes}/>
                    <Typography variant="body2" color="text.secondary">Existing reservations remain listed and counted when a property is removed. Canceled bookings are excluded from current and upcoming stays.</Typography>
                    <BookingSection key={`current-${days}-${zip}`} title="Current stays" bookings={bookings.filter((booking) => booking.status === 'current')}/>
                    <BookingSection key={`upcoming-${days}-${zip}`} title={`Upcoming bookings · next ${days} days`} bookings={bookings.filter((booking) => booking.status === 'upcoming')}/>
                </>}
            </Stack>
        </Container>
    );
}

function SummaryCards({analytics: {listing_counts: counts, nights, booking_counts: bookings}}) {
    const cards = [
        ['Total listings', counts.total], ['Approved', counts.approved], ['Pending approval', counts.pending], ['Removed', counts.removed],
        ['Occupied nights', nights.occupied], ['Reserved nights', nights.reserved], ['Current stays', bookings.current], ['Upcoming bookings', bookings.upcoming],
    ];
    return <Grid container spacing={2}>{cards.map(([label, value]) => (
        <Grid key={label} size={{xs: 6, md: 3}}><Paper variant="outlined" sx={{p: 2.5, borderRadius: 3, height: '100%', boxSizing: 'border-box'}}>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
            <Typography variant="h4" component="p" fontWeight={800}>{value.toLocaleString()}</Typography>
        </Paper></Grid>
    ))}</Grid>;
}

function ZipBreakdown({rows}) {
    const labels = ['ZIP code', 'Listings', 'Approved', 'Pending', 'Removed', 'Current stays', 'Upcoming', 'Occupied nights', 'Reserved nights'];
    return <Paper variant="outlined" sx={{borderRadius: 3, overflow: 'hidden'}}>
        <Typography variant="h6" component="h2" sx={{p: 2.5, fontWeight: 700}}>Rentals and bookings by ZIP code</Typography>
        <TableContainer><Table size="small" aria-label="Rentals and bookings by ZIP code">
            <TableHead><TableRow>{labels.map((label, index) => <TableCell key={label} align={index ? 'right' : 'left'} sx={{fontWeight: 700}}>{label}</TableCell>)}</TableRow></TableHead>
            <TableBody>{!rows.length && <TableRow><TableCell colSpan={labels.length} sx={{py: 4}}>No properties match this ZIP filter. Add a listing or clear the filter.</TableCell></TableRow>}
                {rows.map((row) => <TableRow key={row.zip_code}><TableCell>{row.zip_code}</TableCell>
                    {[row.listing_counts.total, row.listing_counts.approved, row.listing_counts.pending, row.listing_counts.removed, row.booking_counts.current, row.booking_counts.upcoming, row.nights.occupied, row.nights.reserved]
                        .map((value, index) => <TableCell key={index} align="right">{value.toLocaleString()}</TableCell>)}
                </TableRow>)}
            </TableBody>
        </Table></TableContainer>
    </Paper>;
}

function BookingSection({title, bookings}) {
    const [page, setPage] = useState(0);
    const shownPage = Math.min(page, Math.max(0, Math.ceil(bookings.length / 10) - 1));
    return <Paper component="section" variant="outlined" sx={{borderRadius: 3, overflow: 'hidden'}}>
        <Typography variant="h6" component="h2" sx={{p: 2.5, fontWeight: 700}}>{title} ({bookings.length})</Typography>
        <TableContainer><Table aria-label={title}>
            <TableHead><TableRow>{['Property / ZIP', 'Customer', 'Check-in / Check-out', 'Guests', 'Booking total'].map((label) => <TableCell key={label} sx={{fontWeight: 700}}>{label}</TableCell>)}</TableRow></TableHead>
            <TableBody>{!bookings.length && <TableRow><TableCell colSpan={5} sx={{py: 4}}>No {title.toLowerCase()} to display.</TableCell></TableRow>}
                {bookings.slice(shownPage * 10, shownPage * 10 + 10).map((booking) => <TableRow key={booking.id}>
                    <TableCell><Stack spacing={1} sx={{alignItems: 'flex-start'}}>
                        {booking.listing_status === 'removed' ? <Typography fontWeight={600}>{booking.listing_name}</Typography> : <Link to={`/listings/${booking.listing_id}`}>{booking.listing_name}</Link>}
                        <Typography variant="body2">{booking.zip_code}</Typography>
                        <ListingStatus status={booking.listing_status} role={booking.deleted_by_role}/>
                    </Stack></TableCell>
                    <TableCell><Typography variant="body2">{booking.customer.name}</Typography><Typography variant="body2">{booking.customer.email}</Typography></TableCell>
                    <TableCell>{formatStayDate(booking.check_in_date)}<br/>{formatStayDate(booking.check_out_date)}</TableCell>
                    <TableCell>{booking.number_of_guests}</TableCell><TableCell>{formatMoney(booking.cost_cents)}</TableCell>
                </TableRow>)}
            </TableBody>
        </Table></TableContainer>
        <TablePagination component="div" count={bookings.length} page={shownPage} rowsPerPage={10} rowsPerPageOptions={[10]} onPageChange={(_, value) => setPage(value)}/>
    </Paper>;
}
