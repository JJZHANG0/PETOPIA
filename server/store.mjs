import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { addMemories, memoryStore } from './memories.mjs'
import { DatabaseSync } from 'node:sqlite'

import { ApiError } from './api-error.mjs'
export { ApiError } from './api-error.mjs'

const cemeteryId = 'cloud-garden'
const lawnId = 'cloud-A'
const hash = value => createHash('sha256').update(value).digest('hex')
const sampleProfile = ['小豆', '金毛寻回犬', '2014-05-12', '2024-11-03', '谢谢你，陪我走过了那么多温暖的日子。', '/assets/example-companion.webp']

function transaction(db, update) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = update()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function addPortraitStorage(db) {
  db.exec(`
    CREATE TABLE pet_photos (
      pet_id TEXT PRIMARY KEY REFERENCES pets ON DELETE CASCADE,
      png BLOB NOT NULL,
      digest TEXT NOT NULL
    ) STRICT;
    PRAGMA user_version = 3;
  `)
}

function addPlots(db, id, lawnName, description, name, lawn) {
  db.prepare('INSERT INTO cemeteries VALUES (?,?,?)').run(id,name,description)
  db.prepare('INSERT INTO lawns VALUES (?,?,?,?,?)').run(lawn,id,lawnName,5,5)
  const insert=db.prepare('INSERT INTO plots VALUES (?,?,?,?,?,?,?)')
  const number=n=>String(n+1).padStart(2,'0')
  for(let row=0; row<5; row++) for(let column=0; column<5; column++) {
    insert.run(lawn+'-'+number(row)+'-'+number(column),lawn,row,column,(column-2)*3,0,-14+row*3)
  }
}

function initialize(db) {
  if (db.prepare('PRAGMA user_version').get().user_version === 4) return
  transaction(db, () => {
    const version=db.prepare('PRAGMA user_version').get().user_version
    if(version === 4) return
    if(version > 3) throw new Error('不支持此 PETOPIA 数据库版本')
    if(version === 0) createOriginalWorld(db)
    if(version === 1) {
      db.exec('ALTER TABLE pets ADD COLUMN photo_url TEXT')
      db.prepare(`UPDATE pets SET name=?, species=?, birth_date=?, memorial_date=?, tribute=?, photo_url=?
                  WHERE id='example-pet' AND is_example=1 AND owner_id IS NULL`).run(...sampleProfile)
    }
    if(version < 3) addPortraitStorage(db)
    addPlots(db,'moonlake','月影草坪','沿月光映照的湖岸，在安静的水畔探望伙伴。','月光湖畔岛','moon-A')
    addPlots(db,'petopia-city','花园草坪','穿过城市广场，在花园的石拱和树影间与伙伴重逢。','奇趣城市岛','city-A')
    addMemories(db)
    db.exec('PRAGMA user_version = 4')
  })
}

function createOriginalWorld(db) {
    db.exec(`
      CREATE TABLE cemeteries (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL
      ) STRICT;
      CREATE TABLE lawns (
        id TEXT PRIMARY KEY, cemetery_id TEXT NOT NULL REFERENCES cemeteries,
        name TEXT NOT NULL, rows INTEGER NOT NULL, columns INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE plots (
        id TEXT PRIMARY KEY, lawn_id TEXT NOT NULL REFERENCES lawns,
        row INTEGER NOT NULL, column INTEGER NOT NULL,
        x REAL NOT NULL, y REAL NOT NULL, z REAL NOT NULL,
        UNIQUE(lawn_id, row, column)
      ) STRICT;
      CREATE TABLE sessions (
        id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE
      ) STRICT;
      CREATE TABLE pets (
        id TEXT PRIMARY KEY, owner_id TEXT REFERENCES sessions,
        name TEXT NOT NULL, species TEXT NOT NULL, birth_date TEXT NOT NULL,
        memorial_date TEXT NOT NULL, tribute TEXT NOT NULL, photo_url TEXT,
        is_example INTEGER NOT NULL DEFAULT 0 CHECK(is_example IN (0, 1)),
        request_key TEXT, UNIQUE(owner_id, request_key),
        CHECK((is_example = 1 AND owner_id IS NULL) OR
              (is_example = 0 AND owner_id IS NOT NULL))
      ) STRICT;
      CREATE TABLE memorials (
        id TEXT PRIMARY KEY, plot_id TEXT NOT NULL UNIQUE REFERENCES plots,
        pet_id TEXT NOT NULL UNIQUE REFERENCES pets
      ) STRICT;
    `)
    addPlots(db, cemeteryId, '晨光草坪', '沿着石径走进花园，在阳光和树影之间探望思念的伙伴。', '云端花园岛', lawnId)
    db.prepare(`INSERT INTO pets (id, name, species, birth_date, memorial_date, tribute, photo_url, is_example)
                VALUES ('example-pet', ?, ?, ?, ?, ?, ?, 1)`).run(...sampleProfile)
    db.prepare('INSERT INTO memorials VALUES (?, ?, ?)').run('example-memorial', 'cloud-A-03-03', 'example-pet')
}

const petFields = 'id, name, species, birth_date AS birthDate, memorial_date AS memorialDate, tribute'

function presentPet({ photoUrl, ...pet }) {
  return photoUrl ? { ...pet, photoUrl } : pet
}

export function openStore(path) {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL')
  initialize(db)
  return {
    close: () => db.close(),
    ...memoryStore(db),
    cemeteries() {
      return db.prepare(`SELECT c.id,c.name,c.description,count(p.id) AS plotCount,count(m.id) AS occupiedCount
        FROM cemeteries c JOIN lawns l ON l.cemetery_id=c.id JOIN plots p ON p.lawn_id=l.id
        LEFT JOIN memorials m ON m.plot_id=p.id GROUP BY c.id ORDER BY min(c.rowid)`).all()
    },
    world(id = cemeteryId) {
      const cemetery = db.prepare('SELECT id, name, description FROM cemeteries WHERE id = ?').get(id)
      if(!cemetery) throw new ApiError(404,'CEMETERY_NOT_FOUND','未找到这座岛屿。')
      const lawn = db.prepare('SELECT id, name, rows, columns FROM lawns WHERE cemetery_id = ?').get(id)
      const rows = db.prepare(`
        SELECT p.id, p.row, p.column, p.x, p.y, p.z, p.lawn_id AS lawnId, l.cemetery_id AS cemeteryId,
               m.id AS memorialId, m.pet_id AS petId, pet.name, pet.species, pet.birth_date AS birthDate,
               pet.memorial_date AS memorialDate, pet.tribute, pet.photo_url AS photoUrl, pet.is_example AS isExample
        FROM plots p JOIN lawns l ON p.lawn_id = l.id
        LEFT JOIN memorials m ON m.plot_id = p.id LEFT JOIN pets pet ON m.pet_id = pet.id
        WHERE p.lawn_id = ? ORDER BY p.row, p.column
      `).all(lawn.id)
      const plots = rows.map(({ memorialId, petId, name, species, birthDate, memorialDate, tribute, photoUrl, isExample, ...plot }) => ({
        ...plot,
        status: memorialId ? 'OCCUPIED' : 'EMPTY',
        memorial: memorialId ? { id: memorialId, petId, name, species, birthDate, memorialDate, tribute, photoUrl, isExample: !!isExample } : null,
      }))
      return { cemetery, lawn, plots }
    },
    session(token) {
      if (!token || !/^[a-f0-9]{64}$/.test(token)) return null
      return db.prepare('SELECT id FROM sessions WHERE token_hash = ?').get(hash(token))?.id
    },
    createSession() {
      const token = randomBytes(32).toString('hex')
      const id = randomUUID()
      db.prepare('INSERT INTO sessions VALUES (?, ?)').run(id, hash(token))
      return { id, token }
    },
    listPets(owner) {
      return db.prepare(`SELECT ${petFields}, photo_url AS photoUrl,
              (SELECT plot_id FROM memorials WHERE pet_id = pets.id) AS plotId
              FROM pets WHERE owner_id = ? ORDER BY rowid`).all(owner).map(presentPet)
    },
    portrait(id, owner) {
      const image = db.prepare(`SELECT ph.png FROM pet_photos ph JOIN pets p ON p.id = ph.pet_id
        WHERE ph.pet_id = ? AND (p.owner_id = ? OR EXISTS (SELECT 1 FROM memorials WHERE pet_id = ph.pet_id))`
      ).get(id, owner ?? null)
      if (!image) throw new ApiError(404, 'PHOTO_NOT_FOUND', '未找到这张照片。')
      return image.png
    },
    createPet(owner, pet, key, portrait = null) {
      return transaction(db, () => {
        if (key) {
          const prior = db.prepare(`SELECT ${petFields}, photo_url AS photoUrl,
              (SELECT digest FROM pet_photos WHERE pet_id = pets.id) AS digest
              FROM pets WHERE owner_id = ? AND request_key = ?`).get(owner, key)
          if (prior) {
            const { digest, ...record } = prior
            if (digest !== (portrait?.digest ?? null) || Object.keys(pet).some(field => record[field] !== pet[field])) {
              throw new ApiError(409, 'REUSED_KEY', '本次保存标识已经用于另一份资料，请重新提交。')
            }
            return { status: 200, pet: presentPet(record) }
          }
        }
        const id = randomUUID()
        const photoUrl = portrait ? '/api/pets/' + id + '/photo' : null
        db.prepare(`INSERT INTO pets
          (id, owner_id, name, species, birth_date, memorial_date, tribute, request_key, photo_url)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, owner, pet.name, pet.species, pet.birthDate, pet.memorialDate, pet.tribute, key, photoUrl)
        if (portrait) {
          db.prepare('INSERT INTO pet_photos (pet_id, png, digest) VALUES (?, ?, ?)').run(id, portrait.png, portrait.digest)
        }
        return { status: 201, pet: presentPet({ id, ...pet, photoUrl }) }
      })
    },
    claim(owner, plotId, petId) {
      transaction(db, () => {
        if (!db.prepare('SELECT 1 FROM pets WHERE id = ? AND owner_id = ?').get(petId, owner)) {
          throw new ApiError(404, 'PET_NOT_FOUND', '未找到属于你的这份宠物资料。')
        }
        if (!db.prepare('SELECT 1 FROM plots WHERE id = ?').get(plotId)) {
          throw new ApiError(404, 'PLOT_NOT_FOUND', '未找到这块墓位。')
        }
        const memorial = db.prepare('SELECT pet_id FROM memorials WHERE plot_id = ?').get(plotId)
        if (memorial?.pet_id === petId) return
        if (memorial) throw new ApiError(409, 'PLOT_OCCUPIED', '这块墓位已被认领，请另选一块。')
        if (db.prepare('SELECT 1 FROM memorials WHERE pet_id = ?').get(petId)) {
          throw new ApiError(409, 'PET_ALREADY_PLACED', '这位伙伴已经拥有纪念墓位。')
        }
        db.prepare('INSERT INTO memorials VALUES (?, ?, ?)').run(randomUUID(), plotId, petId)
      })
    },
  }
}
