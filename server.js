import "dotenv/config";
import app from "./src/app.js";
import connectToDB from "./src/config/db.js";
import { startExpiryJob } from "./src/jobs/expirePendingOrders.js";
import logger from "./src/utils/logger.js";

const PORT = process.env.PORT || 8080;

await connectToDB();
startExpiryJob();

app.listen(PORT, () => {
  logger.info({ port: PORT }, "Server is running");
});
