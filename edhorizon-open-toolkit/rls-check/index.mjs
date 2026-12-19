// Read-only policy checks. Caller supplies a query executed as the named test identity.
export async function checkVisibility(cases, query) {
  if (!Array.isArray(cases)||!cases.length||typeof query!=='function') throw new TypeError('Expected cases and query');
  const names=new Set();
  const results=[];
  for(const c of cases) {
    if(typeof c.name!=='string'||!c.name||names.has(c.name)||typeof c.identity!=='string'||!c.identity||typeof c.resource!=='string'||!c.resource||!Array.isArray(c.expectedIds)||!c.expectedIds.every(x=>typeof x==='string')||new Set(c.expectedIds).size!==c.expectedIds.length) throw new TypeError('Invalid or duplicate test case');
    names.add(c.name);
    try {
      const actual=await query({identity:c.identity,resource:c.resource});
      if(!Array.isArray(actual)||!actual.every(x=>typeof x==='string')||new Set(actual).size!==actual.length) throw new TypeError('Query must return unique string IDs');
      const expected=new Set(c.expectedIds), observed=new Set(actual);
      const unexpected=[...observed].filter(x=>!expected.has(x));
      const missing=[...expected].filter(x=>!observed.has(x));
      // Do not return row IDs or raw errors, which may contain sensitive details.
      results.push({name:c.name,pass:!unexpected.length&&!missing.length,unexpectedCount:unexpected.length,missingCount:missing.length});
    } catch { results.push({name:c.name,pass:false,error:'Query failed or returned invalid data'}); }
  }
  return {pass:results.every(r=>r.pass),results};
}
export function assertVisibility(report) {
  if (!report||report.pass!==true||!Array.isArray(report.results)||!report.results.length||!report.results.every(r=>r.pass===true)) throw new Error('Visibility checks failed');
}
