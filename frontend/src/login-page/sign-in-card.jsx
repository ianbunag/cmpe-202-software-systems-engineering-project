import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import GoogleIcon from './google-icon.jsx';

export default function SignInCard({
                                       isSignUp,
                                       onToggleSignUp,
                                       email,
                                       setEmail,
                                       password,
                                       setPassword,
                                       name,
                                       setName,
                                       signupRole,
                                       setSignupRole,
                                       loading,
                                       error,
                                       onGoogleLogin,
                                       onEmailAuth,
                                   }) {
    return (
        <Box>
            <Box sx={{textAlign: 'center', mb: 3.5}}>
                <Typography
                    variant="overline"
                    sx={{
                        color: 'primary.main',
                        fontWeight: 700,
                        letterSpacing: 1.5,
                    }}
                >
                    {isSignUp ? 'JOIN BAYJBNB' : 'SECURE ACCESS'}
                </Typography>
                <Typography variant="h4" component="h1" sx={{fontWeight: 800, mt: 0.5, mb: 1}}>
                    {isSignUp ? 'Create an Account' : 'Sign In to BAYJbnb'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    {isSignUp
                        ? 'Sign up to start booking or hosting vacation rentals.'
                        : 'Choose your preferred sign-in method to access your account.'}
                </Typography>
            </Box>

            {error && (
                <Alert severity="error" sx={{mb: 3, borderRadius: 2}}>
                    {error}
                </Alert>
            )}

            <Button
                variant="outlined"
                color="inherit"
                size="large"
                fullWidth
                disabled={loading}
                onClick={onGoogleLogin}
                startIcon={loading ? null : <GoogleIcon/>}
                sx={{
                    py: 1.3,
                    borderColor: '#DADCE0',
                    color: '#3C4043',
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.95rem',
                    borderRadius: 2.5,
                    backgroundColor: 'background.paper',
                    '&:hover': {
                        borderColor: '#C2C5CA',
                        backgroundColor: '#F8F9FA',
                    },
                }}
            >
                {loading ? <CircularProgress size={22} color="inherit"/> : 'Sign in with Google'}
            </Button>

            <Divider sx={{my: 3}}>
                <Typography variant="caption" color="text.secondary" sx={{px: 1, fontWeight: 500}}>
                    OR
                </Typography>
            </Divider>

            <Box component="form" onSubmit={onEmailAuth}>
                <Stack spacing={2}>
                    {isSignUp && (
                        <>
                            <TextField
                                label="Full Name"
                                variant="outlined"
                                fullWidth
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Jane Doe"
                                disabled={loading}
                            />
                            <TextField
                                select
                                label="I want to register as"
                                fullWidth
                                value={signupRole}
                                onChange={(e) => setSignupRole(e.target.value)}
                                disabled={loading}
                            >
                                <MenuItem value="customer">Guest / Customer (Book vacation rentals)</MenuItem>
                                <MenuItem value="host">Property Host (List properties)</MenuItem>
                            </TextField>
                        </>
                    )}

                    <TextField
                        label="Email Address"
                        type="email"
                        variant="outlined"
                        fullWidth
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        disabled={loading}
                    />

                    <TextField
                        label="Password"
                        type="password"
                        variant="outlined"
                        fullWidth
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={loading}
                    />

                    <Button
                        type="submit"
                        variant="contained"
                        color="primary"
                        size="large"
                        fullWidth
                        disabled={loading}
                        sx={{
                            py: 1.3,
                            fontWeight: 700,
                            borderRadius: 2.5,
                            textTransform: 'none',
                            fontSize: '1rem',
                            mt: 1,
                        }}
                    >
                        {loading ? (
                            <CircularProgress size={22} color="inherit"/>
                        ) : isSignUp ? (
                            'Create Account'
                        ) : (
                            'Sign In with Email'
                        )}
                    </Button>

                    <Box sx={{textAlign: 'center', pt: 1}}>
                        <Button
                            variant="text"
                            size="small"
                            onClick={onToggleSignUp}
                            sx={{textTransform: 'none', color: 'text.secondary'}}
                        >
                            {isSignUp
                                ? 'Already have an account? Sign In'
                                : "Don't have an account? Sign Up"}
                        </Button>
                    </Box>
                </Stack>
            </Box>
        </Box>
    );
}
