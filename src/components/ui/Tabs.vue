<script setup>
defineProps({
  value: { type: String, required: true },
  options: { type: Array, required: true },
})

defineEmits(['change'])
</script>

<template>
  <div class="tabs-scroll">
    <ul class="nav nav-underline flex-nowrap" role="tablist">
      <li v-for="o in options" :key="o.value" class="nav-item">
        <button
          type="button"
          role="tab"
          :aria-selected="o.value === value"
          :class="`nav-link text-nowrap${o.value === value ? ' active' : ''}`"
          @click="$emit('change', o.value)"
        >
          {{ o.label }}
          <span v-if="o.count !== undefined && o.count !== null" class="badge bg-light text-dark ms-1">
            {{ o.count }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
