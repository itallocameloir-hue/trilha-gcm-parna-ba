import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const catalog = JSON.parse(fs.readFileSync(new URL('catalogo-videoaulas.json', root), 'utf8'));
const path = new URL('assets/legacy.js', root);
let html = fs.readFileSync(path, 'utf8');
const days = JSON.parse(html.match(/const days=(\[.*?\]);/s)[1]);
const primary = {}, notes = {}, supplements = {};
const used = new Set();
function checkVideo(video) {
  assert.match(video.id, /^[\w-]{11}$/);
  assert.equal(video.url, 'https://www.youtube.com/watch?v=' + video.id);
}
for (const topic of catalog.topics) {
  if (topic.video) checkVideo(topic.video);
  for (const video of topic.supplements ?? []) checkVideo(video);
  for (const {key, date} of topic.blocks) {
    assert.match(key, /^\d+-[01]$/);
    const [day, shift] = key.split('-').map(Number);
    assert.equal(days[day][0], date);
    assert.equal(days[day][shift ? 6 : 3], topic.subject);
    assert.equal(days[day][shift ? 7 : 4], topic.title);
    assert(!used.has(key), 'Bloco duplicado: ' + key);
    used.add(key);
    if (!topic.video) {
      if (topic.coverageNote) notes[key] = topic.coverageNote;
      continue;
    }
    primary[key] = topic.video.id;
    if (topic.video.note) notes[key] = topic.video.note;
    const choices = (topic.supplements ?? []).map(({id,title}) => ({id,title}));
    assert.equal(new Set([primary[key], ...choices.map(v => v.id)]).size, choices.length + 1);
    if (choices.length) supplements[key] = choices;
  }
}
assert.equal(used.size, days.length * 2);
for (const [name, map] of Object.entries({defaultVideos: primary, defaultVideoNotes: notes, supplementaryVideos: supplements})) {
  const pattern = new RegExp('const ' + name + '=.*?;\\n(?=const )', 's');
  assert(pattern.test(html), 'Mapa ausente: ' + name);
  const data = JSON.stringify(map).replaceAll('<', '\\u003c');
  html = html.replace(pattern, () => 'const ' + name + '=' + data + ';\n');
}
if (process.argv.includes('--check')) assert.equal(fs.readFileSync(path, 'utf8'), html, 'Execute a sincronização antes de publicar.');
else fs.writeFileSync(path, html);
console.log(catalog.topics.length + ' assuntos, ' + Object.keys(primary).length + '/' + used.size + ' blocos com vídeo.');
