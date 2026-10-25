import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import useTitle from '../../hooks/use-title.js';

export default function NewListingPage() {
    useTitle('New Listing');

    return (
        <Container maxWidth="md" sx={{py: {xs: 6, md: 10}}}>
            <Typography variant="h4" component="h1" sx={{fontWeight: 800, mb: 3}}>
                New Listing
            </Typography>
            <Paper
                component="form"
                aria-label="New listing"
                elevation={0}
                sx={{
                    p: {xs: 3, sm: 5},
                    minHeight: 160,
                    borderRadius: 3,
                    border: 1,
                    borderColor: 'divider',
                }}
            />
        </Container>
    );
}
