import {useEffect, useState} from 'react';
import {Navigate, useParams} from 'react-router';
import Alert from '@mui/material/Alert';
import Container from '@mui/material/Container';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import NotFoundPage from '../../components/not-found-page.jsx';
import {apiFetch} from '../../services/api.js';
import useTitle from '../../hooks/use-title.js';
import {ListingForm} from './new.jsx';
import {loadListingForEdit} from './edit-listing.js';

export default function EditListingPage() {
    useTitle('Edit Listing');
    const {id} = useParams();
    const [result, setResult] = useState({id: null});
    useEffect(() => {
        let active = true;
        loadListingForEdit(id, apiFetch)
            .then((values) => {if (active) setResult({id, values});})
            .catch((error) => {if (active) setResult({id, error});});
        return () => {active = false;};
    }, [id]);
    if (result.id !== id) return <Container sx={{py: 8}}><CircularProgressBar/></Container>;
    if ([401, 403].includes(result.error?.status)) return <Navigate to="/listings/error" replace/>;
    if (result.error?.status === 404) return <NotFoundPage/>;
    if (result.error) return <Container sx={{py: 8}}><Alert severity="error">{result.error.message}</Alert></Container>;
    return <ListingForm key={id} initialValues={result.values} listingId={id}/>;
}
