import assert from 'node:assert/strict'
import test from 'node:test'
import { githubPage, normalizePullRequest } from '../scripts/lib/github.js'

const removed = Array.from({ length: 3000 }, (_, index) => ({
  path: `plugins/plugin-${index}`,
  additions: 0,
  deletions: 1,
  changeType: 'DELETED',
}))
const removedDiff = removed
  .map(
    ({ path }) => `diff --git a/${path} b/${path}
deleted file mode 100644
--- a/${path}
+++ /dev/null
@@ -1 +0,0 @@
-old
`,
  )
  .join('')
const extra = [
  { path: 'plugins/plugin-2999', additions: 1, deletions: 0, changeType: 'ADDED' },
  { path: 'plugins/renamed-plugin', additions: 0, deletions: 0, changeType: 'RENAMED' },
  { path: 'images/logo.png', additions: 0, deletions: 0, changeType: 'ADDED' },
]
const extraDiff = `diff --git a/plugins/plugin-2999 b/plugins/plugin-2999
new file mode 120000
--- /dev/null
+++ b/plugins/plugin-2999
@@ -0,0 +1 @@
+new-target
diff --git a/plugins/old-plugin b/plugins/renamed-plugin
similarity index 100%
rename from plugins/old-plugin
rename to plugins/renamed-plugin
diff --git a/images/logo.png b/images/logo.png
new file mode 100644
Binary files /dev/null and b/images/logo.png differ
`

function mockLargePullRequest(t, diff, latest = {}) {
  const revision = {
    updatedAt: '2026-11-27T11:42:37Z',
    changedFiles: 3002,
    additions: 1,
    deletions: 3000,
    baseRefOid: 'a'.repeat(40),
    headRefOid: 'b'.repeat(40),
  }
  const files = (offset) => ({
    totalCount: 3000,
    pageInfo: { hasNextPage: offset < 2900, endCursor: String(offset + 100) },
    nodes: removed.slice(offset, offset + 100),
  })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://github.com/runelite/plugin-hub/pull/21432.diff') return new Response(diff)
    assert.equal(url, 'https://api.github.com/graphql')
    const { variables } = JSON.parse(options.body)
    const repository = variables.number
      ? {
          pullRequest: {
            ...revision,
            ...(variables.after ? { files: files(Number(variables.after)) } : latest),
          },
        }
      : {
          pullRequests: {
            totalCount: 1,
            pageInfo: { hasNextPage: false },
            nodes: [{ number: 21432, ...revision, files: files(0) }],
          },
        }
    return Response.json({ data: { repository } })
  })
}

test('completes a capped GitHub PR using the raw diff without losing file changes', async (t) => {
  mockLargePullRequest(t, removedDiff + extraDiff)

  const page = await githubPage(null, false, 'test-token')
  const record = normalizePullRequest(page.nodes[0])

  assert.equal(record.changedFiles, 3002)
  assert.equal(record.fileRecords, 3003)
  assert.deepEqual(record.files, [...removed, ...extra])
})

test('rejects an incomplete raw diff even when it matches every paginated file', async (t) => {
  mockLargePullRequest(t, removedDiff)

  await assert.rejects(githubPage(null, false, 'test-token'), /Git diff does not match/)
})

test('rejects a raw diff if the PR revision changes while fetching it', async (t) => {
  mockLargePullRequest(t, removedDiff + extraDiff, { headRefOid: 'c'.repeat(40) })

  await assert.rejects(githubPage(null, false, 'test-token'), /changed while fetching its diff/)
})
