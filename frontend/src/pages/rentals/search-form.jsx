import {useCallback, useState} from 'react';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import AddressAutocomplete from './address-autocomplete.jsx';
import {createSearchValues, hasSearch, localDate, MAX_GUESTS, MAX_STAY_NIGHTS, TEXT_LIMITS, validateSearch} from './rental-search.js';

export default function SearchForm({params, serverErrors = {}, onSearch, onClear = null}) {
    const [values, setValues] = useState(() => createSearchValues(params));
    const [attempted, setAttempted] = useState(false);
    const errors = validateSearch(values);
    const today = localDate();

    const hasFilters = hasSearch(params) || Boolean(
        values.checkInDate || values.address || values.city || values.state || values.zipCode
        || values.checkInTime || values.nights !== '1' || values.guests !== '1' || !values.availableOnly,
    );

    function updateField(name, value) {
        setValues((previous) => ({
            ...previous,
            [name]: value,
            ...(name === 'city' || name === 'state' || name === 'zipCode' ? {latitude: '', longitude: ''} : {}),
        }));
    }

    const handleAddressSelect = useCallback((placeAddress, prediction) => {
        const addressText = (typeof prediction?.text?.toString === 'function' && prediction.text.toString())
            || prediction?.description
            || placeAddress.street_address
            || '';
        setValues((previous) => ({
            ...previous,
            address: addressText,
            city: placeAddress.city || previous.city,
            state: placeAddress.state || previous.state,
            zipCode: placeAddress.zip_code || previous.zipCode,
            latitude: placeAddress.latitude !== null && placeAddress.latitude !== undefined ? String(placeAddress.latitude) : '',
            longitude: placeAddress.longitude !== null && placeAddress.longitude !== undefined ? String(placeAddress.longitude) : '',
        }));
    }, []);

    function handleAddressInputChange(input) {
        setValues((previous) => ({
            ...previous,
            address: input,
            ...(input.trim() === '' ? {latitude: '', longitude: ''} : {}),
        }));
    }

    function handleAddressClear() {
        setValues((previous) => ({
            ...previous,
            address: '',
            city: '',
            state: '',
            zipCode: '',
            latitude: '',
            longitude: '',
        }));
    }

    function handleReset() {
        setValues(createSearchValues());
        setAttempted(false);
        if (onClear) onClear();
    }

    function handleSubmit(event) {
        event.preventDefault();
        setAttempted(true);
        if (Object.keys(errors).length) return;
        onSearch(values);
    }

    function field(name, label, {size, ...props} = {}) {
        const error = (attempted && errors[name]) || serverErrors[name];
        return (
            <Grid size={{xs: 12, ...size}}>
                <TextField
                    id={`search-${name}`}
                    name={name}
                    label={label}
                    value={values[name]}
                    fullWidth
                    onChange={(event) => updateField(name, event.target.value)}
                    error={Boolean(error)}
                    helperText={error || ' '}
                    {...props}
                />
            </Grid>
        );
    }

    return (
        <Paper
            component="form"
            role="search"
            aria-label="Search rentals"
            noValidate
            onSubmit={handleSubmit}
            elevation={0}
            sx={{p: {xs: 3, sm: 4}, borderRadius: 3, border: 1, borderColor: 'divider'}}
        >
            <Grid container spacing={2}>
                {field('checkInDate', 'Check-in date', {
                    required: true, type: 'date', size: {sm: 6, md: 3},
                    slotProps: {inputLabel: {shrink: true}, htmlInput: {min: today}},
                })}
                {field('checkInTime', 'Check-in time (optional)', {
                    type: 'time', size: {sm: 6, md: 3},
                    slotProps: {inputLabel: {shrink: true}, htmlInput: {step: 60}},
                })}
                {field('nights', 'Nights', {
                    required: true, type: 'number', size: {sm: 6, md: 3},
                    slotProps: {htmlInput: {min: 1, max: MAX_STAY_NIGHTS, inputMode: 'numeric'}},
                })}
                {field('guests', 'Guests', {
                    required: true, type: 'number', size: {sm: 6, md: 3},
                    slotProps: {htmlInput: {min: 1, max: MAX_GUESTS, inputMode: 'numeric'}},
                })}

                <Grid size={{xs: 12}}>
                    <AddressAutocomplete
                        value={values.address}
                        onInputChange={handleAddressInputChange}
                        onSelect={handleAddressSelect}
                        onClear={handleAddressClear}
                        error={attempted && errors.address}
                    />
                </Grid>

                {field('city', 'City', {size: {sm: 4}, autoComplete: 'address-level2', slotProps: {htmlInput: {maxLength: TEXT_LIMITS.city}}})}
                {field('state', 'State', {size: {sm: 4}, autoComplete: 'address-level1', slotProps: {htmlInput: {maxLength: TEXT_LIMITS.state}}})}
                {field('zipCode', 'ZIP code', {
                    size: {sm: 4}, autoComplete: 'postal-code',
                    slotProps: {htmlInput: {maxLength: TEXT_LIMITS.zipCode, inputMode: 'numeric'}},
                })}
                <Grid size={{xs: 12, sm: 6}} sx={{display: 'flex', alignItems: 'center'}}>
                    <FormControlLabel
                        control={(
                            <Switch
                                checked={values.availableOnly}
                                onChange={(event) => updateField('availableOnly', event.target.checked)}
                            />
                        )}
                        label="Only show available rentals"
                    />
                </Grid>
                <Grid size={{xs: 12, sm: 6}} sx={{display: 'flex', justifyContent: {sm: 'flex-end'}, alignItems: 'center', gap: 1.5}}>
                    {hasFilters && (
                        <Button
                            type="button"
                            variant="outlined"
                            color="inherit"
                            size="large"
                            onClick={handleReset}
                            sx={{textTransform: 'none', fontWeight: 600, px: 3}}
                        >
                            Clear
                        </Button>
                    )}
                    <Button type="submit" variant="contained" size="large" sx={{textTransform: 'none', fontWeight: 700, px: 5}}>
                        Search
                    </Button>
                </Grid>
            </Grid>
        </Paper>
    );
}
