import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import worker, { parseCalendar } from './worker/index.mjs';

const calendar = events => 'BEGIN:VCALENDAR\nVERSION:2.0\n' + events + 'END:VCALENDAR';
const stay = (start, end, extra = '') =>
  'BEGIN:VEVENT\nDTSTART;VALUE=DATE:' + start + '\nDTEND:' + end + '\n' + extra + 'END:VEVENT\n';

assert.deepEqual(parseCalendar(calendar('')), []);
assert.deepEqual(parseCalendar(calendar(
  stay('20270202','20270204') + stay('20270201','20270203') +
  stay('20270204','20270205') + stay('20270206','20270208','STATUS:CANCELLED\n')
)), [['2027-02-01','2027-02-05']]);
assert.throws(() => parseCalendar(calendar(stay('20270229','20270301'))));
assert.throws(() => parseCalendar(calendar(stay('20270202','20270201'))));
assert.throws(() => parseCalendar('<html>error</html>'));

const html = readFileSync('public/index.html','utf8');
for (const name of readdirSync('public/fotos')) assert.ok(html.includes('fotos/' + name), name);
for (const [,file] of html.matchAll(/(?:src|data-full|href)="(fotos\/[^"]+)"/g)) readFileSync('public/' + file);
assert.ok(!html.includes('ical.booking.com'));

const endpoint = 'https://example.org/api/disponibilidad';
assert.equal((await worker.fetch(new Request(endpoint), {})).status, 503);
assert.equal((await worker.fetch(new Request(endpoint, {method: 'POST'}), {})).status, 405);

const links = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)].map(m=>m[1]);
for (const link of links) {
  if (link.startsWith('#')) assert.ok(html.includes('id="'+link.slice(1)+'"'), link);
  else assert.ok(link === 'tel:+34606082209' || link.startsWith('https://wa.me/34606082209?text=') || link.startsWith('https://www.google.com/maps/'), link);
}
for (const section of ['contacto','disponibilidad']) {
  const block = html.split('id="'+section+'"')[1].split('</section>')[0];
  assert.ok(block.includes('tel:+34606082209') && block.includes('https://wa.me/34606082209?text='));
}
for (const file of ['index.html','main.js','calendar.js','styles.css']) {
  assert.doesNotMatch(readFileSync('public/'+file,'utf8'), /booking\.com|mailto:/i);
}

const reserve = html.match(/<a\b[^>]*\bdirect-link\b[^>]*href="([^"]+)"[^>]*>/);
assert.ok(reserve, 'Botón Reservar en la cabecera');
assert.ok(reserve[1].startsWith('https://wa.me/34606082209?text='));
assert.ok(links.filter(link=>link.startsWith('https://wa.me/')).every(link=>link === reserve[1]));
assert.match(new URL(reserve[1]).searchParams.get('text'), /Casa Mila.*Entrada.*Salida.*personas/s);
