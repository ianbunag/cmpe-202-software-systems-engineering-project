import {Link} from 'react-router';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import MuiLink from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import RentalPhotos from './rental-photos.jsx';
import {formatCents, formatTime, formatWindow} from './rental-search.js';

export default function RentalCard({rental, nights, searchQuery, selected = false, onSelect = null}) {
    const detailsPath = `/rentals/${rental.id}?${searchQuery}`;
    const {address, contact, operatingHours} = rental;

    return (
        <Paper
            component="article"
            aria-labelledby={`rental-${rental.id}-name`}
            elevation={0}
            onMouseEnter={() => onSelect?.(rental.id)}
            sx={{
                p: 3,
                borderRadius: 3,
                border: 1,
                borderColor: selected ? 'primary.main' : 'divider',
                boxShadow: selected ? 2 : 0,
                transition: 'border-color 0.2s, box-shadow 0.2s',
            }}
        >
            <Grid container spacing={3}>
                <Grid size={{xs: 12, md: 4}}>
                    <RentalPhotos name={rental.name} photos={rental.photos}/>
                </Grid>
                <Grid size={{xs: 12, md: 8}}>
                    <Stack spacing={1.5}>
                        <Box>
                            <MuiLink
                                id={`rental-${rental.id}-name`}
                                component={Link}
                                to={detailsPath}
                                variant="h6"
                                underline="hover"
                                color="text.primary"
                                sx={{fontWeight: 700}}
                            >
                                {rental.name}
                            </MuiLink>
                            <Typography variant="body2" color="text.secondary">
                                {address.streetAddress}, {address.city}, {address.state} {address.zipCode}
                            </Typography>
                        </Box>

                        <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap: 'wrap'}}>
                            <Chip size="small" label={'$'.repeat(rental.costRating)} aria-label={`Cost rating ${rental.costRating} of 4`}/>
                            <Chip size="small" label={rental.rating === null ? 'No reviews yet' : `${rental.rating.toFixed(1)} ★ (${rental.reviewCount})`}/>
                            <Chip size="small" label={`Booked ${rental.timesBooked} ${rental.timesBooked === 1 ? 'time' : 'times'}`}/>
                            <Chip size="small" label={`Up to ${rental.maxGuests} guests`}/>
                        </Stack>

                        {rental.amenities && <Detail label="Amenities">{rental.amenities}</Detail>}
                        <Detail label="Contact">
                            {contact.phoneNumber}{contact.email && ` · ${contact.email}`}
                        </Detail>
                        <Detail label="Hours">
                            Check-in {formatTime(rental.checkInTime)} · Check-out {formatTime(rental.checkOutTime)}
                            {operatingHours && ` · Host available ${formatTime(operatingHours.start)} – ${formatTime(operatingHours.end)}`}
                        </Detail>
                        <Detail label="Available on check-in day">
                            {rental.availableTimes.length ? rental.availableTimes.map(formatWindow).join(', ') : 'No booking times'}
                        </Detail>

                        <Stack direction={{xs: 'column', sm: 'row'}} spacing={2} sx={{alignItems: {sm: 'center'}, justifyContent: 'space-between', pt: 1}}>
                            <Box>
                                <Typography component="span" variant="h6" sx={{fontWeight: 700}}>{formatCents(rental.costCents)}</Typography>
                                <Typography component="span" color="text.secondary"> / night</Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {formatCents(rental.totalCostCents)} for {nights} {nights === 1 ? 'night' : 'nights'}
                                </Typography>
                            </Box>
                            <Box>
                                {rental.isAvailable
                                    ? <Button component={Link} to={detailsPath} variant="contained" sx={{textTransform: 'none', fontWeight: 700}}>Book</Button>
                                    : <Button variant="contained" disabled sx={{textTransform: 'none', fontWeight: 700}}>Unavailable for these dates</Button>}
                            </Box>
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
