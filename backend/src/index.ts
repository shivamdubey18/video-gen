import { env } from "./config/env";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { createApp } from "./app";

async function main() {
  await connectDatabase();
  const server = createApp().listen(env.PORT, () => console.info(`[api] listening on ${env.PUBLIC_API_URL}`));
  const shutdown = () => server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
