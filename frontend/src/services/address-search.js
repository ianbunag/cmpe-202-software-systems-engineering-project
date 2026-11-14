import {googlePlaceToAddress} from './google-maps.js';

export const ADDRESS_SEARCH_DELAY = 1000;

// Keep request timing independent of rendering so typing and selection share one
// cancellation sequence. Google requests in flight cannot be aborted; ignore them.
export function createAddressSearch({loadPlaces, onState, onSelect}) {
    let timeout;
    let sequence = 0;
    let disposed = false;
    let sessionToken = null;

    function current(request) {
        return !disposed && request === sequence;
    }

    function cancel() {
        clearTimeout(timeout);
        sequence += 1;
    }

    function search(input) {
        cancel();
        if (disposed) return;
        onState({options: [], loading: false, message: ''});
        const query = input.trim();
        if (!query) {
            sessionToken = null;
            return;
        }
        const request = sequence;
        timeout = setTimeout(async () => {
            if (!current(request)) return;
            onState({options: [], loading: true, message: ''});
            try {
                // Even loading Google's script is deferred until typing has stopped.
                const {AutocompleteSuggestion, AutocompleteSessionToken} = await loadPlaces();
                if (!current(request)) return;
                sessionToken ||= new AutocompleteSessionToken();
                const {suggestions} = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
                    input: query,
                    includedRegionCodes: ['us'],
                    sessionToken,
                });
                if (!current(request)) return;
                const options = suggestions.map((item) => item.placePrediction).filter(Boolean);
                onState({options, loading: false, message: options.length ? '' : 'No matching addresses. Try a more complete address or enter it manually.'});
            } catch {
                if (current(request)) onState({options: [], loading: false, message: 'Address suggestions are unavailable. Enter the address manually.'});
            }
        }, ADDRESS_SEARCH_DELAY);
    }

    async function select(prediction) {
        cancel();
        if (disposed) return;
        const request = sequence;
        sessionToken = null;
        onState({options: [], loading: true, message: ''});
        try {
            const place = prediction.toPlace();
            await place.fetchFields({fields: ['addressComponents', 'location', 'id']});
            if (!current(request)) return;
            onSelect(googlePlaceToAddress(place), prediction);
            onState({options: [], loading: false, message: ''});
        } catch {
            if (current(request)) onState({options: [], loading: false, message: 'The selected address could not be loaded. Try again or enter it manually.'});
        }
    }

    function dismiss() {
        cancel();
        if (!disposed) onState({options: [], loading: false, message: ''});
    }

    return {
        search,
        select,
        dismiss,
        dispose() {
            disposed = true;
            cancel();
        },
    };
}
