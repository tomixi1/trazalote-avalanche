// Ejecuta transacciones reales sobre el contrato desplegado:
//   1) crea el lote de cerezas  2) lo avanza a Transporte
// Uso en Fuji:   npx hardhat run scripts/primera-transaccion.ts --network fuji
// Ensayo local:  npx hardhat run scripts/primera-transaccion.ts   (despliega una copia de prueba)
import { readFileSync } from "node:fs";
import { parseEventLogs } from "viem";
import { network } from "hardhat";

const TRANSPORTE = 2;

const { viem } = await network.create();
const publicClient = await viem.getPublicClient();
const chainId = await publicClient.getChainId();
const esFuji = chainId === 43113;
const explorador = "https://testnet.snowtrace.io";

// Dirección del contrato: la que guardó Ignition al desplegar en esta red
let direccion: `0x${string}`;
if (chainId === 31337) {
  console.log("Red local: desplegando copia de ensayo...");
  direccion = (await viem.deployContract("Trazabilidad")).address;
} else {
  const archivo = `ignition/deployments/chain-${chainId}/deployed_addresses.json`;
  direccion = JSON.parse(readFileSync(archivo, "utf8"))["TrazabilidadModule#Trazabilidad"];
}

const contrato = await viem.getContractAt("Trazabilidad", direccion);
const enlace = (hash: string) => (esFuji ? `${explorador}/tx/${hash}` : hash);

console.log("Contrato:", esFuji ? `${explorador}/address/${direccion}` : direccion);

// 1) Crear lote
const hash1 = await contrato.write.crearLote([
  "Lote 001 - Cerezas Lapins, 2.400 kg, Curicó (Región del Maule)",
]);
const r1 = await publicClient.waitForTransactionReceipt({ hash: hash1 });
// El número del lote se toma del evento LoteCreado del recibo
const [evento] = parseEventLogs({ abi: contrato.abi, eventName: "LoteCreado", logs: r1.logs });
const id = evento.args.id;
console.log(`\n✔ Lote #${id} creado — estado: ${r1.status}`);
console.log("  ", enlace(hash1));

// 2) Avanzar a Transporte
const hash2 = await contrato.write.actualizarEtapa([
  id,
  TRANSPORTE,
  "Contenedor refrigerado sale de Curicó hacia Puerto San Antonio",
]);
const r2 = await publicClient.waitForTransactionReceipt({ hash: hash2 });
console.log(`\n✔ Lote #${id} pasó a Transporte — estado: ${r2.status}`);
console.log("  ", enlace(hash2));

const historial = await contrato.read.getHistorial([id]);
console.log(`\nHistorial del lote #${id}: ${historial.length} anotaciones`);
