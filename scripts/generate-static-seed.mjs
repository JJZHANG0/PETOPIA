// Regenerate the public Pages fixture using only the migrations and their example assets.
import { writeFile } from 'node:fs/promises'
import { openStore } from '../server/store.mjs'

const store = openStore(':memory:')
try {
  const cemeteries = store.cemeteries()
  const worlds = Object.fromEntries(cemeteries.map(({id}) => [id, store.world(id)]))
  const sample = store.memories('example-pet', null)
  const album = sample.album.map(({id, caption, createdAt}) => {
    if (!/^sample-(sunset|rest|lawn|run|portrait)$/.test(id)) throw Error('Unexpected sample photo')
    return { id, asset: id.slice('sample-'.length), caption, createdAt }
  })
  const fixture = { worlds, album, diary: sample.diary }
  await writeFile(new URL('../src/static-seed.json', import.meta.url), JSON.stringify(fixture) + '\n')
} finally {
  store.close()
}
