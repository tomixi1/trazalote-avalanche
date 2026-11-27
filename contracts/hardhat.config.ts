import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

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
      url: "https://api.avax-test.network/ext/bc/C/rpc",
      chainId: 43113,
      accounts: [configVariable("FUJI_PRIVATE_KEY")],
    },
  },
});
