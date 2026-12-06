export const AVAILABILITY_LIMIT = 200;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const sqlTime = (time) => typeof time === 'string' && time.length === 5 ? `${time}:00` : time;

export function createAvailabilityWindow(type = 'weekly') {
    return {schedule_type: type, days_of_week: type === 'weekly' ? ['1'] : [], availability_date: '',
        start_time: '', end_time: '', is_available: true};
}

export function selectedWeekdays(row) {
    if (row.days_of_week !== undefined) return Array.isArray(row.days_of_week) ? row.days_of_week : [];
    // Accept older single-day form values; the API continues to store one day per row.
    return row.day_of_week == null || row.day_of_week === '' ? [] : [String(row.day_of_week)];
}

export function availabilityWindowCount(rows) {
    return rows.reduce((count, row) => count + (row?.schedule_type === 'weekly' ? selectedWeekdays(row).length : 1), 0);
}

export function availabilityToFormValues(rows) {
    const values = [];
    const groups = new Map();
    for (const row of rows) {
        const value = {
            schedule_type: row.schedule_type, days_of_week: row.schedule_type === 'weekly' ? [String(row.day_of_week)] : [],
            availability_date: row.availability_date ?? '',
            start_time: row.start_time.endsWith(':00') ? row.start_time.slice(0, 5) : row.start_time,
            end_time: row.end_time.endsWith(':00') ? row.end_time.slice(0, 5) : row.end_time,
            is_available: row.is_available,
        };
        const key = JSON.stringify([sqlTime(row.start_time), sqlTime(row.end_time), row.is_available]);
        const group = groups.get(key);
        if (row.schedule_type === 'weekly' && group && !group.days_of_week.includes(String(row.day_of_week))) {
            group.days_of_week.push(String(row.day_of_week));
            group.days_of_week.sort((a, b) => Number(a) - Number(b));
        } else {
            values.push(value);
            // Keep duplicate historical rows visible so overlap validation can flag them.
            if (row.schedule_type === 'weekly' && !group) groups.set(key, value);
        }
    }
    return values;
}

export function toAvailabilityInput(rows) {
    return rows.flatMap((row) => (row.schedule_type === 'weekly' ? selectedWeekdays(row) : [null]).map((day) => ({
        schedule_type: row.schedule_type,
        day_of_week: row.schedule_type === 'weekly' ? (/^[0-6]$/.test(String(day)) ? Number(day) : -1) : null,
        availability_date: row.schedule_type === 'date_override' ? row.availability_date : null,
        start_time: sqlTime(row.start_time), end_time: sqlTime(row.end_time), is_available: row.is_available,
    })));
}

// Backend indexes refer to expanded per-day rows; show their errors on the grouped form window.
export function availabilityErrorField(field, rows) {
    const match = /^availability\.(\d+)(\..*)?$/.exec(field);
    if (!match) return field;
    const indexes = rows.flatMap((row, index) => Array(row.schedule_type === 'weekly' ? selectedWeekdays(row).length : 1).fill(index));
    const index = indexes[Number(match[1])];
    if (index === undefined) return 'availability';
    return `availability.${index}${match[2] === '.day_of_week' ? '.days_of_week' : match[2] || ''}`;
}

export function validateAvailability(rows) {
    const errors = {};
    if (!Array.isArray(rows) || rows.length > AVAILABILITY_LIMIT) return {availability: `Choose up to ${AVAILABILITY_LIMIT} booking windows.`};
    if (availabilityWindowCount(rows) > AVAILABILITY_LIMIT) errors.availability = `Choose up to ${AVAILABILITY_LIMIT} booking windows across all selected weekdays.`;
    const groups = new Map();
    rows.forEach((row, index) => {
        const key = `availability.${index}`;
        if (!row || typeof row !== 'object' || Array.isArray(row)) {errors[key] = 'Invalid booking window.'; return;}
        const weekly = row.schedule_type === 'weekly';
        if (!weekly && row.schedule_type !== 'date_override') errors[`${key}.schedule_type`] = 'Choose a weekly or date-specific window.';
        const days = weekly ? selectedWeekdays(row) : [row.availability_date];
        if (weekly && (!days.length || days.some((day) => !['string', 'number'].includes(typeof day) || !/^[0-6]$/.test(String(day)))
            || new Set(days.map(String)).size !== days.length)) errors[`${key}.days_of_week`] = 'Choose at least one weekday, without duplicates.';
        if (!weekly) {
            const date = typeof row.availability_date === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(row.availability_date)
                ? new Date(`${row.availability_date}T00:00:00Z`) : new Date(NaN);
            if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== row.availability_date) errors[`${key}.availability_date`] = 'Enter a valid date from 1000-01-01 to 9999-12-31.';
        }
        if (typeof row.is_available !== 'boolean') errors[`${key}.is_available`] = 'Choose available or blocked.';
        for (const field of ['start_time', 'end_time']) {
            if (typeof row[field] !== 'string' || !TIME.test(row[field])) errors[`${key}.${field}`] = 'Enter a valid local time.';
        }
        const start = sqlTime(row.start_time), end = sqlTime(row.end_time);
        if (start && end && start >= end) errors[`${key}.end_time`] = 'End time must be after start time on the same day. Split overnight windows across days.';
        if (Object.keys(errors).some((field) => field.startsWith(`${key}.`))) return;
        for (const day of days) {
            const group = `${row.schedule_type}:${day}:${row.is_available}`;
            if (!groups.has(group)) groups.set(group, []);
            const prior = groups.get(group);
            if (prior.some((other) => start < other.end && end > other.start)) errors[`${key}.start_time`] = 'Windows of the same type cannot overlap on the same day.';
            prior.push({start, end});
        }
    });
    return errors;
}
