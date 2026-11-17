import {Navigate, Outlet, useLocation} from 'react-router';
import NotFoundPage from '../components/not-found-page.jsx';
import useAuth from '../hooks/use-auth.js';

export default function GuardedPage({allowedRoles = [], children}) {
    const {isAuthenticated, role} = useAuth();
    const location = useLocation();

    // Host-only pages use the explicit forbidden flow even for signed-out users.
    if (allowedRoles.length === 1 && allowedRoles[0] === 'host' && (!isAuthenticated || role !== 'host')) {
        return <Navigate to="/listings/error" replace/>;
    }

    if (!isAuthenticated) {
        const redirectPath = encodeURIComponent(`${location.pathname}${location.search}`);
        return <Navigate to={`/login?redirect=${redirectPath}`} replace />;
    }

    const isAllowed = role && allowedRoles.includes(role);
    if (!isAllowed) {
        return <NotFoundPage/>;
    }

    return children || <Outlet/>;
}
