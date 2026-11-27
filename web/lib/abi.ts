// ABI generado desde contracts/artifacts (Trazabilidad.sol). No editar a mano.
export const trazabilidadAbi = [
  {
    "inputs": [],
    "name": "DescripcionVacia",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "enum Trazabilidad.Etapa",
        "name": "actual",
        "type": "uint8"
      },
      {
        "internalType": "enum Trazabilidad.Etapa",
        "name": "solicitada",
        "type": "uint8"
      }
    ],
    "name": "EtapaInvalida",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      }
    ],
    "name": "LoteNoExiste",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "quienIntenta",
        "type": "address"
      }
    ],
    "name": "NoEsResponsable",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "enum Trazabilidad.Etapa",
        "name": "etapa",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "autor",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "nota",
        "type": "string"
      }
    ],
    "name": "EtapaActualizada",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "responsable",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "descripcion",
        "type": "string"
      }
    ],
    "name": "LoteCreado",
    "type": "event"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      },
      {
        "internalType": "enum Trazabilidad.Etapa",
        "name": "nuevaEtapa",
        "type": "uint8"
      },
      {
        "internalType": "string",
        "name": "nota",
        "type": "string"
      }
    ],
    "name": "actualizarEtapa",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "descripcion",
        "type": "string"
      }
    ],
    "name": "crearLote",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      }
    ],
    "name": "getHistorial",
    "outputs": [
      {
        "components": [
          {
            "internalType": "enum Trazabilidad.Etapa",
            "name": "etapa",
            "type": "uint8"
          },
          {
            "internalType": "string",
            "name": "nota",
            "type": "string"
          },
          {
            "internalType": "address",
            "name": "autor",
            "type": "address"
          },
          {
            "internalType": "uint256",
            "name": "fecha",
            "type": "uint256"
          }
        ],
        "internalType": "struct Trazabilidad.Registro[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      }
    ],
    "name": "getLote",
    "outputs": [
      {
        "components": [
          {
            "internalType": "uint256",
            "name": "id",
            "type": "uint256"
          },
          {
            "internalType": "string",
            "name": "descripcion",
            "type": "string"
          },
          {
            "internalType": "address",
            "name": "responsable",
            "type": "address"
          },
          {
            "internalType": "enum Trazabilidad.Etapa",
            "name": "etapaActual",
            "type": "uint8"
          },
          {
            "internalType": "uint256",
            "name": "creadoEn",
            "type": "uint256"
          }
        ],
        "internalType": "struct Trazabilidad.Lote",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalLotes",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;
