import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'enlace-pasteleria-pro',
    compatibilityDate: '2026-12-08',
    domains: ['pasteleria.redenlace.cl'],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
    },
  },
})
