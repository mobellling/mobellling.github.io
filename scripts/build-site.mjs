import { fileURLToPath } from 'node:url';
import { build } from 'astro';

// Use the same physical project path as Vite so Astro links the generated CSS
// even when npm was started through a Windows directory junction.
const root = new URL('../', import.meta.url);
process.chdir(fileURLToPath(root));
await build({ root });
