import "dotenv/config";
import { getDb } from "./db.js";
import { createApp } from "./app.js";

const port = Number(process.env.PORT || 5000);

getDb();
const app = createApp();

app.listen(port, () => {
  console.log(`Rosheta API running on http://localhost:${port}`);
});
