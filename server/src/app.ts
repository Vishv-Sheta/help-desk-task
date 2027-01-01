import express, {type Request, type Response, type NextFunction} from "express";

import cookieParser from "cookie-parser";
import path from "node:path";

import authRoutes from "./routes/auth.js";
import customerRoutes from "./routes/customer.js";
import adminRoutes from "./routes/admin.js";
import staffRoutes from "./routes/staff.js";
import collabRoutes from "./routes/collab.js";
import { apiRateLimiter, apiWriteRateLimiter } from "./middleware/rateLimit.js";

import { getAppSettings } from "./dbQuery/settingsdb.js";

export function createApp() {
  const app = express();

  const clientDist = path.resolve(process.cwd(), "../client/dist");

  // Log each request when its response is sent.
  app.use((req: Request, res: Response, next: NextFunction) : void => {
    const start = Date.now();

    res.on("finish", () => {
      console.log(
        `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`
      );
    });

    next();
  });

  if(process.env.TRUST_PROXY === "1"){
    app.set("trust proxy", 1);
  }

  app.use("/api", apiRateLimiter);
  app.use("/api", apiWriteRateLimiter);

  app.use(express.json());
  app.use(cookieParser());

  app.use("/api/auth", authRoutes);
  app.use("/api/customer", customerRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/staff", staffRoutes);
  app.use("/api/collab", collabRoutes);

  // Get server health status.
  app.get("/api/health", (_req: Request, res: Response) : void => {
    res.json({ status: "ok" });
  });

  // Get public application settings.
  app.get("/api/settings", async (_req: Request, res: Response): Promise<void> => {
    try {
      const settings = await getAppSettings();

      res.status(200).json({
        application_name: settings.application_name,
        support_email: settings.support_email,
        default_ticket_priority: settings.default_ticket_priority,
        customer_ticket_editing: settings.customer_ticket_editing,
      });
    } catch (error) {
      console.error("Get public application settings error:", error);
      res.status(500).json({ error: "Could not retrieve application settings" });
    }
  });
  
  // Handle unknown endpoints.
  app.use("/api", (_req: Request, res: Response) : void => {
    res.status(404).json({ error: "Endpoint not found" });
  });

  app.use(express.static(clientDist));
  app.get("/{*splat}", (_req: Request, res: Response): void => {
    res.sendFile(path.join(clientDist, "index.html"));
  });

  // Handle malformed JSON and unexpected errors.
  app.use((err: Error & {status?: number}, req: Request, res: Response, _next: NextFunction) : void => {
    console.error(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`,
      err
    );

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      res.status(400).json({ error: "Invalid JSON body" });
      return;
    }

    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
