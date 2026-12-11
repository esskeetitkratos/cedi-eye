// Must be imported before anything that pulls in @solana/web3.js.
import { Buffer } from 'buffer';

if (!globalThis.Buffer) globalThis.Buffer = Buffer;
