import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import {Link, useNavigate} from 'react-router';
import BrandLogo from './brand-logo.jsx';
import useAuth from '../hooks/use-auth.js';

const ROLE_NAV_LINKS = {
    customer: [
        {label: 'Rentals', to: '/rentals'},
        {label: 'Bookings', to: '/bookings'},
    ],
    host: [
        {label: 'Dashboard', to: '/host'},
        {label: 'Listings', to: '/listings'},
        {label: 'New Listing', to: '/listings/new'},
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
    const {role, isAuthenticated} = useAuth();
    const links = getNavLinks(isAuthenticated ? role : null);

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

function AuthActionButton() {
    const {isAuthenticated, user} = useAuth();
    const navigate = useNavigate();

    function handleLogout() {
        navigate('/logout');
    }

    if (isAuthenticated) {
        return (
            <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5}}>
                <Avatar
                    alt={user?.name || 'User'}
                    src={user?.photoURL || undefined}
                    sx={{
                        width: 34,
                        height: 34,
                        fontSize: '0.875rem',
                        fontWeight: 700,
                        bgcolor: 'primary.main',
                        color: 'primary.contrastText',
                    }}
                >
                    {getInitials(user?.name)}
                </Avatar>
                {user?.name && (
                    <Typography
                        variant="body2"
                        sx={{
                            fontWeight: 600,
                            color: 'text.secondary',
                            display: {xs: 'none', sm: 'block'},
                        }}
                    >
                        Hi, {user.name}
                    </Typography>
                )}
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
                        px: 2,
                    }}
                >
                    Logout
                </Button>
            </Box>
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

function getNavLinks(role) {
    if (role && ROLE_NAV_LINKS[role]) {
        return ROLE_NAV_LINKS[role];
    }
    return GUEST_NAV_LINKS;
}

function getInitials(name) {
    if (!name || typeof name !== 'string') {
        return 'U';
    }
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
}
