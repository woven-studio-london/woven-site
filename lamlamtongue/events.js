// Every event's public details. Newest first. Nothing private goes here: no address, no guest codes.
// photos: the home page's running order, by each public photo's mark (the start of its preview's SHA-256). Any others follow in upload order.
// Each can be framed: x and y put the photo's centre in its 3:2 tile, w is its width (all % of the tile), turn is degrees clockwise.
export const events = [
  { slug: 'christmas2026', title: 'Christmas party', starts: '2026-12-26T17:00:00Z', ends: '2026-12-27T03:00:00Z', opens: '2026-12-26T00:00:00Z', till: 'late', area: 'West London', capacity: 12, costPence: null, registration: false,
    photos: [
      { mark: 'd0304e60' },
      { mark: '168bf718', x: 55.3, y: 51, w: 110.8 },
      { mark: 'afc64523', x: 60.5, y: 14.8, w: 121.3 },
      { mark: '59f811f1', x: 51.4, y: 50.8, w: 103.1 },
      { mark: '2f85f7cb', x: 51.8, y: 52.1, w: 116.9, turn: 6.2 },
    ] },
];
for (const e of events) {
  e.phase = Date.now() >= Date.parse(e.ends) ? 'after' : Date.now() >= Date.parse(e.opens) ? 'night' : 'before';
}
