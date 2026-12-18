import { serve } from "@hono/node-server";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-proto";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { MeterProvider, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { createServerApp } from "./serverApp.ts";
import { validatePublicRoots } from "@be/services/publicPaths.ts";
import { env } from "./env.ts";

console.info(`Node.js version: ${process.version}`);

await validatePublicRoots();

const metricsEndpoint = env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT;
const meterProvider = metricsEndpoint
  ? new MeterProvider({
      resource: resourceFromAttributes({ "service.name": "easy-pdf-viewer" }),
      readers: [
        new PeriodicExportingMetricReader({
          exporter: new OTLPMetricExporter({ url: metricsEndpoint }),
          exportIntervalMillis: 10_000,
        }),
      ],
    })
  : undefined;
const app = createServerApp({ meterProvider });

const hostname = env.EPV_APP_ENV === "dev" ? "127.0.0.1" : (env.EPV_HOST ?? "127.0.0.1");
const serverPort =
  env.EPV_APP_ENV === "dev" ? (env.EPV_DEV_API_PORT ?? 3000) : (env.EPV_PORT ?? 3000);

const server = serve({ fetch: app.fetch, hostname, port: serverPort }, (info) => {
  console.info(`Server listening on ${hostname}:${info.port}`);
});

if (meterProvider) {
  server.once("close", () => {
    void meterProvider.shutdown().catch((error: unknown) => {
      console.error("Failed to shut down HTTP request metrics", error);
    });
  });

  const stop = (): void => {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    server.close();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
