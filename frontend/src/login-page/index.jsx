import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useTitle from '../hooks/use-title.js';
import useAuth from './use-auth.js';

export default function LoginPage() {
    useTitle('Sign In');
    const {role, isAuthenticated, login} = useAuth();

    function handleSelectRole(selectedRole, destination) {
        login(selectedRole);
        window.location.href = destination;
    }

    return (
        <Container maxWidth="sm" sx={{py: {xs: 8, md: 12}}}>
            <Paper
                elevation={0}
                sx={{
                    p: {xs: 3, sm: 5},
                    borderRadius: 3,
                    border: 1,
                    borderColor: 'divider',
                    textAlign: 'center',
                }}
            >
                <Typography variant="h4" component="h1" sx={{fontWeight: 800, mb: 1}}>
                    Sign In
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{mb: 4}}>
                    Select a role below to simulate authentication.
                </Typography>

                {isAuthenticated ? (
                    <AuthenticatedStatus role={role} />
                ) : null}

                <Stack spacing={2} sx={{maxWidth: 320, mx: 'auto'}}>
                    <RoleButton
                        label="Sign in as Customer"
                        roleName="customer"
                        destination="/rentals"
                        onSelect={handleSelectRole}
                    />
                    <RoleButton
                        label="Sign in as Host"
                        roleName="host"
                        destination="/host"
                        onSelect={handleSelectRole}
                    />
                    <RoleButton
                        label="Sign in as Admin"
                        roleName="admin"
                        destination="/admin"
                        onSelect={handleSelectRole}
                    />
                </Stack>
            </Paper>
        </Container>
    );
}

function AuthenticatedStatus({role}) {
    return (
        <Box
            sx={{
                mb: 3,
                p: 2,
                borderRadius: 2,
                backgroundColor: 'grey.50',
                border: 1,
                borderColor: 'divider',
            }}
        >
            <Typography variant="body2">
                Currently signed in as <strong>{role}</strong>.
            </Typography>
        </Box>
    );
}

function RoleButton({label, roleName, destination, onSelect}) {
    return (
        <Button
            variant="contained"
            color="primary"
            size="large"
            onClick={() => onSelect(roleName, destination)}
            sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: 2,
                py: 1.25,
            }}
        >
            {label}
        </Button>
    );
}
