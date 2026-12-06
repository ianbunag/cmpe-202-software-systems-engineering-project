import {useState} from 'react';
import {Link, Navigate} from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TablePagination from '@mui/material/TablePagination';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {filterOwnedListings, formatMoney} from '../host/host-dashboard.js';
import ListingStatus from '../host/listing-status.jsx';
import useHostData from '../host/use-host-data.js';
import DeleteListingDialog from './delete-listing-dialog.jsx';

export default function MyListingsPage() {
    useTitle('My Listings');
    const result = useHostData(['/host/listings']);
    const [status, setStatus] = useState('all');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const [removing, setRemoving] = useState(null);
    const [notice, setNotice] = useState('');
    if (result.forbidden) return <Navigate to="/listings/error" replace/>;
    const listings = result.data?.[0].listings ?? [];
    const filtered = filterOwnedListings(listings, {status, query});
    const shownPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / 10) - 1));
    return (
        <Container maxWidth="lg" sx={{py: {xs: 4, md: 6}}} aria-busy={Boolean(result.loading)}>
            <Stack spacing={3}>
                <Stack direction={{xs: 'column', sm: 'row'}} spacing={2} sx={{justifyContent: 'space-between', alignItems: {sm: 'center'}}}>
                    <Box><Typography variant="h4" component="h1" fontWeight={800}>My Listings</Typography>
                        <Typography color="text.secondary">Manage your properties and track approval status.</Typography></Box>
                    <Stack direction="row" spacing={1}>
                        <Button component={Link} to="/host">Dashboard</Button>
                        <Button component={Link} to="/listings/new" variant="contained">New Listing</Button>
                    </Stack>
                </Stack>
                {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
                <Stack direction={{xs: 'column', sm: 'row'}} spacing={2}>
                    <TextField label="Search properties or addresses" value={query} onChange={(event) => {setQuery(event.target.value); setPage(0);}} sx={{flex: 1}}/>
                    <TextField select label="Status" value={status} onChange={(event) => {setStatus(event.target.value); setPage(0);}} sx={{minWidth: 220}}>
                        <MenuItem value="all">All statuses</MenuItem><MenuItem value="approved">Approved</MenuItem>
                        <MenuItem value="pending">Pending admin approval</MenuItem><MenuItem value="removed">Removed</MenuItem>
                    </TextField>
                </Stack>
                {result.loading && <CircularProgressBar size={40} sx={{alignSelf: 'center', my: 4}}/>}
                {result.error && <Alert severity="error" action={<Button color="inherit" onClick={result.retry}>Try again</Button>}>{result.error}</Alert>}
                {result.data && <>
                    <Typography color="text.secondary">{filtered.length} of {listings.length} properties</Typography>
                    {!filtered.length && <Paper variant="outlined" sx={{p: 4, textAlign: 'center'}}>
                        <Typography>{listings.length ? 'No properties match these filters.' : 'You have no listings yet. Add your first property to get started.'}</Typography>
                    </Paper>}
                    {filtered.slice(shownPage * 10, shownPage * 10 + 10).map((listing) => (
                        <Paper component="article" variant="outlined" key={listing.id} sx={{p: 3, borderRadius: 3}}>
                            <Stack direction={{xs: 'column', md: 'row'}} spacing={3} sx={{justifyContent: 'space-between'}}>
                                <Stack spacing={1} sx={{alignItems: 'flex-start'}}>
                                    <Typography variant="h6" component="h2" fontWeight={700}>{listing.name}</Typography>
                                    <ListingStatus status={listing.status} role={listing.deleted_by_role}/>
                                    <Typography color="text.secondary">{listing.street_address}, {listing.city}, {listing.state} {listing.zip_code}</Typography>
                                    <Typography>{formatMoney(listing.cost_cents)} / night · Up to {listing.max_guests} guests</Typography>
                                    <Typography variant="body2" color="text.secondary">Last updated: {listing.updated_at ? new Date(listing.updated_at).toLocaleString() : 'Unknown'}</Typography>
                                </Stack>
                                <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                                    <Button component={listing.status === 'removed' ? 'button' : Link} to={listing.status === 'removed' ? undefined : `/listings/${listing.id}`} variant="contained" disabled={listing.status === 'removed'}>Edit</Button>
                                    <Button variant="outlined" color="error" disabled={listing.status === 'removed'} onClick={() => setRemoving(listing)}>Remove</Button>
                                </Stack>
                            </Stack>
                        </Paper>
                    ))}
                    <TablePagination component="div" count={filtered.length} page={shownPage} rowsPerPage={10} rowsPerPageOptions={[10]} onPageChange={(_, value) => setPage(value)}/>
                </>}
            </Stack>
            {removing && <DeleteListingDialog listing={removing} onClose={() => setRemoving(null)} onDeleted={() => {
                setNotice(`“${removing.name}” was removed. Existing bookings are preserved.`);
                setRemoving(null); result.retry();
            }}/>}
        </Container>
    );
}
