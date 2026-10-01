import {Outlet} from 'react-router';
import NotFoundPage from '../not-found-page/index.jsx';
import useAuth from '../login-page/use-auth.js';

export default function GuardedPage({allowedRoles = [], children}) {
    const {role} = useAuth();
    const isAllowed = role && allowedRoles.includes(role);

    if (!isAllowed) {
        return <NotFoundPage/>;
    }

    return children || <Outlet/>;
}
