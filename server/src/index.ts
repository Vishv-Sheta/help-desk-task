import { createApp } from "./app";
import "./db";

const port = Number(process.env.PORT ?? 3001);

createApp().listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
