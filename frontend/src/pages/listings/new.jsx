import {useCallback, useRef, useState} from 'react';
import {Link} from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useTitle from '../../hooks/use-title.js';
import AddressAutocomplete from './address-autocomplete.jsx';
import ListingPhotos from './listing-photos.jsx';
import {buildListingInput, createListingValues, FIELD_LIMITS, validateListing} from './listing-form.js';

const ADDRESS_FIELDS = ['street_address', 'city', 'state', 'zip_code'];

export default function NewListingPage() {
    useTitle('New Listing');
    const form = useRef(null);
    const [values, setValues] = useState(createListingValues);
    const [touched, setTouched] = useState({});
    const [attempted, setAttempted] = useState(false);
    const [validatedListing, setValidatedListing] = useState(null);
    const errors = validateListing(values);

    function updateField(name, value) {
        setValues((previous) => ({
            ...previous,
            [name]: value,
            ...(ADDRESS_FIELDS.includes(name) ? {latitude: null, longitude: null, place_id: ''} : {}),
        }));
        setValidatedListing(null);
    }

    const selectAddress = useCallback((address) => {
        setValues((previous) => ({...previous, ...address}));
        setTouched((previous) => ({...previous, ...Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, true]))}));
        setValidatedListing(null);
    }, []);

    function touch(name) {
        setTouched((previous) => ({...previous, [name]: true}));
    }

    function field(name, label, {size = 12, helperText, inputProps = {}, ...props} = {}) {
        const error = (attempted || touched[name]) && errors[name];
        return (
            <Grid size={{xs: 12, sm: size}}>
                <TextField
                    id={`listing-${name}`}
                    name={name}
                    label={label}
                    value={values[name]}
                    fullWidth
                    onChange={(event) => updateField(name, event.target.value)}
                    onBlur={() => touch(name)}
                    error={Boolean(error)}
                    helperText={error || helperText}
                    slotProps={{
                        htmlInput: {maxLength: FIELD_LIMITS[name], ...inputProps},
                        ...(props.type === 'time' ? {inputLabel: {shrink: true}} : {}),
                        ...(name === 'cost' ? {input: {startAdornment: <InputAdornment position="start">$</InputAdornment>}} : {}),
                    }}
                    {...props}
                />
            </Grid>
        );
    }

    function handleSubmit(event) {
        event.preventDefault();
        setAttempted(true);
        if (Object.keys(errors).length) {
            setValidatedListing(null);
            requestAnimationFrame(() => form.current?.querySelector('[aria-invalid="true"]')?.focus());
            return;
        }
        setValidatedListing(buildListingInput(values));
    }

    return (
        <Container maxWidth="md" sx={{py: {xs: 6, md: 10}}}>
            <Typography variant="h4" component="h1" sx={{fontWeight: 800, mb: 1}}>
                New Listing
            </Typography>
            <Typography color="text.secondary" sx={{mb: 4}}>
                Tell guests about your property. Fields marked with * are required.
            </Typography>
            <Paper
                ref={form}
                component="form"
                aria-label="New listing"
                noValidate
                onSubmit={handleSubmit}
                elevation={0}
                sx={{
                    p: {xs: 3, sm: 5},
                    borderRadius: 3,
                    border: 1,
                    borderColor: 'divider',
                }}
            >
                <Stack spacing={4} divider={<Divider/>}>
                    <FormSection title="Property details">
                        <Grid container spacing={3}>
                            {field('name', 'Property name', {required: true, helperText: 'A short, descriptive name (up to 200 characters).'})}
                            {field('description', 'Description', {required: true, multiline: true, minRows: 4})}
                            {field('amenities', 'Amenities (optional)', {multiline: true, minRows: 3, helperText: 'For example: Wi-Fi, parking, kitchen, pool, accessible entrance.'})}
                            {field('cost', 'Cost per night (USD)', {required: true, size: 6, inputProps: {inputMode: 'decimal', maxLength: 17}, helperText: 'Enter an amount with up to 2 decimal places.'})}
                            {field('max_guests', 'Maximum guests', {required: true, size: 6, inputProps: {inputMode: 'numeric', maxLength: 10}, helperText: 'A positive whole number.'})}
                        </Grid>
                    </FormSection>

                    <FormSection title="Photos">
                        <ListingPhotos
                            files={values.photos}
                            error={(attempted || touched.photos) ? errors.photos : ''}
                            onChange={(files) => {updateField('photos', files); touch('photos');}}
                            onBlur={() => touch('photos')}
                        />
                    </FormSection>

                    <FormSection title="Location data">
                        <Grid container spacing={3}>
                            <Grid size={12}>
                                <AddressAutocomplete
                                    value={values.street_address}
                                    onInputChange={(value) => updateField('street_address', value)}
                                    onSelect={selectAddress}
                                    onBlur={() => touch('street_address')}
                                    error={(attempted || touched.street_address) ? errors.street_address : ''}
                                />
                            </Grid>
                            {field('city', 'City', {required: true, size: 6, autoComplete: 'address-level2'})}
                            {field('state', 'State', {required: true, size: 6, autoComplete: 'address-level1'})}
                            {field('zip_code', 'ZIP code', {required: true, size: 6, autoComplete: 'postal-code', helperText: '5-digit ZIP code or ZIP+4.'})}
                        </Grid>
                        {values.place_id && <Typography variant="body2" color="text.secondary" sx={{mt: 2}}>Map location selected. Review the address and add any unit number.</Typography>}
                        {(errors.latitude || errors.longitude || errors.place_id) && <Alert severity="error" sx={{mt: 2}}>{errors.latitude || errors.longitude || errors.place_id}</Alert>}
                    </FormSection>

                    <FormSection title="Contact information">
                        <Grid container spacing={3}>
                            {field('phone_number', 'Contact phone', {required: true, size: 6, type: 'tel', autoComplete: 'tel', helperText: 'Include the country code for international numbers.'})}
                            {field('email', 'Contact email (optional)', {size: 6, type: 'email', autoComplete: 'email'})}
                        </Grid>
                    </FormSection>

                    <FormSection title="Hours">
                        <Typography variant="body2" color="text.secondary" sx={{mb: 3}}>
                            Use local property time. Operating hours are optional; enter both opening and closing times if provided.
                            Check-in and check-out hours may span an overnight stay.
                        </Typography>
                        <Grid container spacing={3}>
                            {field('operating_hours_start', 'Operating hours — opens', {size: 6, type: 'time', inputProps: {step: 60}})}
                            {field('operating_hours_end', 'Operating hours — closes', {size: 6, type: 'time', inputProps: {step: 60}})}
                            {field('check_in_time', 'Check-in hour', {required: true, size: 6, type: 'time', inputProps: {step: 60}})}
                            {field('check_out_time', 'Check-out hour', {required: true, size: 6, type: 'time', inputProps: {step: 60}})}
                        </Grid>
                    </FormSection>

                    <Box>
                        {attempted && Object.keys(errors).length > 0 && <Alert severity="error" sx={{mb: 3}}>Please correct the highlighted fields.</Alert>}
                        {validatedListing && <Alert severity="success" role="status" sx={{mb: 3}}>The details for {validatedListing.listing.name} are valid. Your listing has not been saved.</Alert>}
                        <Stack direction={{xs: 'column', sm: 'row'}} spacing={2}>
                            <Button type="submit" variant="contained" size="large" sx={{textTransform: 'none', fontWeight: 700}}>Check details</Button>
                            <Button component={Link} to="/listings" color="inherit" size="large" sx={{textTransform: 'none'}}>Cancel</Button>
                        </Stack>
                    </Box>
                </Stack>
            </Paper>
        </Container>
    );
}

function FormSection({title, children}) {
    return (
        <Box component="section" aria-label={title}>
            <Typography variant="h6" component="h2" sx={{fontWeight: 700, mb: 3}}>{title}</Typography>
            {children}
        </Box>
    );
}
