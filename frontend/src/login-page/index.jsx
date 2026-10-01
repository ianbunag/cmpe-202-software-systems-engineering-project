import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {Link} from 'react-router';

export default function LoginPage() {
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
                    Account authentication is coming soon.
                </Typography>
                <Button
                    component={Link}
                    to="/"
                    variant="outlined"
                    color="primary"
                    sx={{textTransform: 'none', borderRadius: 2}}
                >
                    Return to Home
                </Button>
            </Paper>
        </Container>
    );
}
