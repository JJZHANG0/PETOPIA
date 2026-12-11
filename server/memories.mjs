import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { ApiError } from './api-error.mjs'

const seedPhotos = [
  ['sunset', '一起看日落'],
  ['rest', '在草地上休息'],
  ['lawn', '春日的草坪'],
  ['run', '奔向阳光'],
  ['portrait', '花园里的小豆'],
]

export function addMemories(db) {
  db.exec(`
    CREATE TABLE memory_privacy (
      pet_id TEXT PRIMARY KEY REFERENCES pets ON DELETE CASCADE,
      visibility TEXT NOT NULL CHECK (visibility IN ('public','private'))
    ) STRICT;
    CREATE TABLE memory_album (
      id TEXT PRIMARY KEY, pet_id TEXT NOT NULL REFERENCES pets ON DELETE CASCADE,
      png BLOB NOT NULL, caption TEXT NOT NULL, created_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX album_by_pet ON memory_album(pet_id,created_at);
    CREATE TABLE memory_diary (
      id TEXT PRIMARY KEY, pet_id TEXT NOT NULL REFERENCES pets ON DELETE CASCADE,
      text TEXT NOT NULL, created_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX diary_by_pet ON memory_diary(pet_id,created_at);
    CREATE TABLE memory_requests (
      id TEXT PRIMARY KEY, pet_id TEXT NOT NULL REFERENCES pets ON DELETE CASCADE,
      visitor TEXT NOT NULL REFERENCES sessions, message TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending','granted','denied')), created_at TEXT NOT NULL,
      UNIQUE (pet_id,visitor)
    ) STRICT;
  `)
  const sample = 'example-pet'
  db.prepare('INSERT INTO memory_privacy VALUES (?,?)').run(sample,'public')
  const insert = db.prepare('INSERT INTO memory_album VALUES (?,?,?,?,?)')
  for (const [i,[name,caption]] of seedPhotos.entries()) {
    const png=readFileSync(new URL('./assets/memories/'+name+'.png',import.meta.url))
    insert.run('sample-'+name,sample,png,caption,'2024-11-0'+(i+1)+'T08:00:00.000Z')
  }
  db.prepare('INSERT INTO memory_diary VALUES (?,?,?,?)').run('sample-diary',sample,
    '示例日记 · 小豆最喜欢清晨的草地。每次走到长椅前，它总会停一会儿，等我跟上。',
    '2024-11-03T08:00:00.000Z')
}

// An optional retry key deterministically names a single entry within one pet
// and one kind of content. Existing clients can omit it for separate entries.
function entryId(petId, kind, key) {
  return key ? createHash('sha256').update(JSON.stringify([petId,kind,key])).digest('hex') : randomUUID()
}
function reusedKey() { return new ApiError(409,'REUSED_KEY','这次保存标识已用于其他内容，请重新提交。') }

export function memoryStore(db) {
  const accessQuery = db.prepare(`
    SELECT p.owner_id, p.is_example, COALESCE(v.visibility,'private') AS visibility, r.status,
           EXISTS(SELECT 1 FROM memorials m WHERE m.pet_id=p.id) AS placed
    FROM pets p LEFT JOIN memory_privacy v ON v.pet_id=p.id
    LEFT JOIN memory_requests r ON r.pet_id=p.id AND r.visitor=?
    WHERE p.id=?
  `)
  function accessFor(id, visitor) {
    const pet = accessQuery.get(visitor ?? null,id)
    const owner = !!visitor && pet?.owner_id === visitor
    if (!pet || (!owner && !pet.placed)) throw new ApiError(404,'PET_NOT_FOUND','未找到这份纪念资料。')
    const access = owner || pet.visibility === 'public' ? 'granted' : pet.status ?? 'none'
    return { owner, access, visibility:pet.visibility }
  }
  function requireOwner(id, visitor) {
    if (!accessFor(id,visitor).owner) throw new ApiError(403,'OWNER_REQUIRED','只有伙伴的主人可以管理这份纪念资料。')
  }
  return {
    memories(id, visitor) {
      const view = accessFor(id,visitor)
      const album = view.access === 'granted' ? db.prepare(`SELECT id,caption,created_at AS createdAt
        FROM memory_album WHERE pet_id=? ORDER BY created_at DESC,rowid DESC`).all(id).map(row => ({
          ...row, url:'/api/pets/'+encodeURIComponent(id)+'/memories/album/'+encodeURIComponent(row.id)+'/image'
        })) : []
      const diary = view.access === 'granted' ? db.prepare(`SELECT id,text,created_at AS createdAt
        FROM memory_diary WHERE pet_id=? ORDER BY created_at DESC,rowid DESC`).all(id) : []
      const requests = view.owner ? db.prepare(`SELECT id,message,status,created_at AS createdAt
        FROM memory_requests WHERE pet_id=? ORDER BY created_at DESC,rowid DESC`).all(id) : []
      return { ...view,album,diary,requests }
    },
    albumImage(id, imageId, visitor) {
      if (accessFor(id,visitor).access === 'granted') {
        const photo=db.prepare('SELECT png FROM memory_album WHERE id=? AND pet_id=?').get(imageId,id)
        if (photo) return photo.png
      }
      throw new ApiError(404,'PHOTO_NOT_FOUND','未找到这张照片。')
    },
    requireMemoryOwner: requireOwner,
    setVisibility(id, visitor, visibility) {
      requireOwner(id,visitor)
      db.prepare('INSERT INTO memory_privacy VALUES (?,?) ON CONFLICT(pet_id) DO UPDATE SET visibility=excluded.visibility').run(id,visibility)
    },
    addAlbumImage(id, visitor, png, caption, key) {
      requireOwner(id,visitor)
      const photo=entryId(id,'album',key)
      const insert=db.prepare('INSERT INTO memory_album VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
        .run(photo,id,png,caption,new Date().toISOString())
      if(!insert.changes) {
        const prior=db.prepare('SELECT caption,png FROM memory_album WHERE id=? AND pet_id=?').get(photo,id)
        if(!prior || prior.caption!==caption || !Buffer.from(prior.png).equals(png)) throw reusedKey()
      }
    },
    addDiary(id, visitor, text, key) {
      requireOwner(id,visitor)
      const note=entryId(id,'diary',key)
      const insert=db.prepare('INSERT INTO memory_diary VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING')
        .run(note,id,text,new Date().toISOString())
      if(!insert.changes && db.prepare('SELECT text FROM memory_diary WHERE id=? AND pet_id=?').get(note,id)?.text!==text) throw reusedKey()
    },
    requestAccess(id, visitor, message) {
      const access = accessFor(id,visitor)
      if(access.visibility === 'public' || access.owner || access.access === 'granted') return
      db.prepare(`INSERT INTO memory_requests VALUES (?,?,?,?,'pending',?)
        ON CONFLICT(pet_id,visitor) DO NOTHING`).run(randomUUID(),id,visitor,message,new Date().toISOString())
    },
    decideAccess(id, owner, requestId, approve) {
      requireOwner(id,owner)
      const result=db.prepare('UPDATE memory_requests SET status=? WHERE pet_id=? AND id=?')
        .run(approve?'granted':'denied',id,requestId)
      if(!result.changes) throw new ApiError(404,'REQUEST_NOT_FOUND','未找到这条访问申请。')
    },
  }
}
