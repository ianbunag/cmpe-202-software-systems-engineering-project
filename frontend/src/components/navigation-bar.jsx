import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Toolbar from '@mui/material/Toolbar';
import {Link} from 'react-router';
import BrandLogo from './brand-logo.jsx';
import useAuth from '../login-page/use-auth.js';

const ROLE_NAV_LINKS = {
    customer: [
        {label: 'Rentals', to: '/rentals'},
        {label: 'Bookings', to: '/bookings'},
    ],
    host: [
        {label: 'Dashboard', to: '/host'},
        {label: 'Listings', to: '/listings'},
    ],
    admin: [
        {label: 'Dashboard', to: '/admin'},
        {label: 'Approvals', to: '/approvals'},
        {label: 'Management', to: '/management'},
    ],
};

const GUEST_NAV_LINKS = [];

export default function NavigationBar() {
    return (
        <AppBar
            position="sticky"
            color="default"
            elevation={1}
            sx={{
                backgroundColor: 'background.paper',
                borderBottom: 1,
                borderColor: 'divider',
            }}
        >
            <Container maxWidth="lg">
                <Toolbar disableGutters sx={{justifyContent: 'space-between', minHeight: 64}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 3}}>
                        <BrandLogo/>
                        <NavigationLinks/>
                    </Box>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 2}}>
                        <AuthActionButton/>
                    </Box>
                </Toolbar>
            </Container>
        </AppBar>
    );
}

function NavigationLinks() {
    const {role} = useAuth();
    const links = getNavLinks(role);

    return (
        <Box component="nav" sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
            {links.map((link) => (
                <Button
                    key={link.to}
                    component={Link}
                    to={link.to}
                    color="inherit"
                    size="medium"
                    sx={{
                        textTransform: 'none',
                        fontWeight: 500,
                        color: 'text.secondary',
                        px: 1.5,
                        borderRadius: 2,
                        '&:hover': {
                            color: 'text.primary',
                            backgroundColor: 'action.hover',
                        },
                    }}
                >
                    {link.label}
                </Button>
            ))}
        </Box>
    );
}

function getNavLinks(role) {
    if (role && ROLE_NAV_LINKS[role]) {
        return ROLE_NAV_LINKS[role];
    }
    return GUEST_NAV_LINKS;
}

function AuthActionButton() {
    const {isAuthenticated, logout} = useAuth();

    function handleLogout() {
        logout();
        if (window.location.pathname === '/') {
            window.location.reload();
        } else {
            window.location.href = '/';
        }
    }

    if (isAuthenticated) {
        return (
            <Button
                variant="outlined"
                color="inherit"
                size="medium"
                aria-label="Logout"
                onClick={handleLogout}
                sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    borderRadius: 2,
                    px: 2.5,
                }}
            >
                Logout
            </Button>
        );
    }

    return (
        <Button
            component={Link}
            to="/login"
            variant="contained"
            color="primary"
            size="medium"
            aria-label="Sign in"
            sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: 2,
                px: 2.5,
            }}
        >
            Sign In
        </Button>
    );
}
