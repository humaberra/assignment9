// Reasoning question 2: how long does one bcrypt hash take with cost 10,
// 12 and 14 on this computer? Each cost is measured 3 times.
//   npm run bcrypt-timing
import bcrypt from 'bcrypt';

const PASSWORD = 'correct-horse-42';

for (const cost of [10, 12, 14]) {
  const times = [];
  for (let i = 0; i < 3; i += 1) {
    const start = performance.now();
    await bcrypt.hash(PASSWORD, cost);
    times.push(performance.now() - start);
  }
  const average = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(
    `cost ${cost}: ${times.map((t) => t.toFixed(0)).join(' ms, ')} ms (average ${average.toFixed(0)} ms, ` +
      `${(1000 / average).toFixed(1)} hashes per second)`
  );
}
