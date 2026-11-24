import {useEffect, useMemo, useState} from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import {CircularProgressBar} from '../../components/loading-wrapper.jsx';
import useTitle from '../../hooks/use-title.js';
import {apiFetch} from '../../services/api.js';
import {
    DEFAULT_PERIOD,
    DEFAULT_SORT,
    PERIOD_OPTIONS,
    buildAnalyticsPath,
    describeScope,
    formatCancellations,
    formatDateRange,
    formatLastActivity,
    isZipFilterValue,
    sortListings,
    zipFilterError,
} from './analytics.js';

const PAPER_SX = {border: '1px solid', borderColor: 'divider', borderRadius: 3};
const LOAD_ERROR = 'Analytics could not be loaded. Check your connection and try again.';

const STATUS_COLORS = {approved: 'success', pending: 'warning', removed: 'default'};

const COLUMNS = [
    {key: 'name', label: 'Listing'},
    {key: 'host_name', label: 'Host'},
    {key: 'zip_code', label: 'ZIP'},
    {key: 'status', label: 'Status'},
    {key: 'last_activity', label: 'Last activity'},
    {key: 'occupied_nights', label: 'Occupied nights', numeric: true},
    {key: 'reserved_nights', label: 'Reserved nights', numeric: true},
    {key: 'cancellations', label: 'Stay cancellations', numeric: true},
];

export default function AdminDashboardPage() {
    useTitle('Admin Dashboard');

    const [days, setDays] = useState(DEFAULT_PERIOD);
    const [zipInput, setZipInput] = useState('');
    const [zipTouched, setZipTouched] = useState(false);
    const [appliedZip, setAppliedZip] = useState('');
    const [hostId, setHostId] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [sort, setSort] = useState(DEFAULT_SORT);
    const [result, setResult] = useState({requestKey: null, data: null, error: ''});

    const path = buildAnalyticsPath({days, zipCode: appliedZip, hostId});
    const requestKey = `${path}#${attempt}`;

    useEffect(() => {
        const controller = new AbortController();

        apiFetch(path, {signal: controller.signal})
            .then(async (response) => {
                const body = await response.json().catch(() => null);
                if (!response.ok || !body?.success) {
                    throw new Error(body?.message || LOAD_ERROR);
                }
                return body;
            })
            .then((data) => setResult({requestKey, data, error: ''}))
            .catch((error) => {
                if (error.name === 'AbortError') return;
                const message = error instanceof TypeError ? LOAD_ERROR : error.message;
                setResult((previous) => ({requestKey, data: previous.data, error: message}));
            });

        return () => controller.abort();
    }, [path, requestKey]);

    const isLoading = result.requestKey !== requestKey;
    const error = isLoading ? '' : result.error;
    const data = error ? null : result.data;
    const rows = useMemo(
        () => (data ? sortListings(data.listings, sort.key, sort.direction) : []),
        [data, sort],
    );

    const zipError = zipTouched ? zipFilterError(zipInput) : '';

    function handleZipChange(event) {
        const value = event.target.value.replace(/\D/g, '').slice(0, 5);
        setZipInput(value);
        if (isZipFilterValue(value)) setAppliedZip(value);
    }

    function handleSort(key) {
        setSort((current) => ({
            key,
            direction: current.key === key && current.direction === 'desc' ? 'asc' : 'desc',
        }));
    }

    return (
        <Container maxWidth="lg" sx={{py: {xs: 4, md: 6}}}>
            <Stack spacing={3}>
                <Box>
                    <Typography variant="h4" component="h1" sx={{fontWeight: 800}}>
                        Admin Dashboard
                    </Typography>
                    <Typography color="text.secondary">
                        Listings, occupied nights, reserved nights, and stay cancellations across the platform.
                    </Typography>
                </Box>

                <Paper elevation={0} sx={{...PAPER_SX, p: {xs: 2.5, md: 3}}}>
                    <Stack direction={{xs: 'column', sm: 'row'}} spacing={3} sx={{alignItems: {sm: 'flex-start'}}}>
                        <Box>
                            <Typography id="period-label" variant="body2" color="text.secondary" sx={{mb: 0.5}}>
                                Period
                            </Typography>
                            <ToggleButtonGroup
                                exclusive
                                aria-labelledby="period-label"
                                value={days}
                                onChange={(event, value) => value !== null && setDays(value)}
                            >
                                {PERIOD_OPTIONS.map((option) => (
                                    <ToggleButton key={option} value={option} sx={{px: 2, height: 56}}>
                                        {option} days
                                    </ToggleButton>
                                ))}
                            </ToggleButtonGroup>
                        </Box>
                        <TextField
                            id="admin-zip-code"
                            label="ZIP code"
                            value={zipInput}
                            onChange={handleZipChange}
                            onBlur={() => setZipTouched(true)}
                            error={Boolean(zipError)}
                            helperText={zipError || 'Leave blank for all ZIP codes.'}
                            slotProps={{htmlInput: {inputMode: 'numeric', maxLength: 5}}}
                            sx={{width: {sm: 180}}}
                        />
                        <TextField
                            select
                            id="admin-host"
                            label="Host"
                            value={hostId}
                            onChange={(event) => setHostId(event.target.value)}
                            helperText="Leave on all hosts to see everyone."
                            sx={{minWidth: {sm: 260}}}
                        >
                            <MenuItem value="">All hosts</MenuItem>
                            {(result.data?.hosts ?? []).map((host) => (
                                <MenuItem key={host.host_id} value={String(host.host_id)}>
                                    {host.name} ({host.email})
                                </MenuItem>
                            ))}
                        </TextField>
                    </Stack>
                </Paper>

                {error && (
                    <Alert
                        severity="error"
                        sx={{borderRadius: 2}}
                        action={<Button color="inherit" size="small" onClick={() => setAttempt((count) => count + 1)}>Try again</Button>}
                    >
                        {error}
                    </Alert>
                )}

                {!error && !data && (
                    <Box sx={{display: 'flex', justifyContent: 'center', py: 8}}>
                        <CircularProgressBar size={40}/>
                    </Box>
                )}

                {data && (
                    <>
                        <SummaryCards data={data} days={data.period_days}/>

                        <Paper elevation={0} sx={{...PAPER_SX, overflow: 'hidden'}}>
                            <Stack
                                direction="row"
                                spacing={2}
                                sx={{p: 2.5, justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap'}}
                            >
                                <Typography variant="h6" component="h2" sx={{fontWeight: 700}}>
                                    Listings
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {describeScope(data)}
                                </Typography>
                            </Stack>
                            <Box sx={{height: 4}}>
                                {isLoading && <LinearProgress aria-label="Updating analytics"/>}
                            </Box>
                            <TableContainer>
                                <Table size="small" aria-label="Listing analytics">
                                    <TableHead>
                                        <TableRow>
                                            {COLUMNS.map((column) => (
                                                <TableCell
                                                    key={column.key}
                                                    align={column.numeric ? 'right' : 'left'}
                                                    sortDirection={sort.key === column.key ? sort.direction : false}
                                                    sx={{fontWeight: 700, whiteSpace: 'nowrap'}}
                                                >
                                                    <TableSortLabel
                                                        active={sort.key === column.key}
                                                        direction={sort.key === column.key ? sort.direction : 'desc'}
                                                        onClick={() => handleSort(column.key)}
                                                    >
                                                        {column.label}
                                                    </TableSortLabel>
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    </TableHead>
                                    <TableBody sx={{opacity: isLoading ? 0.5 : 1}}>
                                        {rows.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={COLUMNS.length} align="center" sx={{py: 4}}>
                                                    <Typography color="text.secondary">
                                                        No listings match these filters.
                                                    </Typography>
                                                </TableCell>
                                            </TableRow>
                                        ) : rows.map((row) => <ListingRow key={row.listing_id} row={row}/>)}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Paper>
                    </>
                )}
            </Stack>
        </Container>
    );
}

function SummaryCards({data, days}) {
    const {listing_counts: counts, nights, windows} = data;
    const cards = [
        {
            label: 'Total listings',
            value: counts.total,
            caption: `${counts.approved} approved, ${counts.removed} removed`,
        },
        {
            label: 'Pending approval',
            value: counts.pending,
            caption: 'Waiting for review',
        },
        {
            label: 'Occupied nights',
            value: nights.occupied,
            caption: `Last ${days} days, ${formatDateRange(windows.occupied)}`,
        },
        {
            label: 'Reserved nights',
            value: nights.reserved,
            caption: `Next ${days} days, ${formatDateRange(windows.reserved)}`,
        },
    ];

    return (
        <Grid container spacing={2}>
            {cards.map((card) => (
                <Grid key={card.label} size={{xs: 12, sm: 6, md: 3}}>
                    <Paper elevation={0} sx={{...PAPER_SX, p: 2.5, height: '100%'}}>
                        <Typography variant="body2" color="text.secondary">{card.label}</Typography>
                        <Typography variant="h4" component="p" sx={{fontWeight: 800, my: 0.5}}>
                            {card.value.toLocaleString()}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">{card.caption}</Typography>
                    </Paper>
                </Grid>
            ))}
        </Grid>
    );
}

function ListingRow({row}) {
    const cancellations = formatCancellations(row);

    return (
        <TableRow hover>
            <TableCell sx={{fontWeight: 600}}>{row.name}</TableCell>
            <TableCell>{row.host_name}</TableCell>
            <TableCell>{row.zip_code}</TableCell>
            <TableCell>
                <Chip size="small" variant="outlined" label={row.status} color={STATUS_COLORS[row.status]}/>
            </TableCell>
            <TableCell sx={{whiteSpace: 'nowrap'}}>{formatLastActivity(row.last_activity)}</TableCell>
            <TableCell align="right">{row.occupied_nights.toLocaleString()}</TableCell>
            <TableCell align="right">{row.reserved_nights.toLocaleString()}</TableCell>
            <TableCell align="right" sx={{whiteSpace: 'nowrap'}}>
                <Typography variant="body2" component="span" color={cancellations.muted ? 'text.secondary' : 'text.primary'}>
                    {cancellations.count !== null && <strong>{cancellations.count} </strong>}
                    {cancellations.detail}
                </Typography>
            </TableCell>
        </TableRow>
    );
}
