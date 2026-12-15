<template>
  <button @click="count--">−</button>
  <span>count = {{ count }}</span>
  <button @click="count++">+</button>
</template>

<script setup>
  import { ref } from "vue";
  
  const count = ref(0);
</script>

<style scoped>
  span {
    padding: 0.5em;
  }
</style>
