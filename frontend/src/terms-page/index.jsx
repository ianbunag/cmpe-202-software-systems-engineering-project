import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useTitle from '../hooks/use-title.js';

export default function TermsPage() {
  useTitle('Terms of Service');

  return (
    <Container maxWidth="md" sx={{ py: { xs: 6, md: 10 } }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, sm: 6 },
          borderRadius: 3,
          border: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="overline" color="primary.main" sx={{ fontWeight: 700 }}>
          LEGAL & TRUST
        </Typography>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 800, mt: 0.5, mb: 1 }}>
          Terms of Service
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
          Last updated: September 30, 2026
        </Typography>

        <Divider sx={{ mb: 4 }} />

        <Stack spacing={3}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              1. Acceptance of Terms
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
              By accessing or using the BAYJbnb platform, you agree to be bound by these Terms of
              Service, all applicable laws and regulations, and agree that you are responsible for
              compliance with local rental regulations.
            </Typography>
          </Box>

          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              2. Guest Bookings & Stay Limits
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
              Guests may book verified vacation rentals for up to a maximum duration of 14 days per stay.
              Cancellations and refunds are governed by the specific cancellation terms indicated at the
              time of booking.
            </Typography>
          </Box>

          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              3. Host Obligations & Listings
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
              Hosts are responsible for ensuring that all listing details, photos, amenities, and available
              booking windows are accurate. BAYJbnb reserves the right to review, approve, or remove
              inaccurate listings.
            </Typography>
          </Box>

          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              4. Platform Moderation
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
              We maintain the right to suspend or terminate accounts that violate community safety rules,
              commit fraud, or misrepresent property conditions.
            </Typography>
          </Box>
        </Stack>
      </Paper>
    </Container>
  );
}
