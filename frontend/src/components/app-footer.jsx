import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {useEffect, useState} from 'react';
import {Link as RouterLink} from 'react-router';
import BrandLogo from './brand-logo.jsx';

export default function AppFooter() {
    const year = useCurrentYear();

    return (
        <Box
            component="footer"
            sx={{
                backgroundColor: 'grey.50',
                borderTop: 1,
                borderColor: 'divider',
                py: 6,
                mt: 'auto',
            }}
        >
            <Container maxWidth="lg">
                <Box>
                    <BrandLogo/>
                    <Typography variant="body2" color="text.secondary" sx={{mt: 1}}>
                        Premium vacation rentals, unique stays, and trusted hosting.
                    </Typography>
                </Box>

                <Divider sx={{my: 4}}/>

                <Stack
                    direction={{xs: 'column', sm: 'row'}}
                    spacing={2}
                    sx={{
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <Typography variant="caption" color="text.secondary">
                        © {year} {import.meta.env.VITE_COMPANY_NAME || 'BAYJ, Inc.'}. All rights reserved.
                    </Typography>
                    <Stack direction="row" spacing={1.5} sx={{alignItems: 'center'}}>
                        <Link
                            component={RouterLink}
                            to="/privacy"
                            underline="hover"
                            variant="caption"
                            color="text.secondary"
                        >
                            Privacy
                        </Link>
                        <Typography variant="caption" color="text.secondary">
                            ·
                        </Typography>
                        <Link
                            component={RouterLink}
                            to="/terms"
                            underline="hover"
                            variant="caption"
                            color="text.secondary"
                        >
                            Terms
                        </Link>
                        <Typography variant="caption" color="text.secondary">
                            ·
                        </Typography>
                        <Link
                            component={RouterLink}
                            to="/company-details"
                            underline="hover"
                            variant="caption"
                            color="text.secondary"
                        >
                            Company Details
                        </Link>
                    </Stack>
                </Stack>
            </Container>
        </Box>
    );
}

function useCurrentYear() {
    const [year, setYear] = useState(() => new Date().getFullYear());

    useEffect(() => {
        const controller = new AbortController();
        const apiUrl = import.meta.env.VITE_API_BASE_URL || '';

        fetch(`${apiUrl}/utilities/date`, {signal: controller.signal})
            .then((res) => {
                if (!res.ok) {
                    throw new Error(`Failed to fetch date: ${res.status}`);
                }
                return res.json();
            })
            .then((data) => {
                if (typeof data?.year === 'number') {
                    setYear(data.year);
                }
            })
            .catch((err) => console.log(err));

        return () => {
            controller.abort();
        };
    }, []);

    return year;
}
