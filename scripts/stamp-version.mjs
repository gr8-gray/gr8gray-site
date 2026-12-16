// Writes the commit this build came from to dist/version.txt. The deploy
// workflow reads it back from production to prove the new build is live.
import { writeFileSync } from "node:fs";

writeFileSync("dist/version.txt", `${process.env.GIT_SHA || "unversioned"}\n`);
