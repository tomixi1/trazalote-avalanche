// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Trazabilidad de lotes
/// @notice Un responsable crea un lote y registra sus etapas en orden
///         (Produccion -> Transporte -> Recepcion). Cualquiera puede consultar
///         el historial, y nadie puede borrarlo ni modificarlo.
contract Trazabilidad {
    // ------------------------------------------------------------------
    // Tipos de datos
    // ------------------------------------------------------------------

    /// Etapas posibles de un lote. "Ninguna" (0) significa "el lote no existe".
    enum Etapa {
        Ninguna,
        Produccion,
        Transporte,
        Recepcion
    }

    /// Ficha de un lote.
    struct Lote {
        uint256 id;
        string descripcion;
        address responsable;
        Etapa etapaActual;
        uint256 creadoEn;
    }

    /// Una anotacion del historial (una fila del "libro de registro").
    struct Registro {
        Etapa etapa;
        string nota;
        address autor;
        uint256 fecha;
    }

    // ------------------------------------------------------------------
    // Datos guardados en la blockchain
    // ------------------------------------------------------------------

    /// Cantidad de lotes creados. Los IDs van de 1 a totalLotes.
    uint256 public totalLotes;

    mapping(uint256 => Lote) private lotes;
    mapping(uint256 => Registro[]) private historial;

    // ------------------------------------------------------------------
    // Eventos (avisos publicos que quedan en Snowtrace)
    // ------------------------------------------------------------------

    event LoteCreado(uint256 indexed id, address indexed responsable, string descripcion);
    event EtapaActualizada(uint256 indexed id, Etapa etapa, address indexed autor, string nota);

    // ------------------------------------------------------------------
    // Errores (motivos de rechazo)
    // ------------------------------------------------------------------

    error DescripcionVacia();
    error LoteNoExiste(uint256 id);
    error NoEsResponsable(uint256 id, address quienIntenta);
    error EtapaInvalida(Etapa actual, Etapa solicitada);

    // ------------------------------------------------------------------
    // Funciones que escriben (cuestan gas, requieren firma)
    // ------------------------------------------------------------------

    /// @notice Crea un lote nuevo. Queda en etapa Produccion y quien lo crea
    ///         pasa a ser su responsable.
    /// @return id El numero asignado al lote.
    function crearLote(string calldata descripcion) external returns (uint256 id) {
        if (bytes(descripcion).length == 0) revert DescripcionVacia();

        id = ++totalLotes;
        lotes[id] = Lote({
            id: id,
            descripcion: descripcion,
            responsable: msg.sender,
            etapaActual: Etapa.Produccion,
            creadoEn: block.timestamp
        });
        historial[id].push(Registro(Etapa.Produccion, descripcion, msg.sender, block.timestamp));

        emit LoteCreado(id, msg.sender, descripcion);
        emit EtapaActualizada(id, Etapa.Produccion, msg.sender, descripcion);
    }

    /// @notice Avanza el lote a la etapa siguiente. Solo el responsable puede
    ///         hacerlo y no se puede saltar ni retroceder etapas.
    function actualizarEtapa(uint256 id, Etapa nuevaEtapa, string calldata nota) external {
        Lote storage lote = lotes[id];
        if (lote.etapaActual == Etapa.Ninguna) revert LoteNoExiste(id);
        if (msg.sender != lote.responsable) revert NoEsResponsable(id, msg.sender);
        if (uint8(nuevaEtapa) != uint8(lote.etapaActual) + 1) {
            revert EtapaInvalida(lote.etapaActual, nuevaEtapa);
        }

        lote.etapaActual = nuevaEtapa;
        historial[id].push(Registro(nuevaEtapa, nota, msg.sender, block.timestamp));

        emit EtapaActualizada(id, nuevaEtapa, msg.sender, nota);
    }

    // ------------------------------------------------------------------
    // Funciones de consulta (gratis, cualquiera puede llamarlas)
    // ------------------------------------------------------------------

    /// @notice Devuelve la ficha del lote.
    function getLote(uint256 id) external view returns (Lote memory) {
        if (lotes[id].etapaActual == Etapa.Ninguna) revert LoteNoExiste(id);
        return lotes[id];
    }

    /// @notice Devuelve todas las anotaciones del lote, en orden.
    function getHistorial(uint256 id) external view returns (Registro[] memory) {
        if (lotes[id].etapaActual == Etapa.Ninguna) revert LoteNoExiste(id);
        return historial[id];
    }
}
