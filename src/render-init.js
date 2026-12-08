import { initWasm } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
let ready;
export function ensureWasm(){return ready ??= initWasm(wasm);}
