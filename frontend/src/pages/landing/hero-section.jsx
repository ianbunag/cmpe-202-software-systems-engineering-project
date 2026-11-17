import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {Link} from 'react-router';
import heroImg from '../../assets/hero.jpeg';
import useAuth from '../../hooks/use-auth.js';

export default function HeroSection() {
    return (
        <Box
            sx={{
                py: {xs: 8, md: 12},
                background: 'linear-gradient(180deg, #F8FAFC 0%, #FFFFFF 100%)',
                borderBottom: 1,
                borderColor: 'divider',
            }}
        >
            <Container maxWidth="lg">
                <Grid container spacing={6} sx={{alignItems: 'center'}}>
                    <Grid size={{xs: 12, md: 6}}>
                        <HeroCopy/>
                    </Grid>
                    <Grid size={{xs: 12, md: 6}}>
                        <HeroVisual/>
                    </Grid>
                </Grid>
            </Container>
        </Box>
    );
}

function HeroCopy() {
    const {role} = useAuth();
    const ctaDestination = getCtaDestination(role);
    const ctaLabel = getCtaLabel(role);

    return (
        <Stack spacing={3}>
            <Box>
                <Typography
                    variant="overline"
                    sx={{
                        color: 'primary.main',
                        fontWeight: 700,
                        letterSpacing: 1.5,
                    }}
                >
                    VACATION RENTALS & STAYS
                </Typography>
                <Typography
                    variant="h2"
                    component="h1"
                    sx={{
                        fontWeight: 800,
                        lineHeight: 1.15,
                        fontSize: {xs: '2.5rem', sm: '3.25rem', md: '3.75rem'},
                        letterSpacing: '-1px',
                        mt: 1,
                    }}
                >
                    Find your next getaway with{' '}
                    <Box component="span" sx={{color: 'primary.main'}}>
                        BAYJbnb
                    </Box>
                </Typography>
            </Box>

            <Typography
                variant="h6"
                color="text.secondary"
                sx={{
                    fontWeight: 400,
                    lineHeight: 1.6,
                    fontSize: {xs: '1rem', md: '1.2rem'},
                }}
            >
                Discover hand-picked vacation homes, beach houses, and cozy mountain cabins.
                Book verified stays or list your property with complete peace of mind.
            </Typography>

            <Stack direction={{xs: 'column', sm: 'row'}} spacing={2} sx={{pt: 1}}>
                <Button
                    component={Link}
                    to={ctaDestination}
                    variant="contained"
                    color="primary"
                    size="large"
                    aria-label={ctaLabel}
                    sx={{
                        py: 1.5,
                        px: 4,
                        fontSize: '1.05rem',
                        fontWeight: 700,
                        borderRadius: 2,
                        textTransform: 'none',
                        boxShadow: 2,
                    }}
                >
                    {ctaLabel}
                </Button>
            </Stack>
        </Stack>
    );
}

function getCtaDestination(role) {
    if (role === 'host') {
        return '/host';
    }
    if (role === 'admin') {
        return '/admin';
    }
    if (role === 'customer') {
        return '/rentals';
    }
    return '/login';
}

function getCtaLabel(role) {
    if (role === 'host') {
        return 'Go to Dashboard';
    }
    if (role === 'admin') {
        return 'Go to Dashboard';
    }
    if (role === 'customer') {
        return 'Explore Rentals';
    }
    return 'Sign In';
}

function HeroVisual() {
    return (
        <Box
            sx={{
                position: 'relative',
                borderRadius: 4,
                overflow: 'hidden',
                boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.15)',
                aspectRatio: '4 / 3',
                backgroundColor: 'grey.200',
            }}
        >
            <Box
                component="img"
                src={heroImg}
                alt="Modern luxury vacation rental with pool and scenic mountain backdrop"
                loading="eager"
                sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                }}
            />
        </Box>
    );
}
