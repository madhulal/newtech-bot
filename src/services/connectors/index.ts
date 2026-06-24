import { qicSim } from "./qicSim";
import { takafulEmaratSim } from "./takafulEmaratSim";
import type { InsurerConnector } from "./types";

// Adding a third connector means writing one new file and adding one line here.
export const activeConnectors: InsurerConnector[] = [qicSim, takafulEmaratSim];
