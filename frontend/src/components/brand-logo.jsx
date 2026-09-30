import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {Link} from 'react-router';

export default function BrandLogo({color = 'inherit', iconSize = 28, to = '/'}) {
    return (
        <Box
            component={Link}
            to={to}
            sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1.25,
                textDecoration: 'none',
                color,
                userSelect: 'none',
            }}
        >
            <HouseMark size={iconSize}/>
            <Typography
                variant="h6"
                component="span"
                sx={{
                    fontWeight: 800,
                    letterSpacing: '-0.5px',
                    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                }}
            >
                BAYJ<Box component="span" sx={{color: 'primary.main'}}>bnb</Box>
            </Typography>
        </Box>
    );
}

function HouseMark({size}) {
    return (
        <Box
            component="svg"
            viewBox="0 0 32 32"
            sx={{
                width: size,
                height: size,
                display: 'block',
                flexShrink: 0,
            }}
            aria-hidden="true"
        >
            <path
                d="M16 2.5L2 13.5L5 16L16 7.5L27 16L30 13.5L16 2.5Z"
                fill="#FF385C"
            />
            <path
                d="M6 14.5V28C6 28.5523 6.44772 29 7 29H13V20C13 19.4477 13.4477 19 14 19H18C18.5523 19 19 19.4477 19 20V29H25C25.5523 29 26 28.5523 26 28V14.5L16 6.8L6 14.5Z"
                fill="#FF385C"
            />
            <circle cx="16" cy="13.5" r="2.2" fill="#FFFFFF"/>
        </Box>
    );
}
