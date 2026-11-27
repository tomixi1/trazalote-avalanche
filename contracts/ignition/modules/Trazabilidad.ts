import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// "Orden de despliegue": publica una copia del contrato Trazabilidad en la red elegida.
export default buildModule("TrazabilidadModule", (m) => {
  const trazabilidad = m.contract("Trazabilidad");
  return { trazabilidad };
});
