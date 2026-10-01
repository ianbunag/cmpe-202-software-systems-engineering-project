import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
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
                <CircularProgressBar size={56}/>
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

export function CircularProgressBar({size = 56, color = 'primary.main', sx = {}}) {
    return (
        <CircularProgress
            size={size}
            sx={{
                color,
                ...sx,
            }}
        />
    );
}
