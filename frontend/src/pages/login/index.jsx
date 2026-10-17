import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import useTitle from '../../hooks/use-title.js';
import useAuth from './../../hooks/use-auth.js';
import RegistrationForm from './registration-form.jsx';
import SignInCard from './sign-in-card.jsx';

export default function LoginPage() {
    useTitle('Sign In');
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const redirectParam = searchParams.get('redirect');

    const {
        role,
        user,
        isAuthenticated,
        loading,
        error,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        completeRegistration,
        sendPasswordReset,
        clearError,
    } = useAuth();

    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [signupRole, setSignupRole] = useState('customer');

    useEffect(() => {
        if (isAuthenticated && role && role !== 'unregistered') {
            navigate(getDestination(role, redirectParam), { replace: true });
        }
    }, [isAuthenticated, role, redirectParam, navigate]);

    async function handleGoogleLogin() {
        clearError();
        try {
            const res = await loginWithGoogle();
            if (res?.role && res.role !== 'unregistered') {
                navigate(getDestination(res.role, redirectParam), { replace: true });
            }
        } catch {
            // Handled in useAuth state
        }
    }

    async function handleEmailAuth(e) {
        e.preventDefault();
        clearError();

        try {
            if (isSignUp) {
                const res = await registerWithEmail(email, password, name, signupRole);
                if (res?.role) {
                    navigate(getDestination(res.role, redirectParam), { replace: true });
                }
            } else {
                const res = await loginWithEmail(email, password);
                if (res?.role && res.role !== 'unregistered') {
                    navigate(getDestination(res.role, redirectParam), { replace: true });
                }
            }
        } catch {
            // Handled in useAuth state
        }
    }

    async function handleCompleteRegistration(selectedRole, confirmedName) {
        clearError();
        try {
            const res = await completeRegistration(selectedRole, confirmedName);
            if (res?.role) {
                navigate(getDestination(res.role, redirectParam), { replace: true });
            }
        } catch {
            // Handled in useAuth state
        }
    }

    return (
        <Box
            sx={{
                py: { xs: 6, md: 10 },
                minHeight: 'calc(100vh - 160px)',
                display: 'flex',
                alignItems: 'center',
                background: 'linear-gradient(180deg, #F8FAFC 0%, #FFFFFF 100%)',
            }}
        >
            <Container maxWidth="sm">
                <Paper
                    elevation={0}
                    sx={{
                        p: { xs: 3, sm: 5 },
                        borderRadius: 4,
                        border: 1,
                        borderColor: 'divider',
                        boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.08)',
                        backgroundColor: 'background.paper',
                    }}
                >
                    {role === 'unregistered' ? (
                        <RegistrationForm
                            user={user}
                            error={error}
                            loading={loading}
                            onComplete={handleCompleteRegistration}
                        />
                    ) : (
                        <SignInCard
                            isSignUp={isSignUp}
                            onToggleSignUp={() => {
                                setIsSignUp(!isSignUp);
                                clearError();
                            }}
                            email={email}
                            setEmail={setEmail}
                            password={password}
                            setPassword={setPassword}
                            name={name}
                            setName={setName}
                            signupRole={signupRole}
                            setSignupRole={setSignupRole}
                            loading={loading}
                            error={error}
                            onGoogleLogin={handleGoogleLogin}
                            onEmailAuth={handleEmailAuth}
                            onSendPasswordReset={sendPasswordReset}
                            onClearError={clearError}
                        />
                    )}
                </Paper>
            </Container>
        </Box>
    );
}

function getDestination(role, redirectParam) {
    if (redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')) {
        return redirectParam;
    }
    if (role === 'host') return '/host';
    if (role === 'admin') return '/admin';
    if (role === 'customer') return '/rentals';
    return '/';
}
