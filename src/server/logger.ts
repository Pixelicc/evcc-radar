import { Logger } from "@pixelic/logger";

export const logger = new Logger<"Server" | "Poller" | "DB">();
