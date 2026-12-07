// Calendar marks. Expiry rules are computed; policy-meeting dates are a list you should check and edit.
// US FOMC 2026 decision days and RBI MPC dates: verify on federalreserve.gov and rbi.org.in, then edit below.
const FOMC_2026 = ['2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-07-29', '2026-09-16', '2026-10-28', '2026-12-09'];
const RBI_MPC = []; // add decision dates as 'YYYY-MM-DD' once RBI publishes the schedule

function monthEvents(market, year, month) {
  const n = new Date(year, month + 1, 0).getDate();
  const days = d => new Date(year, month, d).getDay();
  const ev = {};
  const key = d => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (market === 'IN') {
    const tue = []; for (let d = 1; d <= n; d++) if (days(d) === 2) tue.push(d);
    tue.forEach(d => (ev[d] = 'NIFTY weekly expiry'));
    if (tue.length) ev[tue[tue.length - 1]] = 'Monthly F&O expiry';
    for (let d = 1; d <= n; d++) if (RBI_MPC.includes(key(d))) ev[d] = 'RBI policy';
  } else {
    const fri = []; for (let d = 1; d <= n; d++) if (days(d) === 5) fri.push(d);
    if (fri[2]) ev[fri[2]] = 'Monthly OPEX';
    for (let d = 1; d <= n; d++) if (FOMC_2026.includes(key(d))) ev[d] = 'FOMC decision';
  }
  return ev;
}

module.exports = { monthEvents };
