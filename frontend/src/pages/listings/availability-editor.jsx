import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormControl from '@mui/material/FormControl';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {AVAILABILITY_LIMIT, availabilityWindowCount, createAvailabilityWindow, selectedWeekdays, WEEKDAYS} from './listing-availability.js';

export default function AvailabilityEditor({rows, onChange, errors, disabled}) {
    const update = (index, change) => onChange(rows.map((row, position) => position === index ? {...row, ...change} : row));
    return <Stack component="section" aria-label="Booking availability" spacing={2}>
        <Typography variant="h6" component="h2" fontWeight={700}>Booking availability</Typography>
        <Typography variant="body2" color="text.secondary">
            Set windows in local property time. Select one or more weekdays to share the same weekly window. Every night of a stay needs an available window.
            Date-specific windows replace the entire weekly schedule for that date. A date with only a blocked window is closed.
            Blocks subtract time from available windows; existing confirmed bookings are preserved when you change this schedule.
        </Typography>
        {!rows.some((row) => row.is_available) && <Alert severity="warning">No available windows are configured. Guests cannot book this listing, even after approval, until you add an available window.</Alert>}
        {errors.availability && <Alert severity="error">{errors.availability}</Alert>}
        {rows.map((row, index) => {
            const prefix = `availability.${index}`;
            const allDay = ['00:00', '00:00:00'].includes(row.start_time) && row.end_time === '23:59:59';
            const field = (name, label, options = {}) => <TextField
                id={`availability-${index}-${name}`} label={label} fullWidth value={row[name]}
                onChange={(event) => update(index, {[name]: event.target.value})} disabled={disabled}
                error={Boolean(errors[`${prefix}.${name}`])} helperText={errors[`${prefix}.${name}`]} {...options}/>;
            return <Paper component="section" aria-label={`Booking window ${index + 1}`} key={index} variant="outlined" sx={{p: 2, borderRadius: 2}}>
                <Stack spacing={2}>
                    <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                        <Typography fontWeight={700}>Window {index + 1}</Typography>
                        <Button color="error" disabled={disabled} aria-label={`Remove booking window ${index + 1}`} onClick={() => onChange(rows.filter((_, position) => position !== index))}>Remove window</Button>
                    </Stack>
                    {errors[prefix] && <Alert severity="error">{errors[prefix]}</Alert>}
                    <Grid container spacing={2}>
                        <Grid size={{xs: 12, sm: 6}}>{field('schedule_type', 'Schedule', {select: true,
                            onChange: (event) => update(index, {schedule_type: event.target.value, days_of_week: event.target.value === 'weekly' ? ['1'] : [], availability_date: ''}),
                            children: [<MenuItem value="weekly" key="weekly">Weekly</MenuItem>, <MenuItem value="date_override" key="date">Specific date</MenuItem>]})}</Grid>
                        <Grid size={{xs: 12, sm: 6}}>{row.schedule_type === 'weekly'
                            ? <FormControl component="fieldset" fullWidth disabled={disabled} error={Boolean(errors[`${prefix}.days_of_week`])}>
                                <FormLabel component="legend">Weekdays</FormLabel>
                                <FormGroup row>{WEEKDAYS.map((day, number) => <FormControlLabel label={day} key={day} control={<Checkbox
                                    checked={selectedWeekdays(row).map(String).includes(String(number))} disabled={disabled}
                                    onChange={(event) => update(index, {days_of_week: (event.target.checked
                                        ? [...selectedWeekdays(row).map(String), String(number)]
                                        : selectedWeekdays(row).map(String).filter((value) => value !== String(number))).sort((a, b) => Number(a) - Number(b))})}/>}/>)}</FormGroup>
                                <FormHelperText>{errors[`${prefix}.days_of_week`] || 'Select all days that use these times.'}</FormHelperText>
                            </FormControl>
                            : field('availability_date', 'Date', {type: 'date', slotProps: {inputLabel: {shrink: true}, htmlInput: {min: '1000-01-01', max: '9999-12-31'}}})}</Grid>
                        <Grid size={{xs: 12, sm: 6}}><TextField select fullWidth label="Window type" value={row.is_available ? 'available' : 'blocked'} disabled={disabled}
                            onChange={(event) => update(index, {is_available: event.target.value === 'available'})}
                            error={Boolean(errors[`${prefix}.is_available`])} helperText={errors[`${prefix}.is_available`]}>
                            <MenuItem value="available">Available</MenuItem><MenuItem value="blocked">Blocked</MenuItem>
                        </TextField></Grid>
                        <Grid size={{xs: 12, sm: 6}}><FormControlLabel label="All day" control={<Checkbox checked={allDay} disabled={disabled}
                            onChange={(event) => update(index, {start_time: event.target.checked ? '00:00' : '', end_time: event.target.checked ? '23:59:59' : ''})}/>}/></Grid>
                        <Grid size={{xs: 12, sm: 6}}>{field('start_time', 'Start time', {type: 'time', disabled: disabled || allDay, slotProps: {inputLabel: {shrink: true}, htmlInput: {step: 1}}})}</Grid>
                        <Grid size={{xs: 12, sm: 6}}>{field('end_time', 'End time', {type: 'time', disabled: disabled || allDay, slotProps: {inputLabel: {shrink: true}, htmlInput: {step: 1}}})}</Grid>
                    </Grid>
                </Stack>
            </Paper>;
        })}
        <Box><Stack direction={{xs: 'column', sm: 'row'}} spacing={1}>
            <Button variant="outlined" disabled={disabled || rows.length >= AVAILABILITY_LIMIT || availabilityWindowCount(rows) >= AVAILABILITY_LIMIT} onClick={() => onChange([...rows, createAvailabilityWindow('weekly')])}>Add weekly window</Button>
            <Button variant="outlined" disabled={disabled || rows.length >= AVAILABILITY_LIMIT || availabilityWindowCount(rows) >= AVAILABILITY_LIMIT} onClick={() => onChange([...rows, createAvailabilityWindow('date_override')])}>Add date-specific window</Button>
        </Stack></Box>
        <Typography variant="caption" color="text.secondary">Available windows may overlap blocked windows. Windows of the same type on the same day must not overlap. Split overnight windows across two days. Up to {AVAILABILITY_LIMIT} windows; each selected weekday counts as one.</Typography>
    </Stack>;
}
