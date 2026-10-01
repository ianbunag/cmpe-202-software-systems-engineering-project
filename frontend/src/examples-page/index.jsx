import {useEffect, useState} from 'react';
import LoadingWrapper from '../components/loading-wrapper.jsx';
import ErrorPage from '../components/error-page.jsx';
import useTitle from '../hooks/use-title.js';
import NotFoundPage from '../components/not-found-page.jsx';

export default function NotFoundExamplePage() {
    useTitle('Not Found Example');

    const [isLoading, setIsLoading] = useState(true);
    const [isNotFound, setIsNotFound] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let isMounted = true;
        const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '';

        fetch(`${apiBaseUrl}/examples/not-found`)
            .then((response) => {
                if (!isMounted) {
                    return;
                }

                if (response.status === 404) {
                    setIsNotFound(true);
                    return;
                }

                if (!response.ok) {
                    setHasError(true);
                }
            })
            .catch(() => {
                if (isMounted) {
                    setHasError(true);
                }
            })
            .finally(() => {
                if (isMounted) {
                    setIsLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [retryCount]);

    function handleRetry() {
        setIsLoading(true);
        setIsNotFound(false);
        setHasError(false);
        setRetryCount((count) => count + 1);
    }

    return (
        <LoadingWrapper isLoading={isLoading} message="Fetching example resource from backend...">
            {hasError ? (
                <ErrorPage onRetry={handleRetry}/>
            ) : isNotFound ? (
                <NotFoundPage/>
            ) : null}
        </LoadingWrapper>
    );
}
