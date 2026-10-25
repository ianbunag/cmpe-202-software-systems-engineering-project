let placesPromise;

export function loadPlacesLibrary(apiKey) {
    if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary('places');
    if (placesPromise) return placesPromise;

    placesPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const callback = '__bayjbnbPlacesLoaded';
        const timeout = setTimeout(fail, 15000);

        function fail() {
            clearTimeout(timeout);
            script.remove();
            delete window[callback];
            placesPromise = null;
            reject(new Error('Address search is unavailable. Enter the address manually below.'));
        }

        window[callback] = () => {
            clearTimeout(timeout);
            delete window[callback];
            window.google.maps.importLibrary('places').then(resolve, (error) => {
                placesPromise = null;
                reject(error);
            });
        };
        const url = new URL('https://maps.googleapis.com/maps/api/js');
        url.search = new URLSearchParams({key: apiKey, loading: 'async', callback, v: 'weekly'}).toString();
        script.src = url.toString();
        script.async = true;
        script.onerror = fail;
        document.head.append(script);
    });

    return placesPromise;
}
