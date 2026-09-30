import Box from '@mui/material/Box';
import {Outlet} from 'react-router';
import AppFooter from '../components/app-footer.jsx';
import NavigationBar from '../components/navigation-bar.jsx';

export default function RootLayout() {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                minHeight: '100vh',
            }}
        >
            <NavigationBar/>
            <Box component="main" sx={{flexGrow: 1}}>
                <Outlet/>
            </Box>
            <AppFooter/>
        </Box>
    );
}
