import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useTitle from '../hooks/use-title.js';

export default function CompanyDetailsPage() {
    useTitle('Company Details');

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
                    ABOUT US
                </Typography>
                <Typography variant="h4" component="h1" sx={{fontWeight: 800, mt: 0.5, mb: 1}}>
                    Company Details
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{mb: 4}}>
                    Corporate information and platform operations
                </Typography>

                <Divider sx={{mb: 4}}/>

                <Stack spacing={3}>
                    <Box>
                        <Typography variant="h6" sx={{fontWeight: 700, mb: 1}}>
                            Legal Entity
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{lineHeight: 1.7}}>
                            {import.meta.env.VITE_COMPANY_NAME}
                        </Typography>
                    </Box>

                    <Box>
                        <Typography variant="h6" sx={{fontWeight: 700, mb: 1}}>
                            Platform Overview
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{lineHeight: 1.7}}>
                            {import.meta.env.VITE_APP_NAME} provides a full-service digital marketplace
                            connecting vacation rental guests,
                            property hosts, and verified listings with transparent booking, availability scheduling,
                            and performance analytics.
                        </Typography>
                    </Box>

                    <Box>
                        <Typography variant="h6" sx={{fontWeight: 700, mb: 1}}>
                            Corporate Inquiries & Contact
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{lineHeight: 1.7}}>
                            General Inquiries: {import.meta.env.VITE_CONTACT_EMAIL}
                            <br/>
                            Operational Headquarters: San Jose, California, USA
                        </Typography>
                    </Box>
                </Stack>
            </Paper>
        </Container>
    );
}
