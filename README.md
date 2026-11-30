# TrazaLote — Trazabilidad de lotes en Avalanche

Registro inmutable de las etapas de un lote de exportación (**Producción → Transporte → Recepción**) en un smart contract desplegado en **Avalanche Fuji C-Chain**. Cualquier cliente, aduana o auditor puede comprobar que el historial **no fue alterado**, sin wallet y sin pedir acceso al sistema de ninguna empresa: en la demo o directamente en Snowtrace, donde el código del contrato está verificado.

Prototipo desarrollado para la **Chile Team1 Avalanche Hackathon** (27 de noviembre de 2026), curso IN3863 Aplicaciones de Blockchain y Criptomonedas, Universidad de Chile.

| | |
|---|---|
| **Demo** | [trazalote-avalanche.vercel.app](https://trazalote-avalanche.vercel.app/) |
| **Video (90 s)** | [youtu.be/KI7Hal78bkE](https://youtu.be/KI7Hal78bkE) |
| **Contrato** | [`0x00256066e99fd8978c58Ccb0b990fCc22d3f65Ed`](https://testnet.snowtrace.io/address/0x00256066e99fd8978c58Ccb0b990fCc22d3f65Ed) |
| **Código verificado** | [Ver fuente y leer el contrato en Snowtrace](https://testnet.snowtrace.io/address/0x00256066e99fd8978c58Ccb0b990fCc22d3f65Ed#code) |
| **Red** | Avalanche Fuji C-Chain (testnet) · Chain ID `43113` |

## El problema

Un lote de cerezas que sale de Curicó hacia Shanghái pasa por el productor, el transportista, el puerto y el importador. Hoy cada actor registra su parte en su propio sistema (planillas, ERP, guías en papel), y el historial completo:

- **se puede alterar** después del hecho, sin que nadie lo note;
- **está fragmentado** entre empresas que no comparten sus sistemas;
- **depende de confiar** en quien administra la base de datos.

Cuando hay un reclamo (fruta dañada, retraso, rechazo en destino), reconstruir qué pasó y quién lo registró es lento y discutible.

## La solución

Un contrato que funciona como un **libro de actas público**:

- Cada lote tiene un número correlativo y un **responsable** (la wallet que lo creó).
- Cada etapa queda registrada con **fecha, nota y firma** del responsable.
- El contrato **garantiza el orden**: no se puede saltar, repetir ni retroceder etapas.
- **Nadie puede borrar ni modificar** una anotación, ni siquiera quien la escribió.
- La consulta es **pública y gratuita**, y no depende de nuestra web: el código está verificado en Snowtrace, donde cualquiera puede leer `getLote` y `getHistorial` en la pestaña *Read Contract*.

No reemplaza el ERP de cada empresa: es un **registro compartido que ninguna de ellas controla ni puede editar**.

### Funciones del contrato

| Función | Quién | Qué hace |
|---|---|---|
| `crearLote(descripcion)` | Cualquiera (queda como responsable) | Crea el lote en etapa Producción |
| `actualizarEtapa(id, etapa, nota)` | Solo el responsable | Avanza a la etapa siguiente |
| `getLote(id)` | Cualquiera, gratis | Ficha: descripción, responsable, etapa actual, fecha |
| `getHistorial(id)` | Cualquiera, gratis | Todas las anotaciones, en orden |

Eventos: `LoteCreado` y `EtapaActualizada`, visibles en Snowtrace.

### Evidencia en Fuji

| Acción | Transacción |
|---|---|
| Lote #1 creado (cerezas Lapins, Curicó) | [`0x0270e37d…21b7e`](https://testnet.snowtrace.io/tx/0x0270e37dd4259c61db44eb3dfd7f03ef53485f2927df669494a69342a0921b7e) |
| Lote #1 → Transporte (salida a Puerto San Antonio) | [`0x5d2bd147…a34da`](https://testnet.snowtrace.io/tx/0x5d2bd147b03c5492c5240b6e328fc4d7ec28efe1628d8d456ec98b3dd5ea34da) |
| Lote #1 → Recepción (Shanghái, cadena de frío OK) | [`0xfdb56b40…61d13`](https://testnet.snowtrace.io/tx/0xfdb56b404e1ada81d03794f6ee9e7de4a11604f7d4c90c04ebe62117f6e61d13) |
| Lote #2 → Transporte | [`0xf98a2cc4…8a199`](https://testnet.snowtrace.io/tx/0xf98a2cc43cd6ac0c3d4c516a214cb47550cd527c53d38846b289abbf0768a199) |
| Lote #2 → Recepción | [`0x6c657e22…4a9c70`](https://testnet.snowtrace.io/tx/0x6c657e22f5b2e92fc76256fae94801dec3ac2ce22d873947ec13c2120f4a9c70) |

### Limitaciones conocidas

- La blockchain garantiza que el registro **no se alteró**, no que el dato sea **verdadero** (problema del oráculo). Un siguiente paso es alimentar etapas desde sensores IoT, como la temperatura del contenedor.
- La firma identifica una **wallet**, no una empresa: aún no hay un registro que vincule cada wallet con una exportadora verificada.
- Es un prototipo en **testnet** (Fuji); un uso real requiere desplegar en la red principal de Avalanche.
- El responsable es fijo: aún no existe el traspaso de custodia entre actores (productor → transportista → importador).
- Todo lo registrado es público: no se deben anotar datos confidenciales.
- La fecha corresponde al momento del registro, no al del hecho físico.

## Estructura

```
├── contracts/            Smart contract (Hardhat 3 + viem)
│   ├── contracts/        Trazabilidad.sol
│   ├── test/             Pruebas automáticas (node:test + viem)
│   ├── ignition/         Módulo de despliegue y registro del despliegue en Fuji
│   └── scripts/          verificar-cuenta.ts, primera-transaccion.ts
└── web/                  Interfaz (Next.js 16 + wagmi 3 + viem)
    ├── app/              Pantalla única: consulta pública y operación
    └── lib/              Configuración de red y ABI del contrato
```

## Cómo correrlo localmente

Requisitos: Node.js 22 o superior, y una wallet (Core o MetaMask) en Avalanche Fuji con AVAX de prueba ([faucet](https://build.avax.network/console/primary-network/faucet)).

### Web

```bash
cd web
npm install
cp .env.example .env.local    # completa la dirección del contrato
npm run dev                   # http://localhost:3000
```

Variables (ambas públicas, nunca claves privadas):

```
NEXT_PUBLIC_CONTRACT_ADDRESS=0x00256066e99fd8978c58Ccb0b990fCc22d3f65Ed
NEXT_PUBLIC_CHAIN_ID=43113
```

### Contrato

```bash
cd contracts
npm install
npx hardhat test              # 9 pruebas, red local, sin costo
```

Para desplegar una copia propia en Fuji, la clave privada se guarda cifrada en el keystore de Hardhat (nunca en archivos del proyecto):

```bash
npx hardhat keystore set FUJI_PRIVATE_KEY
npx hardhat run scripts/verificar-cuenta.ts --network fuji
npx hardhat ignition deploy ignition/modules/Trazabilidad.ts --network fuji
npx hardhat run scripts/primera-transaccion.ts --network fuji
```

## Stack

Solidity 0.8.28 · Hardhat 3 · viem · Next.js 16 · wagmi 3 · Tailwind CSS 4 · Vercel · Avalanche Fuji C-Chain

## Seguridad

- Las claves privadas nunca se escriben en el repositorio: se usan el keystore cifrado de Hardhat y `.env.local` (ignorado por git).
- El contrato no custodia fondos.
- Solo el responsable de un lote puede modificar su estado, y las reglas de orden se validan en el contrato, no solo en la web.
