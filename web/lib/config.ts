import { createConfig, http, injected } from "wagmi";
import { avalancheFuji } from "wagmi/chains";
import { isAddress } from "viem";

// --- Datos públicos que vienen de .env.local / Vercel ---
// (se escriben literalmente para que Next.js los incluya al compilar)
const direccionEnv = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ?? "";
const chainIdEnv = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? avalancheFuji.id);

export const CONTRACT_ADDRESS = isAddress(direccionEnv) ? direccionEnv : undefined;
export const CHAIN = avalancheFuji; // 43113
export const CHAIN_ID_OK = chainIdEnv === avalancheFuji.id;
export const SNOWTRACE = "https://testnet.snowtrace.io";

export const ETAPAS = ["—", "Producción", "Transporte", "Recepción"] as const;

// Configuración de wagmi: una sola red (Fuji) y wallets del navegador (Core, MetaMask…)
export const wagmiConfig = createConfig({
  chains: [avalancheFuji],
  connectors: [injected()],
  transports: { [avalancheFuji.id]: http("https://api.avax-test.network/ext/bc/C/rpc") },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
