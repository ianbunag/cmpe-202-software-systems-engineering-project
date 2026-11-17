import {useEffect, useRef, useState} from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {loadPlacesLibrary} from '../../services/google-maps.js';
import {createAddressSearch} from './address-search.js';
import {FIELD_LIMITS} from './listing-form.js';

export default function AddressAutocomplete({value, onInputChange, onSelect, onBlur, error}) {
    const search = useRef(null);
    const [state, setState] = useState({options: [], loading: false, message: ''});
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    useEffect(() => {
        if (!apiKey) return;
        const controller = createAddressSearch({
            loadPlaces: () => loadPlacesLibrary(apiKey),
            onState: setState,
            onSelect,
        });
        search.current = controller;
        return () => controller.dispose();
    }, [apiKey, onSelect]);

    return (
        <Autocomplete
            id="listing-street_address"
            freeSolo
            autoComplete
            filterOptions={(options) => options}
            options={state.options}
            value={null}
            inputValue={value}
            loading={state.loading}
            loadingText="Finding addresses…"
            getOptionLabel={(option) => typeof option === 'string' ? option : option.text.toString()}
            getOptionKey={(option) => typeof option === 'string' ? option : option.placeId}
            onInputChange={(_, input, reason) => {
                if (reason !== 'input' && reason !== 'clear') return;
                onInputChange(input);
                search.current?.search(input);
            }}
            onChange={(_, prediction) => {
                if (prediction && typeof prediction !== 'string') search.current?.select(prediction);
            }}
            onClose={(_, reason) => {
                if (reason === 'escape' || reason === 'blur') search.current?.dismiss();
            }}
            onBlur={onBlur}
            slots={{paper: AddressSuggestions}}
            renderInput={(params) => (
                <TextField
                    {...params}
                    required
                    label="Street address"
                    error={Boolean(error)}
                    helperText={error || state.message || (apiKey
                        ? 'Pause typing for 1 second to see address suggestions. You can also enter the address manually.'
                        : 'Include the building number and any apartment or unit number.')}
                    slotProps={{
                        ...params.slotProps,
                        input: {
                            ...params.slotProps.input,
                            endAdornment: <>{state.loading && <CircularProgress color="inherit" size={18}/>}{params.slotProps.input.endAdornment}</>,
                        },
                        htmlInput: {
                            ...params.slotProps.htmlInput,
                            id: 'listing-street_address',
                            name: 'street_address',
                            autoComplete: 'address-line1',
                            maxLength: FIELD_LIMITS.street_address,
                        },
                    }}
                />
            )}
        />
    );
}

function AddressSuggestions({children, ...props}) {
    return (
        <Paper {...props}>
            {children}
            <Box sx={{px: 2, py: 1, borderTop: 1, borderColor: 'divider', textAlign: 'right'}}>
                <Typography translate="no" variant="caption" sx={{fontWeight: 400, color: '#5E5E5E', whiteSpace: 'nowrap'}}>Google Maps</Typography>
            </Box>
        </Paper>
    );
}
