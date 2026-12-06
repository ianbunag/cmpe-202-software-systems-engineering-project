import Chip from '@mui/material/Chip';
import {listingStatusLabel} from './host-dashboard.js';

export default function ListingStatus({status, role}) {
    return <Chip size="small" label={listingStatusLabel(status, role)} color={status === 'approved' ? 'success' : status === 'pending' ? 'warning' : 'default'}/>;
}
