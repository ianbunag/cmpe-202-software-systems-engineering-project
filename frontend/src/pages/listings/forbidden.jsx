import {Link} from 'react-router';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import useTitle from '../../hooks/use-title.js';

export default function HostForbiddenPage() {
    useTitle('403 Forbidden');
    return (
        <Container maxWidth="md" sx={{py: 12, textAlign: 'center'}}>
            <Typography component="h1" variant="h4" sx={{mb: 4, fontWeight: 800}}>403 Forbidden access to host specific page</Typography>
            <Button component={Link} to="/" variant="contained" sx={{textTransform: 'none'}}>Return to Homepage</Button>
        </Container>
    );
}
