import {Navigate, Outlet, useLocation} from 'react-router';
import NotFoundPage from '../components/not-found-page.jsx';
import useAuth from '../login-page/use-auth.js';

export default function GuardedPage({allowedRoles = [], children}) {
    const {isAuthenticated, role} = useAuth();
    const location = useLocation();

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
