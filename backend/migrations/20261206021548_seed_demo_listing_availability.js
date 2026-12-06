import {dateFromToday, findDemoListings} from '../utils/demo-seed-helpers.js';

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const BUSINESS_DAYS = [1, 2, 3, 4, 5];
const ALL_DAY = {start_time: '00:00:00', end_time: '23:59:59'};
const DAYTIME = {start_time: '08:00:00', end_time: '21:00:00'};

function weeklyRows(days, window, isAvailable = true) {
    return days.map((day) => ({
        schedule_type: 'weekly',
        day_of_week: day,
        availability_date: null,
        ...window,
        is_available: isAvailable,
    }));
}

function nextDayOfWeek(minOffsetDays, targetWeekday) {
    const baseDate = new Date(`${dateFromToday(minOffsetDays)}T00:00:00Z`);
    const delta = (targetWeekday - baseDate.getUTCDay() + 7) % 7;
    return dateFromToday(minOffsetDays + delta);
}

function buildSchedulesByName() {
    const allDaySchedule = () => weeklyRows(ALL_WEEKDAYS, ALL_DAY);

    return new Map([
        ['Sea Cliff Terrace Residence', [
            ...weeklyRows(ALL_WEEKDAYS, DAYTIME),
            {schedule_type: 'date_override', day_of_week: null, availability_date: dateFromToday(38), ...ALL_DAY, is_available: false},
            {schedule_type: 'date_override', day_of_week: null, availability_date: dateFromToday(74), ...ALL_DAY, is_available: false},
        ]],
        ['Naglee Park Craftsman Suite', [
            ...allDaySchedule(),
            {schedule_type: 'weekly', day_of_week: 3, availability_date: null, start_time: '12:00:00', end_time: '14:00:00', is_available: false},
        ]],
        ['Harmon Avenue Resort Penthouse', [
            ...weeklyRows(ALL_WEEKDAYS, {start_time: '07:00:00', end_time: '22:00:00'}),
            {schedule_type: 'date_override', day_of_week: null, availability_date: dateFromToday(52), ...ALL_DAY, is_available: false},
        ]],
        ['Bungalow Heaven Garden House', weeklyRows(ALL_WEEKDAYS, {start_time: '08:00:00', end_time: '20:00:00'})],
        ['Shoreline Park Executive Home', [
            ...weeklyRows(BUSINESS_DAYS, {start_time: '09:00:00', end_time: '19:00:00'}),
            // Special Saturday openings across months 1-3 override the weekday-only default.
            {schedule_type: 'date_override', day_of_week: null, availability_date: nextDayOfWeek(14, 6), start_time: '10:00:00', end_time: '18:00:00', is_available: true},
            {schedule_type: 'date_override', day_of_week: null, availability_date: nextDayOfWeek(49, 6), start_time: '10:00:00', end_time: '18:00:00', is_available: true},
            {schedule_type: 'date_override', day_of_week: null, availability_date: nextDayOfWeek(77, 6), start_time: '10:00:00', end_time: '18:00:00', is_available: true},
        ]],
        ['Santa Clara University Manor', [
            ...allDaySchedule(),
            {schedule_type: 'date_override', day_of_week: null, availability_date: dateFromToday(29), ...ALL_DAY, is_available: false},
        ]],
        ['Eleventh Street Sunlit Studio', [
            ...weeklyRows(ALL_WEEKDAYS, {start_time: '09:00:00', end_time: '21:00:00'}),
            {schedule_type: 'weekly', day_of_week: 2, availability_date: null, start_time: '13:00:00', end_time: '15:00:00', is_available: false},
        ]],
        ['Outer Richmond Surf Retreat', allDaySchedule()],
        ['Catalina Avenue Pasadena Estate', [
            ...weeklyRows(ALL_WEEKDAYS, {start_time: '08:00:00', end_time: '20:00:00'}),
            {schedule_type: 'date_override', day_of_week: null, availability_date: dateFromToday(66), ...ALL_DAY, is_available: false},
        ]],
        ['Athens Street Desert Oasis', allDaySchedule()],
        ['Mountain View Spring Cottage', weeklyRows(ALL_WEEKDAYS, {start_time: '09:00:00', end_time: '20:00:00'})],
        ['Golden Gate Parkside Flat', [
            ...weeklyRows(BUSINESS_DAYS, ALL_DAY),
            {schedule_type: 'date_override', day_of_week: null, availability_date: nextDayOfWeek(21, 0), ...ALL_DAY, is_available: true},
            {schedule_type: 'date_override', day_of_week: null, availability_date: nextDayOfWeek(63, 0), ...ALL_DAY, is_available: true},
        ]],
        ['Cabrillo Avenue Adobe Villa', [
            ...weeklyRows(ALL_WEEKDAYS, DAYTIME),
            {schedule_type: 'weekly', day_of_week: 4, availability_date: null, start_time: '11:00:00', end_time: '13:00:00', is_available: false},
        ]],
        ['William Street Garden Bungalow', allDaySchedule()],
        ['South 12th Victorian Flat', weeklyRows(ALL_WEEKDAYS, {start_time: '08:00:00', end_time: '20:00:00'})],
        ['Spartan Campus Modern Duplex', [
            ...allDaySchedule(),
            {schedule_type: 'date_override', day_of_week: null, availability_date: dateFromToday(81), ...ALL_DAY, is_available: false},
        ]],
        ['SJSU Corridor Brick Townhome', weeklyRows(ALL_WEEKDAYS, {start_time: '09:00:00', end_time: '21:00:00'})],
        ['Tenth Street Heritage Cottage', allDaySchedule()],
        ['Ninth Street Arts Residence', weeklyRows(ALL_WEEKDAYS, {start_time: '08:00:00', end_time: '19:00:00'})],
        ['Eighth Street Quiet Retreat', allDaySchedule()],
        ['Villa Street Sunny Casita', weeklyRows(ALL_WEEKDAYS, {start_time: '09:00:00', end_time: '18:00:00'})],
        ['Koval Lane Strip View Suite', allDaySchedule()],
        ['Stardust Court Cul-de-Sac Home', allDaySchedule()],
        ['Downtown San Jose Courtyard Villa', weeklyRows(ALL_WEEKDAYS, {start_time: '08:00:00', end_time: '20:00:00'})],
        ['Sierra Vista Tech Loft', weeklyRows(BUSINESS_DAYS, ALL_DAY)],
    ]);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findDemoListings(transaction);
        const listingIds = listings.map(({listing_id}) => listing_id);
        if (!listingIds.length) return;

        await transaction('listing_availability').whereIn('listing_id', listingIds).del();

        const schedulesByName = buildSchedulesByName();
        const rows = listings.flatMap(({listing_id: listingId, name}) =>
            (schedulesByName.get(name) ?? []).map((entry) => ({
                listing_id: listingId,
                ...entry,
            })),
        );

        if (rows.length) {
            await transaction('listing_availability').insert(rows);
        }
    });
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findDemoListings(transaction);
        const listingIds = listings.map(({listing_id}) => listing_id);
        if (!listingIds.length) return;

        await transaction('listing_availability').whereIn('listing_id', listingIds).del();
    });
}
