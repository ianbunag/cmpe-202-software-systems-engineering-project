import {BrowserRouter, Route, Routes} from 'react-router';
import PageTitle from './components/page-title.jsx';
import CompanyDetailsPage from './company-details-page/index.jsx';
import LandingPage from './landing-page/index.jsx';
import RootLayout from './layouts/root-layout.jsx';
import LoginPage from './login-page/index.jsx';
import NotFoundPage from './not-found-page/index.jsx';
import PrivacyPage from './privacy-page/index.jsx';
import TermsPage from './terms-page/index.jsx';

export default function AppRouter() {
    const appName = import.meta.env.VITE_APP_NAME;

    return (
        <BrowserRouter>
            <Routes>
                <Route element={<RootLayout/>}>
                    <Route
                        path="/"
                        element={
                            <PageTitle title={`${appName} | Vacation Rentals & Stays`}>
                                <LandingPage/>
                            </PageTitle>
                        }
                    />
                    <Route
                        path="/login"
                        element={
                            <PageTitle title={`Sign In | ${appName}`}>
                                <LoginPage/>
                            </PageTitle>
                        }
                    />
                    <Route
                        path="/privacy"
                        element={
                            <PageTitle title={`Privacy Policy | ${appName}`}>
                                <PrivacyPage/>
                            </PageTitle>
                        }
                    />
                    <Route
                        path="/terms"
                        element={
                            <PageTitle title={`Terms of Service | ${appName}`}>
                                <TermsPage/>
                            </PageTitle>
                        }
                    />
                    <Route
                        path="/company-details"
                        element={
                            <PageTitle title={`Company Details | ${appName}`}>
                                <CompanyDetailsPage/>
                            </PageTitle>
                        }
                    />
                    <Route
                        path="*"
                        element={
                            <PageTitle title={`Page Not Found | ${appName}`}>
                                <NotFoundPage/>
                            </PageTitle>
                        }
                    />
                </Route>
            </Routes>
        </BrowserRouter>
    );
}
