import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useTitle from '../hooks/use-title.js';

export default function PrivacyPage() {
    useTitle('Privacy Policy');

    return (
        <Container maxWidth="md" sx={{py: {xs: 6, md: 10}}}>
            <Paper
                elevation={0}
                sx={{
                    p: {xs: 3, sm: 6},
                    borderRadius: 3,
                    border: 1,
                    borderColor: 'divider',
                }}
            >
                <Typography variant="overline" color="primary.main" sx={{fontWeight: 700}}>
                    LEGAL & TRUST
                </Typography>
                <Typography variant="h4" component="h1" sx={{fontWeight: 800, mt: 0.5, mb: 1}}>
                    Privacy Policy
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{mb: 4}}>
                    Last updated: September 30, 2026
                </Typography>

                <Divider sx={{mb: 4}}/>

                <Stack spacing={3}>
                    <Box>
                        <Typography variant="h6" sx={{fontWeight: 700, mb: 1}}>
                            1. Information We Collect
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{lineHeight: 1.7}}>
                            We collect information that you provide when creating an account, booking a vacation
                            rental, listing a property, or contacting support. This may include your name, email
                            address, telephone number, payment details, and listing specifications.
                        </Typography>
                    </Box>

                    <Box>
                        <Typography variant="h6" sx={{fontWeight: 700, mb: 1}}>
                            2. How We Use Information
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{lineHeight: 1.7}}>
                            We use collected information to process reservations, verify host listings, facilitate
                            secure payments, provide analytics to property hosts, and uphold community standards.
                        </Typography>
                    </Box>

                    <Box>
                        <Typography variant="h6" sx={{fontWeight: 700, mb: 1}}>
                            3. Data Protection & Sharing
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{lineHeight: 1.7}}>
                            We do not sell personal information to third parties. Information is only shared between
                            guests and hosts as required to complete reservations and comply with legal requirements.
                        </Typography>
                    </Box>

                    <Box>
                        <Typography variant="h6" sx={{fontWeight: 700, mb: 1}}>
                            4. Contact Us
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{lineHeight: 1.7}}>
                            If you have any questions about this Privacy Policy, please contact our privacy team at{' '}
                            {import.meta.env.VITE_PRIVACY_EMAIL}.
                        </Typography>
                    </Box>
                </Stack>
            </Paper>
        </Container>
    );
}
