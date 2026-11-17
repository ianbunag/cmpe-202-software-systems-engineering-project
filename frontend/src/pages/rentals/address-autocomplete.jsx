import {useEffect, useRef, useState} from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {createAddressSearch} from '../../services/address-search.js';
import {loadPlacesLibrary} from '../../services/google-maps.js';
import {TEXT_LIMITS} from './rental-search.js';

export default function AddressAutocomplete({value, onInputChange, onSelect, onClear, onBlur, error}) {
    const search = useRef(null);
    const onSelectRef = useRef(onSelect);
    const [state, setState] = useState({options: [], loading: false, message: ''});
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    useEffect(() => {
        onSelectRef.current = onSelect;
    });

    useEffect(() => {
        if (!apiKey) return undefined;
        const controller = createAddressSearch({
            loadPlaces: () => loadPlacesLibrary(apiKey),
            onState: setState,
            onSelect: (placeAddress, prediction) => {
                onSelectRef.current?.(placeAddress, prediction);
            },
        });
        search.current = controller;
        return () => controller.dispose();
    }, [apiKey]);

    return (
        <Autocomplete
            id="search-address"
            freeSolo
            autoComplete
            filterOptions={(options) => options}
            options={state.options}
            value={null}
            inputValue={value}
            loading={state.loading}
            loadingText="Finding addresses…"
            getOptionLabel={(option) => {
                if (typeof option === 'string') return option;
                return (typeof option?.text?.toString === 'function' && option.text.toString()) || option?.description || '';
            }}
            getOptionKey={(option) => {
                if (typeof option === 'string') return option;
                return option?.placeId || option?.place_id || (typeof option?.text?.toString === 'function' && option.text.toString()) || option?.description || '';
            }}
            onInputChange={(_, input, reason) => {
                if (reason === 'clear') {
                    if (onClear) {
                        onClear();
                    } else {
                        onInputChange('');
                    }
                    search.current?.dismiss();
                    return;
                }
                if (reason !== 'input') return;
                onInputChange(input);
                search.current?.search(input);
            }}
            onChange={(_, prediction) => {
                if (prediction && typeof prediction !== 'string') {
                    const text = (typeof prediction.text?.toString === 'function' && prediction.text.toString())
                        || prediction.description
                        || '';
                    if (text) onInputChange(text);
                    search.current?.select(prediction);
                }
            }}
            onClose={(_, reason) => {
                if (reason === 'escape' || reason === 'blur') search.current?.dismiss();
            }}
            onBlur={onBlur}
            slots={{paper: AddressSuggestions}}
            renderInput={(params) => (
                <TextField
                    {...params}
                    label="Address or location"
                    error={Boolean(error)}
                    helperText={error || state.message || (apiKey
                        ? 'Pause typing for 1 second to see address suggestions. Auto-fills city, state, and ZIP.'
                        : 'Search by address, city, or destination.')}
                    slotProps={{
                        ...params.slotProps,
                        input: {
                            ...params.slotProps.input,
                            endAdornment: (
                                <>
                                    {state.loading && <CircularProgress color="inherit" size={18}/>}
                                    {params.slotProps.input.endAdornment}
                                </>
                            ),
                        },
                        htmlInput: {
                            ...params.slotProps.htmlInput,
                            id: 'search-address',
                            name: 'address',
                            autoComplete: 'street-address',
                            maxLength: TEXT_LIMITS.address,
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
                <Typography translate="no" variant="caption" sx={{fontWeight: 400, color: '#5E5E5E', whiteSpace: 'nowrap'}}>
                    Google Maps
                </Typography>
            </Box>
        </Paper>
    );
}
