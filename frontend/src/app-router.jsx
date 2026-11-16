import {BrowserRouter, Route, Routes} from 'react-router';
import GuardedPage from './components/guarded-page.jsx';
import PlaceholderPage from './components/placeholder-page.jsx';
import CompanyDetailsPage from './pages/company-details.jsx';
import LandingPage from './pages/landing/index.jsx';
import RootLayout from './layouts/root-layout.jsx';
import LoginPage from './pages/login/index.jsx';
import LogoutPage from './pages/logout.jsx';
import NotFoundPage from './components/not-found-page.jsx';
import PrivacyPage from './pages/privacy.jsx';
import TermsPage from './pages/terms.jsx';
import NewListingPage from './pages/listings/new.jsx';
import ListingDetailsPage from './pages/listings/details.jsx';
import EditListingPage from './pages/listings/edit.jsx';
import HostForbiddenPage from './pages/listings/forbidden.jsx';
import RentalsPage from './pages/rentals/index.jsx';
import RentalDetailsPage from './pages/rentals/details.jsx';
import AdminDashboardPage from './pages/admin/index.jsx';

export default function AppRouter() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/logout" element={<LogoutPage/>}/>
                <Route element={<RootLayout/>}>
                    <Route path="/" element={<LandingPage/>}/>
                    <Route path="/login" element={<LoginPage/>}/>
                    <Route path="/listings/error" element={<HostForbiddenPage/>}/>
                    <Route
                        path="/rentals"
                        element={
                            <GuardedPage allowedRoles={['customer']}>
                                <RentalsPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/rentals/:id"
                        element={
                            <GuardedPage allowedRoles={['customer']}>
                                <RentalDetailsPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/bookings"
                        element={
                            <GuardedPage allowedRoles={['customer']}>
                                <PlaceholderPage
                                    heading="My Bookings"
                                    message="View and manage your reservations."
                                />
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/host"
                        element={
                            <GuardedPage allowedRoles={['host']}>
                                <PlaceholderPage
                                    heading="Host Dashboard"
                                    message="Analytics and rental performance."
                                />
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/listings"
                        element={
                            <GuardedPage allowedRoles={['host']}>
                                <PlaceholderPage
                                    heading="My Listings"
                                    message="Manage your property listings."
                                />
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/listings/new"
                        element={
                            <GuardedPage allowedRoles={['host']}>
                                <NewListingPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/listings/:id"
                        element={
                            <GuardedPage allowedRoles={['host']}>
                                <ListingDetailsPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/listings/:id/edit"
                        element={
                            <GuardedPage allowedRoles={['host']}>
                                <EditListingPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/admin"
                        element={
                            <GuardedPage allowedRoles={['admin']}>
                                <AdminDashboardPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/approvals"
                        element={
                            <GuardedPage allowedRoles={['admin']}>
                                <PlaceholderPage
                                    heading="Listing Approvals"
                                    message="Review and approve pending listings."
                                />
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/management"
                        element={
                            <GuardedPage allowedRoles={['admin']}>
                                <PlaceholderPage
                                    heading="Listing Management"
                                    message="Audit and moderate platform listings."
                                />
                            </GuardedPage>
                        }
                    />
                    <Route path="/privacy" element={<PrivacyPage/>}/>
                    <Route path="/terms" element={<TermsPage/>}/>
                    <Route path="/company-details" element={<CompanyDetailsPage/>}/>
                    <Route path="*" element={<NotFoundPage/>}/>
                </Route>
            </Routes>
        </BrowserRouter>
    );
}
