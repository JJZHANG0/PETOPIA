// Publish only the static build, retaining the history of the gh-pages branch.
import { execFileSync } from 'node:child_process'
import { access, cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'dist-pages')
const git = (cwd, args) => execFileSync('git', args, {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']
}).trim()

await Promise.all(['index.html', 'characters.html'].map(file => access(join(output, file))))
const remote = git(root, ['remote', 'get-url', '--push', 'origin'])
const revision = git(root, ['rev-parse', '--short', 'HEAD'])
const dir = await mkdtemp(join(tmpdir(), 'petopia-pages-'))
try {
  git(dir, ['init', '-q', '-b', 'gh-pages'])
  git(dir, ['remote', 'add', 'origin', remote])
  if (git(dir, ['ls-remote', '--heads', 'origin', 'refs/heads/gh-pages'])) {
    git(dir, ['fetch', '--quiet', '--depth=1', 'origin', 'refs/heads/gh-pages'])
    git(dir, ['update-ref', 'refs/heads/gh-pages', 'FETCH_HEAD'])
  }
  await cp(output, dir, { recursive: true })
  await writeFile(join(dir, '.nojekyll'), '')
  git(dir, ['add', '--all'])
  if (git(dir, ['diff', '--cached', '--name-only'])) {
    git(dir, ['commit', '-q', '-m', 'Publish PETOPIA from ' + revision])
    git(dir, ['push', 'origin', 'HEAD:refs/heads/gh-pages'])
  }
  console.log('Published gh-pages revision ' + git(dir, ['rev-parse', '--short', 'HEAD']))
} finally {
  await rm(dir, {recursive: true, force: true})
}
