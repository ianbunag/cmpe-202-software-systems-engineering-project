import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import useTitle from '../hooks/use-title.js';

export default function PlaceholderPage({heading, message}) {
    useTitle(heading);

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
                    variant="h3"
                    component="h1"
                    sx={{
                        fontWeight: 800,
                        letterSpacing: '-0.5px',
                        color: 'text.primary',
                        mb: 1.5,
                    }}
                >
                    {heading}
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{maxWidth: 480, mx: 'auto', lineHeight: 1.7}}>
                    {message || 'This section is under development.'}
                </Typography>
            </Container>
        </Box>
    );
}
