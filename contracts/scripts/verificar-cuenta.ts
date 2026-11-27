// Muestra la DIRECCIÓN pública (no la clave) y el saldo de la cuenta que usará Hardhat.
// Uso: npx hardhat run scripts/verificar-cuenta.ts --network fuji
import { formatEther } from "viem";
import { network } from "hardhat";

const { viem } = await network.create();
const [wallet] = await viem.getWalletClients();
const publicClient = await viem.getPublicClient();

const chainId = await publicClient.getChainId();
const saldo = await publicClient.getBalance({ address: wallet.account.address });

console.log("Chain ID:  ", chainId, chainId === 43113 ? "(Fuji ✔)" : "(¡NO es Fuji!)");
console.log("Dirección: ", wallet.account.address);
console.log("Saldo:     ", formatEther(saldo), "AVAX");
