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
                gap: 0.5,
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
            viewBox="0 5 44 44"
            fill="none"
            sx={{
                width: size,
                height: size,
                display: 'block',
                flexShrink: 0,
            }}
            aria-hidden="true"
        >
            <path fill="#FF385C" d="M31 13h5v8.5l-5-4.2V13z"/>
            <path fill="#FF385C" d="M10 21.5L24 9.8l14 11.7V42H10V21.5z"/>
            <path fill="none" stroke="#FF385C" d="M6 23.5L24 8.5l18 15"/>
            <circle cx="24" cy="29" r="8" fill="#FFFFFF"/>
            <path fill="#FF385C"
                  d="M24 23.2a3.8 3.8 0 0 0-3.8 3.8c0 2.8 3.8 6.8 3.8 6.8s3.8-4 3.8-6.8a3.8 3.8 0 0 0-3.8-3.8zm0 5.2a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8z"/>
        </Box>
    );
}
