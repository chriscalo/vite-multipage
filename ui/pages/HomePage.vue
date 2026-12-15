<template>
  <img alt="Vue logo" src="/logo.png"/>
  <Nav/>
  <h1>Home</h1>
  <Counter/>
  <p>The API says: {{ greeting }}</p>
</template>

<script setup>
  import { onMounted, ref } from "vue";
  import Counter from "#/components/Counter.vue";
  import Nav from "#/components/Nav.vue";
  
  const greeting = ref("…");
  
  onMounted(async function askTheApi() {
    const response = await fetch("/api/hello?name=Vite");
    const { message } = await response.json();
    greeting.value = message;
  });
</script>
