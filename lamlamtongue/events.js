// Every event's public details. Newest first. Nothing private goes here: no address, no guest codes.
export const events = [
  { slug: 'christmas2026', title: 'Christmas party', starts: '2026-12-26T17:00:00Z', ends: '2026-12-27T03:00:00Z', opens: '2026-12-26T00:00:00Z', till: 'late', area: 'West London', capacity: 12, costPence: null, registration: false },
];
for (const e of events) {
  e.phase = Date.now() >= Date.parse(e.ends) ? 'after' : Date.now() >= Date.parse(e.opens) ? 'night' : 'before';
}
