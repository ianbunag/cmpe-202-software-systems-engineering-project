import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';

export default function LoadingWrapper({isLoading, message, children}) {
    if (isLoading) {
        return <LoadingView message={message}/>;
    }

    return children;
}

export function LoadingView({message}) {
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
            <Container
                maxWidth="sm"
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                }}
            >
                <CircularProgressBar size={56} color="#FF385C"/>
                {message && (
                    <Typography
                        variant="body1"
                        color="text.secondary"
                        sx={{
                            mt: 3,
                            fontWeight: 500,
                            fontSize: {xs: '1rem', sm: '1.1rem'},
                            letterSpacing: '0.2px',
                        }}
                    >
                        {message}
                    </Typography>
                )}
            </Container>
        </Box>
    );
}

export function CircularProgressBar({size = 56, color = '#FF385C'}) {
    return (
        <Box
            component="span"
            sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: size,
                height: size,
                '@keyframes spin': {
                    '0%': {transform: 'rotate(0deg)'},
                    '100%': {transform: 'rotate(360deg)'},
                },
                '@keyframes dash': {
                    '0%': {
                        strokeDasharray: '1px, 150px',
                        strokeDashoffset: '0px',
                    },
                    '50%': {
                        strokeDasharray: '90px, 150px',
                        strokeDashoffset: '-35px',
                    },
                    '100%': {
                        strokeDasharray: '90px, 150px',
                        strokeDashoffset: '-124px',
                    },
                },
            }}
        >
            <Box
                component="svg"
                viewBox="0 0 50 50"
                sx={{
                    width: size,
                    height: size,
                    animation: 'spin 1.4s linear infinite',
                    display: 'block',
                }}
            >
                <circle
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="4"
                />
                <circle
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    stroke={color}
                    strokeWidth="4"
                    strokeLinecap="round"
                    style={{
                        animation: 'dash 1.4s ease-in-out infinite',
                    }}
                />
            </Box>
        </Box>
    );
}
