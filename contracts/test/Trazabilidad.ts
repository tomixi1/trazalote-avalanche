import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAddress } from "viem";
import { network } from "hardhat";

// Etapas, igual que el enum del contrato
const NINGUNA = 0;
const PRODUCCION = 1;
const TRANSPORTE = 2;
const RECEPCION = 3;

describe("Trazabilidad", async function () {
  const { viem } = await network.create();
  const [operador, extraño] = await viem.getWalletClients();

  async function desplegar() {
    return viem.deployContract("Trazabilidad");
  }

  it("crea un lote en etapa Produccion con su responsable", async function () {
    const c = await desplegar();

    await viem.assertions.emitWithArgs(
      c.write.crearLote(["Lote 001 - Cerezas Lapins, Curicó"]),
      c,
      "LoteCreado",
      [1n, getAddress(operador.account.address), "Lote 001 - Cerezas Lapins, Curicó"],
    );

    assert.equal(await c.read.totalLotes(), 1n);
    const lote = await c.read.getLote([1n]);
    assert.equal(lote.id, 1n);
    assert.equal(lote.responsable, getAddress(operador.account.address));
    assert.equal(lote.etapaActual, PRODUCCION);

    const historial = await c.read.getHistorial([1n]);
    assert.equal(historial.length, 1);
    assert.equal(historial[0].etapa, PRODUCCION);
  });

  it("asigna IDs correlativos", async function () {
    const c = await desplegar();
    await c.write.crearLote(["A"]);
    await c.write.crearLote(["B"]);
    assert.equal(await c.read.totalLotes(), 2n);
    assert.equal((await c.read.getLote([2n])).descripcion, "B");
  });

  it("rechaza una descripcion vacia", async function () {
    const c = await desplegar();
    await viem.assertions.revertWithCustomError(c.write.crearLote([""]), c, "DescripcionVacia");
  });

  it("recorre todo el flujo Produccion -> Transporte -> Recepcion", async function () {
    const c = await desplegar();
    await c.write.crearLote(["Lote 001"]);

    await viem.assertions.emitWithArgs(
      c.write.actualizarEtapa([1n, TRANSPORTE, "Salida a Puerto San Antonio"]),
      c,
      "EtapaActualizada",
      [1n, TRANSPORTE, getAddress(operador.account.address), "Salida a Puerto San Antonio"],
    );
    await c.write.actualizarEtapa([1n, RECEPCION, "Recibido en Shanghái"]);

    const lote = await c.read.getLote([1n]);
    assert.equal(lote.etapaActual, RECEPCION);

    const historial = await c.read.getHistorial([1n]);
    assert.deepEqual(
      historial.map((r) => r.etapa),
      [PRODUCCION, TRANSPORTE, RECEPCION],
    );
    assert.equal(historial[2].nota, "Recibido en Shanghái");
  });

  it("impide que alguien que no es el responsable anote etapas", async function () {
    const c = await desplegar();
    await c.write.crearLote(["Lote 001"]);

    await viem.assertions.revertWithCustomErrorWithArgs(
      c.write.actualizarEtapa([1n, TRANSPORTE, "intento"], { account: extraño.account }),
      c,
      "NoEsResponsable",
      [1n, getAddress(extraño.account.address)],
    );
  });

  it("impide saltarse etapas", async function () {
    const c = await desplegar();
    await c.write.crearLote(["Lote 001"]);
    await viem.assertions.revertWithCustomErrorWithArgs(
      c.write.actualizarEtapa([1n, RECEPCION, "salto"]),
      c,
      "EtapaInvalida",
      [PRODUCCION, RECEPCION],
    );
  });

  it("impide retroceder o repetir etapas", async function () {
    const c = await desplegar();
    await c.write.crearLote(["Lote 001"]);
    await c.write.actualizarEtapa([1n, TRANSPORTE, "ok"]);

    await viem.assertions.revertWithCustomError(
      c.write.actualizarEtapa([1n, TRANSPORTE, "repetir"]),
      c,
      "EtapaInvalida",
    );
    await viem.assertions.revertWithCustomError(
      c.write.actualizarEtapa([1n, PRODUCCION, "volver"]),
      c,
      "EtapaInvalida",
    );
  });

  it("no permite avanzar despues de Recepcion", async function () {
    const c = await desplegar();
    await c.write.crearLote(["Lote 001"]);
    await c.write.actualizarEtapa([1n, TRANSPORTE, ""]);
    await c.write.actualizarEtapa([1n, RECEPCION, ""]);
    // No existe una etapa 4: la transaccion se rechaza
    await viem.assertions.revert(c.write.actualizarEtapa([1n, 4, ""]));
  });

  it("rechaza operaciones sobre lotes que no existen", async function () {
    const c = await desplegar();
    await viem.assertions.revertWithCustomErrorWithArgs(
      c.read.getLote([99n]),
      c,
      "LoteNoExiste",
      [99n],
    );
    await viem.assertions.revertWithCustomError(c.read.getHistorial([99n]), c, "LoteNoExiste");
    await viem.assertions.revertWithCustomError(
      c.write.actualizarEtapa([99n, TRANSPORTE, ""]),
      c,
      "LoteNoExiste",
    );
    assert.equal(NINGUNA, 0);
  });
});
