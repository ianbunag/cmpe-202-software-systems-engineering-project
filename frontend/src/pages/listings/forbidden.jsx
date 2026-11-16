import StatusPage from '../../components/status-page.jsx';
import useTitle from '../../hooks/use-title.js';

export default function HostForbiddenPage() {
    useTitle('403 Forbidden');
    return (
        <StatusPage
            code="403"
            heading="Forbidden access to host specific page"
            description="This page is reserved for hosts. Please return to the homepage to continue exploring."
            homeLabel="Return to Homepage"
        />
    );
}
