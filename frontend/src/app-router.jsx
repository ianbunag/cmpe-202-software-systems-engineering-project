import {BrowserRouter, Route, Routes} from 'react-router';
import GuardedPage from './components/guarded-page.jsx';
import NavigationScroll from './components/navigation-scroll.jsx';
import HostDashboardPage from './pages/host/index.jsx';
import MyListingsPage from './pages/listings/index.jsx';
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
import BookingsPage from './pages/bookings/index.jsx';
import AdminDashboardPage from './pages/admin/index.jsx';
import ApprovalsPage from './pages/approvals/index.jsx';
import ManagementPage from './pages/management/index.jsx';

export default function AppRouter() {
    return (
        <BrowserRouter>
            <NavigationScroll/>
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
                                <BookingsPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/host"
                        element={
                            <GuardedPage allowedRoles={['host']}>
                                <HostDashboardPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/listings"
                        element={
                            <GuardedPage allowedRoles={['host']}>
                                <MyListingsPage/>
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
                                <ApprovalsPage/>
                            </GuardedPage>
                        }
                    />
                    <Route
                        path="/management"
                        element={
                            <GuardedPage allowedRoles={['admin']}>
                                <ManagementPage/>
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
