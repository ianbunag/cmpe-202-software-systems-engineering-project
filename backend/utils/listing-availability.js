export const AVAILABILITY_LIMIT = 200;
const FIELDS = ['schedule_type', 'day_of_week', 'availability_date', 'start_time', 'end_time', 'is_available'];
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

function validDate(value) {
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Undefined preserves a legacy edit's calendar; [] explicitly closes it.
export function validateAvailability(input) {
    const errors = {};
    if (input === undefined) return {availability: undefined, errors};
    if (!Array.isArray(input) || input.length > AVAILABILITY_LIMIT) {
        return {errors: {availability: `Provide an array of up to ${AVAILABILITY_LIMIT} booking windows.`}};
    }
    const availability = input.map((row, index) => {
        const key = `availability.${index}`;
        if (!row || typeof row !== 'object' || Array.isArray(row) || Object.keys(row).some((field) => !FIELDS.includes(field))) {
            errors[key] = 'Provide only the booking window fields, without listing or window IDs.';
            return null;
        }
        const weekly = row.schedule_type === 'weekly';
        if (!weekly && row.schedule_type !== 'date_override') errors[`${key}.schedule_type`] = 'Choose a weekly or date-specific window.';
        if (weekly && (!Number.isInteger(row.day_of_week) || row.day_of_week < 0 || row.day_of_week > 6)) {
            errors[`${key}.day_of_week`] = 'Choose a weekday.';
        }
        if (!weekly && !validDate(row.availability_date)) errors[`${key}.availability_date`] = 'Enter a valid date from 1000-01-01 to 9999-12-31.';
        if ((weekly && row.availability_date != null) || (!weekly && row.day_of_week != null)) errors[key] = 'Use a weekday or a date, not both.';
        if (typeof row.is_available !== 'boolean') errors[`${key}.is_available`] = 'Choose available or blocked.';
        const times = {};
        for (const field of ['start_time', 'end_time']) {
            if (typeof row[field] !== 'string' || !TIME.test(row[field])) errors[`${key}.${field}`] = 'Enter a valid local time.';
            else times[field] = row[field].length === 5 ? `${row[field]}:00` : row[field];
        }
        if (times.start_time && times.end_time && times.start_time >= times.end_time) {
            errors[`${key}.end_time`] = 'End time must be after start time on the same day. Split overnight windows across days.';
        }
        return {schedule_type: row.schedule_type, day_of_week: weekly ? row.day_of_week : null,
            availability_date: weekly ? null : row.availability_date, ...times, is_available: row.is_available};
    });
    const groups = new Map();
    for (const [index, row] of availability.entries()) {
        if (!row || Object.keys(errors).some((key) => key === `availability.${index}` || key.startsWith(`availability.${index}.`))) continue;
        const group = `${row.schedule_type}:${row.day_of_week ?? row.availability_date}:${row.is_available}`;
        if (!groups.has(group)) groups.set(group, []);
        const previous = groups.get(group);
        if (previous.some((other) => row.start_time < other.end_time && row.end_time > other.start_time)) {
            errors[`availability.${index}.start_time`] = 'Windows of the same type cannot overlap on the same day.';
        }
        previous.push(row);
    }
    // Available and blocked windows may overlap: the resolver subtracts blocks.
    return {availability, errors};
}
