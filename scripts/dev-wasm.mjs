// Starts the dev server with Next's WebAssembly compiler and webpack.
// For Windows machines where an Application Control policy blocks Next's native compiler file.
// Needs: npm install @next/swc-wasm-nodejs@<your next version> --save-dev
import { spawn } from "node:child_process";
import path from "node:path";

process.env.NEXT_TEST_WASM_DIR = path.join("node_modules", "@next", "swc-wasm-nodejs");
const next = path.join("node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [next, "dev", "--webpack", ...process.argv.slice(2)], { stdio: "inherit", env: process.env });
child.on("exit", (code) => process.exit(code ?? 0));
