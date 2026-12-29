// Every event's public details. Newest first. Nothing private goes here: no address, no guest codes.
// photos: the running order and framing of the public photos on the home page, as past-event.js explains. Any others follow in upload order.
// interest: true asks who's interested and which of dates they could make, until the event has a date. Then give it starts, ends, opens and the rest, and drop interest, dates and notes.
export const events = [
  { slug: 'lunarnewyear2027', title: 'Lunar New Year', area: 'West London', interest: true, ends: '2027-02-22T00:00:00Z',
    // Fridays to Sundays from New Year's Eve to the Lantern Festival. England has no bank holiday in between.
    dates: ['2027-02-05', '2027-02-06', '2027-02-07', '2027-02-12', '2027-02-13', '2027-02-14', '2027-02-19', '2027-02-20', '2027-02-21'],
    notes: { '2027-02-05': 'New Year’s Eve', '2027-02-06': 'New Year’s Day', '2027-02-14': 'Valentine’s Day', '2027-02-20': 'Lantern Festival' } },
  { slug: 'christmas2026', title: 'Christmas party', starts: '2026-12-26T17:00:00Z', ends: '2026-12-27T03:00:00Z', opens: '2026-12-26T00:00:00Z', till: 'late', area: 'West London', capacity: 12, costPence: null, registration: false,
    photos: [
      { mark: 'd0304e60' },
      { mark: '168bf718', x: 55.3, y: 51, w: 110.8 },
      { mark: 'afc64523', x: 60.5, y: 14.8, w: 121.3 },
      { mark: '59f811f1', x: 51.4, y: 50.8, w: 103.1 },
      { mark: '2f85f7cb', x: 51.8, y: 52.1, w: 116.9, turn: 6.2 },
    ] },
];
// '2027-02-06' as 'Sat' and '6 Feb'.
const part = (options) => (date) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(date));
export const weekday = part({ weekday: 'short' });
export const dayMonth = part({ day: 'numeric', month: 'short' });
for (const e of events) {
  e.phase = Date.now() >= Date.parse(e.ends) ? 'after' : Date.now() >= Date.parse(e.opens) ? 'night' : 'before';
}
