let scriptPromise = null;

export function loadGoogleMapsScript(apiKey) {
    if (window.google?.maps?.importLibrary) {
        return Promise.resolve(window.google.maps.importLibrary);
    }
    if (scriptPromise) return scriptPromise;

    scriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const callback = '__bayjbnbMapsLoaded';
        const timeout = setTimeout(fail, 15000);

        function fail() {
            clearTimeout(timeout);
            script.remove();
            delete window[callback];
            scriptPromise = null;
            reject(new Error('Google Maps is unavailable.'));
        }

        window[callback] = () => {
            clearTimeout(timeout);
            delete window[callback];
            if (window.google?.maps?.importLibrary) {
                resolve(window.google.maps.importLibrary);
            } else {
                scriptPromise = null;
                reject(new Error('Google Maps library loader unavailable.'));
            }
        };

        const url = new URL('https://maps.googleapis.com/maps/api/js');
        url.search = new URLSearchParams({key: apiKey, loading: 'async', callback, v: 'weekly'}).toString();
        script.src = url.toString();
        script.async = true;
        script.onerror = fail;
        document.head.append(script);
    });

    return scriptPromise;
}

export async function loadGoogleMapsLibrary(apiKey, libraryName) {
    if (window.google?.maps?.importLibrary) {
        return window.google.maps.importLibrary(libraryName);
    }
    const importLibrary = await loadGoogleMapsScript(apiKey);
    return importLibrary(libraryName);
}

export async function loadPlacesLibrary(apiKey) {
    try {
        return await loadGoogleMapsLibrary(apiKey, 'places');
    } catch {
        throw new Error('Address search is unavailable. Enter the address manually below.');
    }
}

export function loadMapsLibrary(apiKey) {
    return loadGoogleMapsLibrary(apiKey, 'maps');
}

export function loadMarkerLibrary(apiKey) {
    return loadGoogleMapsLibrary(apiKey, 'marker');
}

// Accept both the current Places API's Place and the legacy PlaceResult shape.
export function googlePlaceToAddress(place) {
    if (!place) return null;
    const components = place.addressComponents || place.address_components || [];
    function component(type, short = false) {
        const match = components.find((item) => item.types.includes(type));
        return (short ? match?.shortText || match?.short_name : match?.longText || match?.long_name) || '';
    }
    const location = place.location || place.geometry?.location;
    function coordinate(name) {
        const value = typeof location?.[name] === 'function' ? location[name]() : location?.[name];
        return typeof value === 'number' ? Number(value.toFixed(6)) : null;
    }
    const postalCode = component('postal_code');
    const postalSuffix = component('postal_code_suffix');

    return {
        street_address: [component('street_number'), component('route')].filter(Boolean).join(' '),
        city: component('locality') || component('postal_town') || component('sublocality_level_1') || component('administrative_area_level_2'),
        state: component('administrative_area_level_1', true),
        zip_code: postalCode && postalSuffix ? `${postalCode}-${postalSuffix}` : postalCode,
        latitude: coordinate('lat'),
        longitude: coordinate('lng'),
        place_id: place.id || place.place_id || '',
    };
}
