import Box from '@mui/material/Box';
import FeaturesSection from './features-section.jsx';
import HeroSection from './hero-section.jsx';

export default function LandingPage() {
    return (
        <Box sx={{width: '100%'}}>
            <HeroSection/>
            <FeaturesSection/>
        </Box>
    );
}
