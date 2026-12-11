<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDataset } from '../composables/useDataset.js'
import { date } from '../utils/format.js'
import DataState from '../components/DataState.vue'
import PluginTable from '../components/PluginTable.vue'
import DateRanges from '../components/DateRanges.vue'
const { data, error, loading, reload } = useDataset()
const route = useRoute()
const router = useRouter()
const periods = ['24h', '7d', '30d', '180d', '1y']
const tabs = [
  { key: 'biggest', label: 'Biggest growth' },
  { key: 'fastest', label: 'Fastest growing' },
  { key: 'decline', label: 'Biggest decline' },
  { key: 'new', label: 'New & rising' },
]
function rankingLocation(period, ranking) {
  return {
    query: {
      ...route.query,
      period: period === '7d' ? undefined : period,
      ranking: ranking === 'biggest' ? undefined : ranking,
      page: undefined,
      sort: undefined,
      order: undefined,
    },
  }
}
const period = computed({
  get: () => (periods.includes(route.query.period) ? route.query.period : '7d'),
  set: (value) => router.replace(rankingLocation(value, ranking.value)),
})
const ranking = computed({
  get: () =>
    tabs.some((tab) => tab.key === route.query.ranking) ? route.query.ranking : 'biggest',
  set: (value) => router.replace(rankingLocation(period.value, value)),
})
const ranked = computed(() => {
  if (!data.value) return []
  const plugins = new Map(data.value[0].map((plugin) => [plugin.internalName, plugin]))
  return data.value[1].periods[period.value][ranking.value].map((identifier) =>
    plugins.get(identifier),
  )
})
const comparisonAvailable = computed(
  () =>
    ranking.value === 'new' ||
    data.value?.[0].some((plugin) => plugin.growth[period.value].comparedAt),
)
const periodsWithResults = computed(() =>
  periods.filter((option) => data.value[1].periods[option][ranking.value].length > 0),
)
</script>
<template>
  <div class="page">
    <header class="page-heading">
      <h1>Growth rankings</h1>
      <p>Compare install gains and losses over time.</p>
    </header>
    <DataState :loading="loading" :error="error" @retry="reload"
      ><template v-if="data"
        ><div class="ranking-controls">
          <div class="tab-control" role="group" aria-label="Growth ranking">
            <button
              v-for="tab in tabs"
              :key="tab.key"
              :aria-pressed="ranking === tab.key"
              :class="{ selected: ranking === tab.key }"
              @click="ranking = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
          <DateRanges
            v-if="ranking !== 'new'"
            v-model="period"
            :options="periods"
            label="Comparison period"
          />
        </div>
        <p class="ranking-description">
          <template v-if="ranking === 'fastest'">
            Growth is the percentage increase in active installs. Plugins need at least
            {{ data[1].thresholds.percentageCurrent }} active installs now and
            {{ data[1].thresholds.percentageBaseline }} at the start of the period.
          </template>
          <template v-else-if="ranking === 'new'">
            Plugins released in the last
            {{ data[1].thresholds.newDays }} days with at least
            {{ data[1].thresholds.newInstalls }} active installs qualify. The most installed appear
            first by default.
          </template>
          <template v-else-if="ranking === 'decline'">
            Decline is the number of active installs lost during the period.
          </template>
          <template v-else
            >Growth is the number of active installs gained during the period.</template
          >
        </p>
        <section class="panel table-panel">
          <PluginTable
            v-if="comparisonAvailable"
            :plugins="ranked"
            :period="ranking === 'new' ? '' : period"
            :ranking="ranking"
            default-sort="rank"
          />
          <div v-else class="data-state" role="status">
            <h2>No {{ period }} comparison available</h2>
            <p>
              No install count was recorded for the start of this period.
              <template v-if="data[1].historyStartedAt"
                >Install history starts {{ date(data[1].historyStartedAt) }}.</template
              >
            </p>
            <div v-if="periodsWithResults.length" class="available-comparisons">
              <RouterLink
                v-for="option in periodsWithResults"
                :key="option"
                :to="rankingLocation(option, ranking)"
                class="button"
                replace
                >View {{ option }} ranking</RouterLink
              >
            </div>
          </div>
        </section>
        <section class="methodology">
          <h2>How comparisons work</h2>
          <p>
            The 24h comparison uses the matching six hour UTC collection slot. Longer periods use
            the matching UTC day. Each comparison uses the last valid observation at or before the
            target time, with five minutes of leeway for collection timing.
          </p>
          <p>
            New plugins and plugins that grew from zero installs are labelled New. Older plugins
            without a matching observation remain unranked.
          </p>
        </section></template
      ></DataState
    >
  </div>
</template>
