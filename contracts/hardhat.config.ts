import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

const FUJI_RPC = "https://api.avax-test.network/ext/bc/C/rpc";

export default defineConfig({
  plugins: [hardhatToolboxViem],
  solidity: "0.8.28",
  networks: {
    // Red de pruebas de Avalanche (Chain ID 43113).
    // La clave privada NO se escribe aquí: se lee de la variable FUJI_PRIVATE_KEY,
    // que tú guardas en el almacén cifrado de Hardhat (keystore).
    fuji: {
      type: "http",
      chainType: "l1",
      url: FUJI_RPC,
      chainId: 43113,
      accounts: [configVariable("FUJI_PRIVATE_KEY")],
    },
    // Misma red, sin cuenta: para tareas que solo leen (ej. verificar el código).
    fujiLectura: {
      type: "http",
      chainType: "l1",
      url: FUJI_RPC,
      chainId: 43113,
    },
  },
  // Snowtrace (testnet) funciona sobre Routescan, que expone una API compatible con Etherscan.
  chainDescriptors: {
    43113: {
      name: "Avalanche Fuji",
      blockExplorers: {
        etherscan: {
          name: "SnowTrace",
          url: "https://testnet.snowtrace.io",
          apiUrl: "https://api.routescan.io/v2/network/testnet/evm/43113/etherscan",
        },
      },
    },
  },
  verify: {
    // Routescan no exige una API key real; este texto es un valor público de relleno.
    etherscan: { apiKey: "verifyContract" },
    blockscout: { enabled: false },
  },
});
