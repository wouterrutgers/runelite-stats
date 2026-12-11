<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
const route = useRoute()
const main = ref(null)
const navigation = ref(null)
let navigationObserver

function revealActiveLink() {
  const active = navigation.value?.querySelector('.is-active')
  if (!active) return
  const link = active.getBoundingClientRect()
  const bounds = navigation.value.getBoundingClientRect()
  if (link.left < bounds.left) navigation.value.scrollLeft += link.left - bounds.left
  else if (link.right > bounds.right) navigation.value.scrollLeft += link.right - bounds.right
}

onMounted(() => {
  navigationObserver = new ResizeObserver(revealActiveLink)
  navigationObserver.observe(navigation.value)
})
onBeforeUnmount(() => navigationObserver.disconnect())

watch(
  () => route.path,
  () => {
    main.value?.focus({ preventScroll: true })
    revealActiveLink()
  },
  { flush: 'post' },
)
</script>

<template>
  <a class="skip-link" href="#main-content" @click.prevent="main.focus()">Skip to content</a>
  <header class="site-header">
    <div class="header-inner">
      <RouterLink to="/" class="brand" aria-label="RuneLite Hub Stats home">
        <span class="brand-name">RuneLite</span><span class="brand-description">Hub Stats</span>
      </RouterLink>
      <nav ref="navigation" aria-label="Main navigation">
        <RouterLink to="/" exact-active-class="is-active" active-class="">Overview</RouterLink>
        <RouterLink
          to="/plugins"
          active-class="is-active"
          :class="{ 'is-active': route.name === 'plugin' }"
          :aria-current="
            route.name === 'plugin' ? 'location' : route.name === 'plugins' ? 'page' : undefined
          "
          >Plugins</RouterLink
        >
        <RouterLink to="/growth" active-class="is-active">Growth</RouterLink>
        <RouterLink
          to="/developers"
          active-class="is-active"
          :class="{ 'is-active': route.name === 'developer' }"
          :aria-current="
            route.name === 'developer'
              ? 'location'
              : route.name === 'developers'
                ? 'page'
                : undefined
          "
          >Developers</RouterLink
        >
        <RouterLink to="/hub" active-class="is-active">Hub activity</RouterLink>
        <RouterLink to="/about" active-class="is-active">About</RouterLink>
      </nav>
      <a
        class="source-link"
        href="https://github.com/runelite/plugin-hub"
        target="_blank"
        rel="noreferrer"
        >Hub repository ↗</a
      >
    </div>
  </header>
  <main id="main-content" ref="main" tabindex="-1"><RouterView /></main>
  <footer class="site-footer">
    <p>An unofficial community project. Not affiliated with RuneLite or Jagex.</p>
    <RouterLink to="/about">About the data</RouterLink>
  </footer>
</template>
