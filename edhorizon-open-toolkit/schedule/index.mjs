const formatters = new Map();
function parts(ms, zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }));
  return Object.fromEntries(formatters.get(zone).formatToParts(ms).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
}
function wallValue(p) { return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second); }
function parseWall(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) throw new RangeError('Use YYYY-MM-DD and HH:mm');
  const ms = Date.parse(date+'T'+time+':00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,16) !== date+'T'+time || +date.slice(0,4)<1900) throw new RangeError('Invalid date or time');
  return ms;
}
function instant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) throw new RangeError('Expected ISO timestamp with offset');
  return Date.parse(value);
}
// Sample offsets around the target day and round-trip each candidate.
export function localToUtc(date, time, zone, disambiguation='reject') {
  if (!['reject','earlier','later'].includes(disambiguation)) throw new RangeError('Invalid disambiguation');
  const wanted = parseWall(date,time), offsets = new Set();
  for(let h=-36;h<=36;h+=3) {
    const t=wanted+h*3600000;
    offsets.add(wallValue(parts(t,zone))-t);
  }
  const matches=[...offsets].map(o=>wanted-o).filter(t=>wallValue(parts(t,zone))===wanted).sort((a,b)=>a-b);
  if (!matches.length) throw new RangeError('Local time does not exist in this zone');
  if (matches.length>1 && disambiguation==='reject') throw new RangeError('Ambiguous local time');
  return new Date(disambiguation==='later'?matches.at(-1):matches[0]).toISOString();
}
export function localTime(iso, zone) {
  const p=parts(instant(iso),zone), pad=n=>String(n).padStart(2,'0');
  return {date: p.year+'-'+pad(p.month)+'-'+pad(p.day), time:pad(p.hour)+':'+pad(p.minute), zone};
}
export function weeklySessions({date,time,zone,count,durationMinutes,disambiguation='reject'}) {
  if (!Number.isInteger(count)||count<1||count>520||!Number.isInteger(durationMinutes)||durationMinutes<1||durationMinutes>1440) throw new RangeError('Invalid count or duration');
  const first=parseWall(date,time);
  return Array.from({length:count},(_,i)=>{
    const day=new Date(first+i*7*86400000).toISOString().slice(0,10);
    const start=localToUtc(day,time,zone,disambiguation);
    return {start,end:new Date(instant(start)+durationMinutes*60000).toISOString()};
  });
}
export function overlaps(a,b) {
  const [as,ae,bs,be]=[a.start,a.end,b.start,b.end].map(instant);
  if(as>=ae||bs>=be) throw new RangeError('Invalid interval');
  return as<be&&bs<ae;
}
export function findConflicts(sessions) {
  for (const s of sessions) overlaps(s,s);
  const out=[];
  for(let i=0;i<sessions.length;i++) for(let j=i+1;j<sessions.length;j++) if(overlaps(sessions[i],sessions[j])) out.push([i,j]);
  return out;
}
