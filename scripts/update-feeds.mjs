import { readFile, rename, writeFile } from 'node:fs/promises';
import { addDays, iso } from '../public/assets/analytics.mjs';
import { liveTasks, paperTask, runTasks } from '../public/assets/feeds.mjs';

const configPath = new URL('../public/data/config.json', import.meta.url);
const output = new URL('../public/data/feeds.json', import.meta.url);
const temporary = new URL('../public/data/feeds.json.tmp', import.meta.url);
const config = JSON.parse(await readFile(configPath, 'utf8'));
let snapshot = { sources: {} };
try { snapshot = JSON.parse(await readFile(output, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }

const today = iso(Date.now());
const tasks = liveTasks(config, today, 180, 48);
if (process.argv.includes('--history')) {
  // One relevance-ranked sample per technology and semester, excluding the live window.
  for (const topic of config.topics) {
    for (let slice = 1; slice <= 3; slice++) {
      const from = addDays(today, -(slice + 1) * 180 + 1);
      const to = addDays(today, -slice * 180);
      tasks.push({ ...paperTask(topic, config.topics, from, to, 24), id: 'crossref-history:' + topic.id + ':' + slice });
    }
  }
}
snapshot.sources = await runTasks(tasks, snapshot.sources, 2);
const active = tasks.filter(task => !snapshot.sources[task.id]?.error);
for (const task of tasks) {
  const result = snapshot.sources[task.id];
  console.log(task.id, result.error || `${result.records.length} registros`);
}
if (!active.length) throw new Error('Ninguna fuente respondió. Se conserva la última captura completa.');
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n');
await rename(temporary, output);
