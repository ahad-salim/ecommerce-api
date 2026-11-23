import mongoose from "mongoose";
import logger from "../utils/logger.js";

const connectToDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.DB_URI);
    logger.info({ host: conn.connection.host }, "Database connected");
  } catch (err) {
    logger.fatal({ err }, "Database connection failed");
    process.exit(1);
  }
};
export default connectToDB;
