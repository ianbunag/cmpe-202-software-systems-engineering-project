import {useRef, useState} from 'react';
import {useNavigate} from 'react-router';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';
import {apiFetch} from '../../services/api.js';
import {deleteListing} from './listing-details.js';

export default function DeleteListingDialog({listing, onClose, onDeleted}) {
    const navigate = useNavigate();
    const pending = useRef(false);
    const [deleting, setDeleting] = useState(false);
    const close = () => {if (!pending.current) onClose();};
    async function confirm() {
        if (pending.current) return;
        pending.current = true;
        setDeleting(true);
        await deleteListing(listing.id, apiFetch, (path, options) => {
            if (path === '/listings' && onDeleted) onDeleted();
            else navigate(path, options);
        });
    }
    return (
        <Dialog open onClose={close} fullWidth maxWidth="xs" aria-labelledby="delete-listing-confirmation" aria-busy={deleting}>
            <DialogTitle id="delete-listing-confirmation" sx={{textAlign: 'center', pt: 3}}>
                Deletion of Listing cannot be Recovered, Are you sure?
            </DialogTitle>
            <DialogActions sx={{justifyContent: 'center', px: 3, pb: 3}}>
                <Button variant="contained" color="error" disabled={deleting} onClick={confirm} sx={{textTransform: 'none'}}>
                    {deleting ? 'Deleting…' : 'Yes, Delete'}
                </Button>
                <Button variant="contained" autoFocus disabled={deleting} onClick={close} sx={{textTransform: 'none', color: 'common.white', bgcolor: 'grey.600', '&:hover': {bgcolor: 'grey.700'}}}>Cancel</Button>
            </DialogActions>
        </Dialog>
    );
}
