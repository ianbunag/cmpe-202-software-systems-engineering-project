// Accept both the current Places API's Place and the legacy PlaceResult shape.
export function googlePlaceToAddress(place) {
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
