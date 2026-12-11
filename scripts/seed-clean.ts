// Wipes the demo state, leaving the base seed (players, constructors,
// grid, calendar, settings).   npm run seed:clean
import { cleanDemo } from "./clean-demo";
import { serviceClient } from "./local-db";

await cleanDemo(serviceClient());
console.log("Demo state wiped. Base seed kept.");
