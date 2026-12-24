// Lo store su file usato dall'adattatore Node: un JSON per chiave, riscritto
// in modo atomico (file temporaneo e rename) così un crash a metà non lascia
// mezzo registro. Fuori da qui per poterlo provare nei test senza montare un
// server HTTP.

import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function fileStore(path) {
  let data = {};
  try {
    data = JSON.parse(await readFile(path, 'utf8'));
    if (!data || typeof data !== 'object') data = {};
  } catch {
    data = {};
  }
  let queue = Promise.resolve();
  const save = () => {
    queue = queue.then(async () => {
      await mkdir(dirname(path), { recursive: true });
      const tmp = `${path}.tmp`;
      await writeFile(tmp, JSON.stringify(data, null, 2));
      await rename(tmp, path);
    }).catch((error) => {
      console.error('salvataggio fallito:', error.message);
    });
    return queue;
  };
  return {
    data,
    get: async (key) => (Object.hasOwn(data, key) ? data[key] : null),
    put: async (key, value) => { data[key] = value; await save(); },
    delete: async (key) => { delete data[key]; await save(); },
    keys: async (prefix = '') => Object.keys(data).filter((key) => key.startsWith(prefix)),
  };
}
