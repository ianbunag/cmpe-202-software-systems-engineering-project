import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import useTitle from '../hooks/use-title.js';
import useAuth from '../login-page/use-auth.js';

export default function LogoutPage() {
    useTitle('Signing Out');
    const navigate = useNavigate();
    const { logout } = useAuth();

    useEffect(() => {
        let isMounted = true;

        async function performLogout() {
            try {
                await logout();
            } finally {
                // Brief pause for a smooth visual transition before heading to the home page.
                setTimeout(() => {
                    if (isMounted) {
                        navigate('/', { replace: true });
                    }
                }, 600);
            }
        }

        performLogout();

        return () => {
            isMounted = false;
        };
    }, [logout, navigate]);

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                bgcolor: 'background.default',
                py: 4,
            }}
        >
            <Container maxWidth="xs">
                <CircularProgress size={44} thickness={4} sx={{ mb: 3 }} />
                <Typography variant="h5" component="h1" sx={{ fontWeight: 700, mb: 1 }}>
                    Signing Out
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    Please wait while we securely sign you out...
                </Typography>
            </Container>
        </Box>
    );
}
