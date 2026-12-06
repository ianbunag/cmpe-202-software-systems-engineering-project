import {useEffect, useState} from 'react';
import {apiFetch} from '../../services/api.js';
import {fetchHostData} from './host-dashboard.js';

export default function useHostData(paths) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState({});
    const key = JSON.stringify([paths, attempt]);
    useEffect(() => {
        const controller = new AbortController();
        const [requestedPaths] = JSON.parse(key);
        fetchHostData(requestedPaths, apiFetch, controller.signal)
            .then((next) => {if (!controller.signal.aborted) setResult({key, ...next});})
            .catch((error) => {
                if (!controller.signal.aborted) setResult({key, error: error instanceof TypeError
                    ? 'Host data could not be loaded. Check your connection and try again.' : error.message});
            });
        return () => controller.abort();
    }, [key]);
    return {...(result.key === key ? result : {loading: true}), retry: () => setAttempt((value) => value + 1)};
}
