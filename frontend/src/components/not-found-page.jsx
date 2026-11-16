import StatusPage from './status-page.jsx';
import useTitle from '../hooks/use-title.js';

export default function NotFoundPage() {
    useTitle('Page Not Found');
    return (
        <StatusPage
            code="404"
            heading="Looks like you're off the map!"
            description="The destination you're looking for seems to have checked out early or wandered off into the woods."
            homeLabel="Back to Civilization"
        />
    );
}
