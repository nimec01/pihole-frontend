import tailwindcss from '@tailwindcss/vite';
import IconsResolver from 'unplugin-icons/resolver';
import ViteComponents from 'unplugin-vue-components/vite';

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    pihole: {
      url: '',
      token: '',
      manualIpEnabled: false,
      perClientBlockingEnabled: true,
    },
    public: {
      statsRefreshIntervalMs: 30_000,
      queryLogRefreshIntervalMs: 5_000,
      blockingRefreshIntervalMs: 10_000,
      domainRulesRefreshIntervalMs: 15_000,
      overviewRefreshIntervalMs: 30_000,
      globalListsRefreshIntervalMs: 30_000,
    },
  },
  modules: [
    'unplugin-icons/nuxt',
  ],
  vite: {
    plugins: [
      tailwindcss(),
      ViteComponents({
        resolvers: [
          IconsResolver({
            prefix: '',
            strict: true,
          }),
        ],
        dts: true,
      }),
    ],
  },
});
