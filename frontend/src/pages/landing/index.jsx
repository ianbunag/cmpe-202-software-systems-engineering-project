import Box from '@mui/material/Box';
import useTitle from '../../hooks/use-title.js';
import FeaturesSection from './features-section.jsx';
import HeroSection from './hero-section.jsx';

export default function LandingPage() {
    useTitle(`${import.meta.env.VITE_APP_NAME} | Vacation Rentals & Stays`);

    return (
        <Box sx={{width: '100%'}}>
            <HeroSection/>
            <FeaturesSection/>
        </Box>
    );
}
