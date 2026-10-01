import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardMedia from '@mui/material/CardMedia';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

export default function FeaturesSection() {
    const features = getFeatureCardsData();

    return (
        <Box sx={{py: {xs: 8, md: 12}, backgroundColor: 'background.default'}}>
            <Container maxWidth="lg">
                <SectionHeader/>
                <Grid container spacing={4} sx={{mt: 2}}>
                    {features.map((feature) => (
                        <Grid key={feature.title} size={{xs: 12, md: 4}}>
                            <FeatureCard feature={feature}/>
                        </Grid>
                    ))}
                </Grid>
            </Container>
        </Box>
    );
}

function SectionHeader() {
    return (
        <Box sx={{textAlign: 'center', maxWidth: 720, mx: 'auto', mb: 6}}>
            <Typography
                variant="overline"
                sx={{
                    color: 'primary.main',
                    fontWeight: 700,
                    letterSpacing: 1.5,
                }}
            >
                BUILT FOR TRAVELERS AND HOSTS
            </Typography>
            <Typography
                variant="h3"
                component="h2"
                sx={{
                    fontWeight: 800,
                    mt: 1,
                    mb: 2,
                    fontSize: {xs: '2rem', md: '2.5rem'},
                }}
            >
                Everything you need for seamless stays
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{fontSize: '1.1rem'}}>
                A complete vacation rental ecosystem supporting guests, property hosts, and verified listings.
            </Typography>
        </Box>
    );
}

function FeatureCard({feature}) {
    return (
        <Card
            elevation={0}
            sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                borderRadius: 3,
                border: 1,
                borderColor: 'divider',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: '0 12px 24px -10px rgba(0,0,0,0.1)',
                },
            }}
        >
            <CardMedia
                component="img"
                height="200"
                image={feature.image}
                alt={feature.imageAlt}
                sx={{objectFit: 'cover'}}
            />
            <CardContent sx={{p: 3, display: 'flex', flexDirection: 'column', flexGrow: 1}}>
                <Typography
                    variant="overline"
                    sx={{
                        color: 'primary.main',
                        fontWeight: 700,
                        letterSpacing: 1,
                    }}
                >
                    {feature.badge}
                </Typography>
                <Typography variant="h5" component="h3" sx={{fontWeight: 700, mt: 0.5, mb: 1.5}}>
                    {feature.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{mb: 2.5, lineHeight: 1.6}}>
                    {feature.description}
                </Typography>

                <Stack spacing={1.25} sx={{mt: 'auto', pt: 1}}>
                    {feature.highlights.map((highlight) => (
                        <FeatureHighlightItem key={highlight} text={highlight}/>
                    ))}
                </Stack>
            </CardContent>
        </Card>
    );
}

function FeatureHighlightItem({text}) {
    return (
        <Box sx={{display: 'flex', alignitems: 'flex-start', gap: 1}}>
            <Box
                component="span"
                sx={{
                    color: 'primary.main',
                    fontWeight: 800,
                    lineHeight: 1.2,
                    fontSize: '0.9rem',
                }}
            >
                ✓
            </Box>
            <Typography variant="body2" color="text.secondary">
                {text}
            </Typography>
        </Box>
    );
}

function getFeatureCardsData() {
    return [
        {
            badge: 'FOR GUESTS',
            title: 'Effortless Search & Stays',
            description:
                'Search by dates, duration (up to 14 days), guest counts, and location with interactive Google Maps integration.',
            image:
                'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80',
            imageAlt: 'Scenic vacation home interior and terrace',
            highlights: [
                'Interactive map search by city, state, or zip code',
                'Rich photos, verified amenities, and transparent reviews',
                'Instant booking and effortless reservation management',
            ],
        },
        {
            badge: 'FOR HOSTS',
            title: 'Listing & Performance Tools',
            description:
                'Showcase your property with high-resolution photo galleries, customizable booking hours, and guest capacity controls.',
            image:
                'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
            imageAlt: 'Bright modern apartment kitchen and living room',
            highlights: [
                'Streamlined property onboarding and photo uploads',
                'Customizable booking rules and availability windows',
                '30, 60, and 90-day rental analytics by zip code',
            ],
        },
        {
            badge: 'VERIFIED & SECURE',
            title: 'Trusted Platform Standards',
            description:
                'Peace of mind guaranteed through quality checks, verified host profiles, and comprehensive system oversight.',
            image:
                'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
            imageAlt: 'Modern architecturally designed home exterior',
            highlights: [
                'Admin review and approval for all new listings',
                'Prompt removal of inaccurate or incomplete rentals',
                'Secure sign in and account management',
            ],
        },
    ];
}
