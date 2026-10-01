import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Toolbar from '@mui/material/Toolbar';
import {Link} from 'react-router';
import BrandLogo from './brand-logo.jsx';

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
                    <Box sx={{display: 'flex', alignitems: 'center'}}>
                        <BrandLogo/>
                    </Box>
                    <Box sx={{display: 'flex', alignitems: 'center', gap: 2}}>
                        <SignInButton/>
                    </Box>
                </Toolbar>
            </Container>
        </AppBar>
    );
}

function SignInButton() {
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
