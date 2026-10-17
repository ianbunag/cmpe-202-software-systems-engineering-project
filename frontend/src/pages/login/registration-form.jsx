import {useState} from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SvgIcon from '@mui/material/SvgIcon';

function CustomerIcon(props) {
    return (
        <SvgIcon fontSize="large" {...props}>
            <path
                d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
        </SvgIcon>
    );
}

function HostIcon(props) {
    return (
        <SvgIcon fontSize="large" {...props}>
            <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
        </SvgIcon>
    );
}

export default function RegistrationForm({user, error, loading, onComplete}) {
    const [selectedRole, setSelectedRole] = useState('customer');
    const [fullName, setFullName] = useState(user?.name || '');
    const [validationError, setValidationError] = useState('');

    function handleSubmit(e) {
        e.preventDefault();
        setValidationError('');

        if (!fullName.trim()) {
            setValidationError('Please enter your full name.');
            return;
        }

        onComplete(selectedRole, fullName.trim());
    }

    return (
        <Box component="form" onSubmit={handleSubmit}>
            <Box sx={{textAlign: 'center', mb: 3}}>
                <Typography
                    variant="overline"
                    sx={{
                        color: 'primary.main',
                        fontWeight: 700,
                        letterSpacing: 1.5,
                    }}
                >
                    ONE LAST STEP
                </Typography>
                <Typography variant="h5" component="h1" sx={{fontWeight: 800, mt: 0.5, mb: 1}}>
                    Choose Your Role
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    Welcome to BAYJbnb! Select how you would like to use your account.
                </Typography>
            </Box>

            {(error || validationError) && (
                <Alert severity="error" sx={{mb: 3, borderRadius: 2}}>
                    {error || validationError}
                </Alert>
            )}

            <Stack spacing={2.5}>
                <Grid container spacing={2}>
                    <Grid size={{xs: 12, sm: 6}}>
                        <RoleCard
                            title="Guest / Customer"
                            description="Browse, book, and review verified vacation rental stays."
                            icon={<CustomerIcon/>}
                            isSelected={selectedRole === 'customer'}
                            onSelect={() => setSelectedRole('customer')}
                        />
                    </Grid>
                    <Grid size={{xs: 12, sm: 6}}>
                        <RoleCard
                            title="Property Host"
                            description="List properties, manage availability, and host travelers."
                            icon={<HostIcon/>}
                            isSelected={selectedRole === 'host'}
                            onSelect={() => setSelectedRole('host')}
                        />
                    </Grid>
                </Grid>

                <TextField
                    label="Full Name"
                    variant="outlined"
                    fullWidth
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    disabled={loading}
                    slotProps={{
                        inputLabel: {shrink: true},
                    }}
                />

                <TextField
                    label="Email Address"
                    variant="outlined"
                    fullWidth
                    disabled
                    value={user?.email || ''}
                    slotProps={{
                        inputLabel: {shrink: true},
                    }}
                    helperText="Verified via Google authentication"
                />

                <Button
                    type="submit"
                    variant="contained"
                    color="primary"
                    size="large"
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} color="inherit"/> : null}
                    sx={{
                        py: 1.4,
                        fontWeight: 700,
                        borderRadius: 2,
                        textTransform: 'none',
                        fontSize: '1rem',
                        mt: 1,
                    }}
                >
                    {loading ? 'Creating Account...' : 'Complete Registration'}
                </Button>
            </Stack>
        </Box>
    );
}

function RoleCard({title, description, icon, isSelected, onSelect}) {
    return (
        <Card
            variant="outlined"
            sx={{
                height: '100%',
                borderRadius: 3,
                borderColor: isSelected ? 'primary.main' : 'divider',
                borderWidth: isSelected ? 2 : 1,
                backgroundColor: isSelected ? 'action.hover' : 'background.paper',
                transition: 'all 0.15s ease-in-out',
                '&:hover': {
                    borderColor: 'primary.main',
                },
            }}
        >
            <CardActionArea onClick={onSelect} sx={{p: 2, height: '100%'}}>
                <CardContent sx={{p: 0, textAlign: 'center'}}>
                    <Box
                        sx={{
                            color: isSelected ? 'primary.main' : 'text.secondary',
                            mb: 1,
                        }}
                    >
                        {icon}
                    </Box>
                    <Typography variant="subtitle1" sx={{fontWeight: 700, mb: 0.5}}>
                        {title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{display: 'block', lineHeight: 1.4}}>
                        {description}
                    </Typography>
                </CardContent>
            </CardActionArea>
        </Card>
    );
}
