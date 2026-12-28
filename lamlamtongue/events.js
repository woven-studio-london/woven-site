// Every event's public details. Newest first. Nothing private goes here: no address, no guest codes.
// photos: the home page's running order, by each public photo's mark (the start of its preview's SHA-256). Any others follow in upload order.
export const events = [
  { slug: 'christmas2026', title: 'Christmas party', starts: '2026-12-26T17:00:00Z', ends: '2026-12-27T03:00:00Z', opens: '2026-12-26T00:00:00Z', till: 'late', area: 'West London', capacity: 12, costPence: null, registration: false,
    photos: ['d0304e60', '168bf718', 'afc64523', '59f811f1', '2f85f7cb'] },
];
for (const e of events) {
  e.phase = Date.now() >= Date.parse(e.ends) ? 'after' : Date.now() >= Date.parse(e.opens) ? 'night' : 'before';
}
