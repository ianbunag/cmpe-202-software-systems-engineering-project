import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import {Link, useNavigate} from 'react-router';
import useTitle from '../hooks/use-title.js';

export default function ErrorPage({onRetry}) {
    useTitle('Unexpected Detour');
    const navigate = useNavigate();

    return (
        <Box
            sx={{
                width: '100%',
                minHeight: 'calc(100vh - 250px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                py: {xs: 8, md: 12},
            }}
        >
            <Container maxWidth="md" sx={{textAlign: 'center'}}>
                <Typography
                    variant="h1"
                    component="div"
                    sx={{
                        fontWeight: 900,
                        fontSize: {xs: '5rem', sm: '7.5rem'},
                        lineHeight: 1,
                        letterSpacing: '-3px',
                        color: 'primary.main',
                        mb: 2,
                        fontFamily: 'system-ui, -apple-system, sans-serif',
                        userSelect: 'none',
                    }}
                >
                    Oops!
                </Typography>

                <Typography
                    variant="h3"
                    component="h1"
                    sx={{
                        fontWeight: 800,
                        letterSpacing: '-0.5px',
                        color: 'text.primary',
                        fontSize: {xs: '1.75rem', sm: '2.5rem'},
                        mb: 2,
                    }}
                >
                    We hit a bump in the road!
                </Typography>

                <Typography
                    variant="body1"
                    color="text.secondary"
                    sx={{
                        maxWidth: 520,
                        mx: 'auto',
                        mb: 5,
                        lineHeight: 1.7,
                        fontSize: {xs: '1rem', sm: '1.15rem'},
                    }}
                >
                    Looks like our luggage got lost or the GPS took us into uncharted waters. Don't worry, our digital concierges are already working on smoothing out the ride.
                </Typography>

                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: {xs: 'column', sm: 'row'},
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: 2,
                    }}
                >
                    {onRetry ? (
                        <Button
                            variant="contained"
                            color="primary"
                            size="large"
                            onClick={onRetry}
                            sx={{
                                width: {xs: '100%', sm: 'auto'},
                                textTransform: 'none',
                                fontWeight: 700,
                                borderRadius: 3,
                                px: 4,
                                py: 1.5,
                                boxShadow: '0 8px 20px -4px rgba(255, 56, 92, 0.35)',
                            }}
                        >
                            Try Again
                        </Button>
                    ) : (
                        <Button
                            component={Link}
                            to="/"
                            variant="contained"
                            color="primary"
                            size="large"
                            sx={{
                                width: {xs: '100%', sm: 'auto'},
                                textTransform: 'none',
                                fontWeight: 700,
                                borderRadius: 3,
                                px: 4,
                                py: 1.5,
                                boxShadow: '0 8px 20px -4px rgba(255, 56, 92, 0.35)',
                            }}
                        >
                            Back to Civilization
                        </Button>
                    )}

                    {onRetry && (
                        <Button
                            component={Link}
                            to="/"
                            variant="outlined"
                            color="inherit"
                            size="large"
                            sx={{
                                width: {xs: '100%', sm: 'auto'},
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: 3,
                                px: 3.5,
                                py: 1.5,
                            }}
                        >
                            Back to Civilization
                        </Button>
                    )}

                    <Button
                        variant="outlined"
                        color="inherit"
                        size="large"
                        onClick={() => navigate(-1)}
                        sx={{
                            width: {xs: '100%', sm: 'auto'},
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: 3,
                            px: 3.5,
                            py: 1.5,
                        }}
                    >
                        Go Back
                    </Button>
                </Box>
            </Container>
        </Box>
    );
}
