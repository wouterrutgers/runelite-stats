import assert from 'node:assert/strict'
import test from 'node:test'
import { buildDatasets } from '../scripts/lib/analytics.js'

test('daily growth and rankings tolerate small collection timing differences', () => {
  const datasets = buildDatasets({
    index: ['example'],
    current: {
      syncedAt: '2026-11-17T12:01:37.383Z',
      plugins: [
        {
          internalName: 'example',
          displayName: 'Example',
          author: '',
          tags: [],
          installs: 100,
          current: true,
          createdAt: '2026-09-01T00:00:00.000Z',
        },
      ],
    },
    recent: [
      { timestamp: '2026-11-16T06:01:31.412Z', counts: [80] },
      { timestamp: '2026-11-16T12:01:39.150Z', counts: [120] },
      { timestamp: '2026-11-16T18:02:03.404Z', counts: [130] },
    ],
    history: [],
    highs: {},
    prs: [],
    prState: { syncedAt: null, complete: false },
  })

  assert.equal(datasets.get('plugin/example.json').growth['24h'].change, -20)
  assert.equal(datasets.get('plugins.json')[0].growth['24h'].change, -20)
  assert.deepEqual(datasets.get('growth.json').periods['24h'].decline, ['example'])
  assert.deepEqual(datasets.get('growth.json').periods['24h'].biggest, [])
})

function historyDatasets(history, recent) {
  const now = '2026-12-07T12:02:00.000Z'
  return buildDatasets({
    index: ['example'],
    current: {
      syncedAt: now,
      plugins: [
        {
          internalName: 'example',
          displayName: 'Example',
          author: 'Example developer',
          tags: [],
          installs: 200,
          current: true,
          createdAt: '2026-09-01T00:00:00.000Z',
        },
      ],
    },
    history: [...history, [now, 200]].map(([timestamp, count]) => ({
      date: timestamp.slice(0, 10),
      timestamp,
      counts: [count],
    })),
    recent: [...recent, [now, 200]].map(([timestamp, count]) => ({ timestamp, counts: [count] })),
    highs: {},
    prs: [],
    prState: { syncedAt: null, complete: false },
  })
}

test('missing install observations leave gaps and comparisons unavailable after an outage', () => {
  const datasets = historyDatasets(
    [
      ['2026-11-07T00:02:00.000Z', 80],
      ['2026-11-25T00:02:00.000Z', 90],
      ['2026-11-26T18:02:00.000Z', 95],
      ['2026-11-27T00:02:00.000Z', 100],
    ],
    [
      ['2026-11-27T00:02:00.000Z', 100],
      ['2026-11-27T06:02:00.000Z', 110],
    ],
  )
  const plugin = datasets.get('plugin/example.json')
  const summary = datasets.get('summary.json')
  for (const period of ['24h', '7d']) {
    assert.equal(plugin.growth[period].change, null)
    assert.equal(plugin.growth[period].comparedAt, null)
    assert.equal(datasets.get('plugins.json')[0].growth[period].change, undefined)
    const ranking = datasets.get('growth.json').periods[period]
    assert.deepEqual(ranking.biggest, [])
    assert.deepEqual(ranking.fastest, [])
    assert.deepEqual(ranking.decline, [])
  }
  assert.equal(summary.growth7d, null)
  assert.deepEqual(summary.biggest, [])
  assert.deepEqual(summary.fastest, [])
  const [developer] = datasets.get('developers.json')
  assert.equal(developer.growth['7d'].change, null)
  assert.equal(datasets.get(`developer/${developer.slug}.json`).growth['7d'].measuredPlugins, 0)
  assert.equal(plugin.growth['30d'].change, 120)
  assert.equal(developer.growth['30d'].change, 120)

  const dailyGap = plugin.history.daily.filter((row) => row.timestamp >= '2026-11-28')
  assert.equal(dailyGap.filter((row) => row.missing && row.count === null).length, 9)
  assert.deepEqual(dailyGap.at(-1), { timestamp: '2026-12-07T12:02:00.000Z', count: 200 })
  assert.deepEqual(plugin.history.recent.at(-2), {
    timestamp: '2026-12-07T06:00:00.000Z',
    count: null,
    missing: true,
  })
  assert.deepEqual(summary.totalHistory.at(-2), {
    timestamp: '2026-12-07T06:00:00.000Z',
    total: null,
    missing: true,
  })
  assert.equal(
    summary.totalHistory.some(
      (row) => row.missing && row.timestamp >= '2026-11-25' && row.timestamp < '2026-11-27',
    ),
    false,
  )
})

test('a prior collection slot or UTC day is not substituted for a missing comparison', () => {
  const datasets = historyDatasets(
    [
      ['2026-11-29T18:02:00.000Z', 100],
      ['2026-12-06T06:02:00.000Z', 150],
    ],
    [['2026-12-06T06:02:00.000Z', 150]],
  )
  const growth = datasets.get('plugin/example.json').growth
  assert.equal(growth['24h'].change, null)
  assert.equal(growth['7d'].change, null)
  assert.equal(datasets.get('summary.json').growth7d, null)
})
