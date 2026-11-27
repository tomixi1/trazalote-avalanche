"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ContractFunctionRevertedError, UserRejectedRequestError } from "viem";
import {
  BaseError,
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  useReadContract,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { trazabilidadAbi } from "@/lib/abi";
import { CHAIN, CHAIN_ID_OK, CONTRACT_ADDRESS, ETAPAS, SNOWTRACE } from "@/lib/config";

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const corto = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
const fecha = (s: bigint) =>
  new Date(Number(s) * 1000).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// Traduce los errores técnicos a mensajes de negocio
const MENSAJES: Record<string, string> = {
  DescripcionVacia: "La descripción del lote no puede estar vacía.",
  LoteNoExiste: "Ese lote no existe.",
  NoEsResponsable: "Solo el responsable del lote puede registrar etapas.",
  EtapaInvalida: "Las etapas deben registrarse en orden, sin saltar ni retroceder.",
};
function explicarError(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "Firma cancelada en la wallet.";
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const nombre = revert.data?.errorName ?? "";
      return MENSAJES[nombre] ?? `El contrato rechazó la operación (${nombre || "sin motivo"}).`;
    }
    if (/insufficient funds/i.test(e.message)) return "Saldo insuficiente de AVAX de prueba.";
    return e.shortMessage;
  }
  return String(e);
}

// Evita diferencias entre el HTML del servidor y el navegador
const useMontado = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

// ---------------------------------------------------------------------------
// Piezas visuales reutilizables
// ---------------------------------------------------------------------------

function IconoExterno() {
  return (
    <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden>
      <path d="M4.5 2.5h-2v7h7v-2M7 2.5h2.5V5M9.5 2.5 5.5 6.5" />
    </svg>
  );
}

function IconoCheck() {
  return (
    <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="m2.5 6.25 2.25 2.25 4.75-5" />
    </svg>
  );
}

function Spinner() {
  return (
    <span className="inline-block h-3 w-3 animate-spin rounded-full border-[1.5px] border-zinc-300 border-t-zinc-700" />
  );
}

function Enlace({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 text-accent hover:text-accent-hover hover:underline ${className}`}
    >
      {children}
      <IconoExterno />
    </a>
  );
}

function Tarjeta({ titulo, detalle, accion, children }: { titulo: string; detalle?: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3.5">
        <div>
          <h2 className="text-[14px] font-semibold text-zinc-900">{titulo}</h2>
          {detalle && <p className="text-xs text-zinc-500">{detalle}</p>}
        </div>
        {accion}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

const claseInput =
  "mt-1.5 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-accent focus:ring-[3px] focus:ring-accent/15 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-50 disabled:text-zinc-400";
const claseBoton =
  "inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-[13px] font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400";

// ---------------------------------------------------------------------------
// Pantalla principal
// ---------------------------------------------------------------------------

export function Dapp() {
  if (!CONTRACT_ADDRESS || !CHAIN_ID_OK) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <div className="rounded-lg border border-red-200 bg-white p-5">
          <h1 className="text-sm font-semibold text-red-700">Falta configuración</h1>
          <p className="mt-1.5 text-[13px] text-zinc-600">
            Define <code className="font-mono">NEXT_PUBLIC_CONTRACT_ADDRESS</code> y{" "}
            <code className="font-mono">NEXT_PUBLIC_CHAIN_ID=43113</code> en <code className="font-mono">.env.local</code> o en Vercel.
          </p>
        </div>
      </main>
    );
  }
  return <Panel contrato={CONTRACT_ADDRESS} />;
}

function Panel({ contrato }: { contrato: `0x${string}` }) {
  const base = { address: contrato, abi: trazabilidadAbi, chainId: CHAIN.id } as const;

  // --- Lecturas (gratis, sin wallet) ---
  const total = useReadContract({ ...base, functionName: "totalLotes" });
  const totalLotes = total.data !== undefined ? Number(total.data) : 0;

  const [seleccion, setSeleccion] = useState<number>(0);
  const loteId = seleccion || totalLotes; // por defecto, el último lote
  const lote = useReadContract({
    ...base,
    functionName: "getLote",
    args: [BigInt(loteId)],
    query: { enabled: loteId > 0 },
  });
  const historial = useReadContract({
    ...base,
    functionName: "getHistorial",
    args: [BigInt(loteId)],
    query: { enabled: loteId > 0 },
  });

  // --- Escritura + espera de confirmación ---
  const escribir = useWriteContract();
  const recibo = useWaitForTransactionReceipt({ hash: escribir.data, chainId: CHAIN.id });

  // Al confirmarse la transacción, volver a leer el contrato
  useEffect(() => {
    if (!recibo.data) return;
    total.refetch();
    lote.refetch();
    historial.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recibo.data]);

  const crearLote = (descripcion: string, alTerminar: () => void) => {
    setSeleccion(0); // al confirmarse, se mostrará el lote más reciente (el nuevo)
    escribir.mutate({ ...base, functionName: "crearLote", args: [descripcion] }, { onSuccess: alTerminar });
  };
  const registrarEtapa = (etapa: number, nota: string, alTerminar: () => void) => {
    setSeleccion(loteId);
    escribir.mutate(
      { ...base, functionName: "actualizarEtapa", args: [BigInt(loteId), etapa, nota] },
      { onSuccess: alTerminar },
    );
  };

  return (
    <>
      <BarraSuperior />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <AvisoRed />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* ------- Columna izquierda: consulta pública ------- */}
          <Tarjeta
            titulo="Consulta pública"
            detalle="Cualquier cliente, aduana o auditor puede verificar el historial sin wallet."
            accion={
              <span className="font-mono text-xs text-zinc-500">
                {total.isLoading ? "Cargando…" : plural(totalLotes, "lote registrado", "lotes registrados")}
              </span>
            }
          >
            {totalLotes > 0 && (
              <SelectorLotes total={totalLotes} actual={loteId} onElegir={setSeleccion} />
            )}

            {loteId === 0 && !total.isLoading && (
              <p className="text-[13px] text-zinc-500">Aún no hay lotes registrados en el contrato.</p>
            )}

            {lote.error && <p className="mt-5 text-[13px] text-red-700">{explicarError(lote.error)}</p>}

            {lote.data && (
              <div className="mt-5 space-y-6">
                <FichaLote
                  id={loteId}
                  descripcion={lote.data.descripcion}
                  responsable={lote.data.responsable}
                  etapaActual={lote.data.etapaActual}
                  creadoEn={lote.data.creadoEn}
                  registros={historial.data?.length ?? 0}
                />
                <Progreso etapaActual={lote.data.etapaActual} />
                <LineaDeTiempo etapaActual={lote.data.etapaActual} registros={historial.data ?? []} />
              </div>
            )}
          </Tarjeta>

          {/* ------- Columna derecha: operación ------- */}
          <div className="space-y-5">
            <Operacion
              loteId={loteId}
              etapaActual={lote.data?.etapaActual}
              responsable={lote.data?.responsable}
              ocupado={escribir.isPending || recibo.isLoading}
              onCrear={crearLote}
              onAvanzar={registrarEtapa}
            />
            <EstadoTransaccion
              hash={escribir.data}
              pendienteFirma={escribir.isPending}
              confirmando={recibo.isLoading}
              exito={recibo.data?.status === "success"}
              fallo={recibo.data?.status === "reverted"}
              error={escribir.error ?? recibo.error}
            />
          </div>
        </div>
      </main>
      <PiePagina contrato={contrato} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Barra superior: nombre, red y wallet
// ---------------------------------------------------------------------------

function BarraSuperior() {
  const montado = useMontado();
  const { address, isConnected, chainId } = useConnection();
  const connectors = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();

  // Si el navegador anuncia wallets concretas (Core, MetaMask), ocultar la genérica
  const lista = connectors.length > 1 ? connectors.filter((c) => c.id !== "injected") : connectors;
  const redOk = isConnected && chainId === CHAIN.id;
  const punto = !montado || !isConnected ? "bg-zinc-300" : redOk ? "bg-emerald-500" : "bg-amber-500";

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="text-[18px] font-semibold tracking-tight text-zinc-900">TrazaLote</span>
          <span className="hidden h-4 w-px bg-zinc-200 sm:block" />
          <span className="hidden truncate text-[13px] text-zinc-500 sm:block">Trazabilidad y auditoría de lotes</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 rounded-md border border-zinc-200 px-2.5 py-1 font-mono text-xs text-zinc-600 md:inline-flex">
            <span className={`h-1.5 w-1.5 rounded-full ${punto}`} />
            Avalanche Fuji · 43113
          </span>

          {!montado ? (
            <span className="h-8 w-32" />
          ) : isConnected ? (
            <div className="flex items-center gap-1">
              <span className="inline-flex h-8 items-center rounded-md border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-xs text-zinc-800">
                {corto(address)}
              </span>
              <button
                onClick={() => disconnect.mutate()}
                className="h-8 rounded-md px-2.5 text-xs text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800"
              >
                Desconectar
              </button>
            </div>
          ) : lista.length === 0 ? (
            <span className="text-xs text-zinc-500">Instala Core o MetaMask</span>
          ) : (
            <div className="flex gap-2">
              {lista.map((c) => (
                <button
                  key={c.uid}
                  onClick={() => connect.mutate({ connector: c, chainId: CHAIN.id })}
                  disabled={connect.isPending}
                  className="inline-flex h-8 items-center gap-2 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:bg-zinc-200 disabled:text-zinc-400"
                >
                  {connect.isPending && <Spinner />}
                  {`Conectar ${c.id === "injected" ? "wallet" : c.name}`}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------
// Aviso de red equivocada
// ---------------------------------------------------------------------------

function AvisoRed() {
  const montado = useMontado();
  const { isConnected, chainId } = useConnection();
  const cambiar = useSwitchChain();
  if (!montado || !isConnected || chainId === CHAIN.id) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5">
      <p className="text-[13px] text-amber-900">
        La wallet está conectada a otra red (<span className="font-mono">chainId {chainId}</span>). Cambia a Avalanche
        Fuji para operar.
      </p>
      <button
        onClick={() => cambiar.mutate({ chainId: CHAIN.id })}
        disabled={cambiar.isPending}
        className="inline-flex h-8 items-center gap-2 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-700 disabled:bg-zinc-200 disabled:text-zinc-400"
      >
        {cambiar.isPending && <Spinner />}
        Cambiar a Fuji (43113)
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Consulta: selector, ficha, progreso y línea de tiempo
// ---------------------------------------------------------------------------

function SelectorLotes({ total, actual, onElegir }: { total: number; actual: number; onElegir: (n: number) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-zinc-500">Lote</p>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: total }, (_, i) => total - i)
          .slice(0, 24)
          .map((n) => (
            <button
              key={n}
              onClick={() => onElegir(n)}
              className={`h-7 min-w-10 rounded-md border px-2 font-mono text-xs transition ${
                n === actual
                  ? "border-accent bg-accent text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
              }`}
            >
              #{n}
            </button>
          ))}
      </div>
    </div>
  );
}

function FichaLote({
  id,
  descripcion,
  responsable,
  etapaActual,
  creadoEn,
  registros,
}: {
  id: number;
  descripcion: string;
  responsable: string;
  etapaActual: number;
  creadoEn: bigint;
  registros: number;
}) {
  const completo = etapaActual === 3;
  const fila = "grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-b border-zinc-100 py-2.5 last:border-0";
  return (
    <div className="rounded-md border border-zinc-200">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 bg-zinc-50/60 px-4 py-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-zinc-500">LOTE #{String(id).padStart(4, "0")}</p>
          <p className="mt-0.5 break-words text-[15px] font-medium text-zinc-900">{descripcion}</p>
        </div>
        <span
          className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${
            completo ? "border-zinc-300 bg-white text-zinc-700" : "border-accent/30 bg-accent-subtle text-accent"
          }`}
        >
          {completo ? "Completado" : `En ${ETAPAS[etapaActual]}`}
        </span>
      </div>
      <dl className="px-4 text-[13px]">
        <div className={fila}>
          <dt className="text-zinc-500">Responsable</dt>
          <dd className="min-w-0">
            <Enlace href={`${SNOWTRACE}/address/${responsable}`} className="font-mono text-xs">
              {corto(responsable)}
            </Enlace>
          </dd>
        </div>
        <div className={fila}>
          <dt className="text-zinc-500">Etapa actual</dt>
          <dd className="text-zinc-900">
            {ETAPAS[etapaActual]} <span className="font-mono text-xs text-zinc-400">({etapaActual}/3)</span>
          </dd>
        </div>
        <div className={fila}>
          <dt className="text-zinc-500">Creado</dt>
          <dd className="font-mono text-xs leading-5 text-zinc-700">{fecha(creadoEn)}</dd>
        </div>
        <div className={fila}>
          <dt className="text-zinc-500">Registros</dt>
          <dd className="font-mono text-xs leading-5 text-zinc-700">{registros}</dd>
        </div>
      </dl>
    </div>
  );
}

function Progreso({ etapaActual }: { etapaActual: number }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-zinc-500">Progreso</p>
      <ol className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((etapa) => {
          const hecho = etapa < etapaActual || etapaActual === 3;
          const actual = etapa === etapaActual && etapaActual < 3;
          return (
            <li key={etapa}>
              <div className={`h-1 rounded-full ${hecho || actual ? "bg-accent" : "bg-zinc-200"}`} />
              <p
                className={`mt-2 text-xs ${
                  actual ? "font-semibold text-accent" : hecho ? "text-zinc-800" : "text-zinc-400"
                }`}
              >
                <span className="font-mono">{String(etapa).padStart(2, "0")}</span> {ETAPAS[etapa]}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type Registro = { etapa: number; nota: string; autor: `0x${string}`; fecha: bigint };

function LineaDeTiempo({ etapaActual, registros }: { etapaActual: number; registros: readonly Registro[] }) {
  return (
    <div>
      <p className="mb-3 text-xs font-medium text-zinc-500">Historial</p>
      <ol className="relative">
        {[1, 2, 3].map((etapa, i) => {
          const r = registros.find((x) => x.etapa === etapa);
          const hecho = etapa <= etapaActual;
          return (
            <li key={etapa} className="relative flex gap-3.5 pb-5 last:pb-0">
              {i < 2 && (
                <span
                  className={`absolute left-[9px] top-5 bottom-0 w-px ${etapa < etapaActual ? "bg-accent/40" : "bg-zinc-200"}`}
                />
              )}
              <span
                className={`relative z-10 mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border ${
                  hecho ? "border-accent bg-accent text-white" : "border-zinc-300 bg-white"
                }`}
              >
                {hecho && <IconoCheck />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className={`text-[13px] font-medium ${hecho ? "text-zinc-900" : "text-zinc-400"}`}>
                    {ETAPAS[etapa]}
                  </p>
                  {r && <p className="font-mono text-xs text-zinc-500">{fecha(r.fecha)}</p>}
                </div>
                {r ? (
                  <>
                    {r.nota && <p className="mt-1 break-words text-[13px] text-zinc-600">{r.nota}</p>}
                    <p className="mt-1 text-xs text-zinc-500">
                      Firmado por{" "}
                      <Enlace href={`${SNOWTRACE}/address/${r.autor}`} className="font-mono">
                        {corto(r.autor)}
                      </Enlace>
                    </p>
                  </>
                ) : (
                  <p className="mt-0.5 text-xs text-zinc-400">Pendiente</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Operación: crear lote y registrar etapa
// ---------------------------------------------------------------------------

function Operacion({
  loteId,
  etapaActual,
  responsable,
  ocupado,
  onCrear,
  onAvanzar,
}: {
  loteId: number;
  etapaActual?: number;
  responsable?: string;
  ocupado: boolean;
  onCrear: (descripcion: string, alTerminar: () => void) => void;
  onAvanzar: (etapa: number, nota: string, alTerminar: () => void) => void;
}) {
  const montado = useMontado();
  const { address, isConnected, chainId } = useConnection();
  const [descripcion, setDescripcion] = useState("");
  const [nota, setNota] = useState("");

  const listo = montado && isConnected && chainId === CHAIN.id;
  const esResponsable = !!address && !!responsable && address.toLowerCase() === responsable.toLowerCase();
  const siguiente = etapaActual !== undefined && etapaActual < 3 ? etapaActual + 1 : undefined;

  const crear = (e: React.FormEvent) => {
    e.preventDefault();
    onCrear(descripcion.trim(), () => setDescripcion(""));
  };
  const avanzar = (e: React.FormEvent) => {
    e.preventDefault();
    if (siguiente) onAvanzar(siguiente, nota.trim(), () => setNota(""));
  };

  return (
    <Tarjeta titulo="Operación" detalle="Registra nuevos lotes o avanza su etapa logística.">
      {!listo && (
        <p className="mb-5 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
          {montado && isConnected
            ? "Cambia la wallet a Avalanche Fuji (43113) para operar."
            : "Conecta una wallet en Avalanche Fuji para crear lotes o registrar etapas."}
        </p>
      )}

      <form onSubmit={crear}>
        <h3 className="text-[13px] font-semibold text-zinc-900">Crear lote</h3>
        <label className="mt-3 block text-xs font-medium text-zinc-600">
          Descripción
          <input
            className={claseInput}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Lote 003 - Cerezas Regina, 2.000 kg, Curicó"
            maxLength={140}
            disabled={!listo || ocupado}
          />
        </label>
        <p className="mt-1.5 flex justify-between text-xs text-zinc-400">
          <span>Se registra en etapa Producción.</span>
          <span className="font-mono">{descripcion.length}/140</span>
        </p>
        <button className={`${claseBoton} mt-3`} disabled={!listo || ocupado || !descripcion.trim()}>
          Crear lote
        </button>
      </form>

      <hr className="my-5 border-zinc-200" />

      <form onSubmit={avanzar}>
        <h3 className="text-[13px] font-semibold text-zinc-900">Registrar siguiente etapa</h3>
        {loteId === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">Selecciona o crea un lote.</p>
        ) : !siguiente ? (
          <p className="mt-2 text-xs text-zinc-600">
            Lote <span className="font-mono">#{loteId}</span> completado. No admite más etapas.
          </p>
        ) : (
          <>
            <div className="mt-3 flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-xs">
              <span className="font-mono text-zinc-500">#{loteId}</span>
              <span className="text-zinc-600">{ETAPAS[etapaActual ?? 0]}</span>
              <span className="text-zinc-400">→</span>
              <span className="font-semibold text-accent">{ETAPAS[siguiente]}</span>
            </div>
            <label className="mt-3 block text-xs font-medium text-zinc-600">
              Nota
              <input
                className={claseInput}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                placeholder={siguiente === 2 ? "Salida a Puerto San Antonio" : "Recibido en Shanghái, 0,5 °C"}
                maxLength={140}
                disabled={!listo || ocupado || !esResponsable}
              />
            </label>
            {listo && !esResponsable && (
              <p className="mt-1.5 text-xs text-amber-700">
                Solo el responsable (<span className="font-mono">{corto(responsable)}</span>) puede registrar etapas de
                este lote.
              </p>
            )}
            <button className={`${claseBoton} mt-3`} disabled={!listo || ocupado || !esResponsable}>
              Registrar {ETAPAS[siguiente]}
            </button>
          </>
        )}
      </form>
    </Tarjeta>
  );
}

// ---------------------------------------------------------------------------
// Estado de la última transacción
// ---------------------------------------------------------------------------

function EstadoTransaccion({
  hash,
  pendienteFirma,
  confirmando,
  exito,
  fallo,
  error,
}: {
  hash?: `0x${string}`;
  pendienteFirma: boolean;
  confirmando: boolean;
  exito: boolean;
  fallo: boolean;
  error: unknown;
}) {
  if (!hash && !pendienteFirma && !error) return null;

  let estado: { punto: string; texto: string; spinner?: boolean } | null = null;
  if (pendienteFirma) estado = { punto: "bg-zinc-400", texto: "Pendiente de firma en la wallet", spinner: true };
  else if (confirmando) estado = { punto: "bg-amber-500", texto: "Enviada · esperando confirmación", spinner: true };
  else if (exito) estado = { punto: "bg-emerald-500", texto: "Confirmada · Success" };
  else if (fallo) estado = { punto: "bg-red-500", texto: "Revertida por el contrato" };
  else if (error) estado = { punto: "bg-red-500", texto: "No enviada" };

  return (
    <Tarjeta titulo="Última transacción">
      {estado && (
        <p className="flex items-center gap-2 text-[13px] text-zinc-800">
          {estado.spinner ? <Spinner /> : <span className={`h-2 w-2 rounded-full ${estado.punto}`} />}
          {estado.texto}
        </p>
      )}
      {hash && (
        <div className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
          <p className="text-xs text-zinc-500">Hash</p>
          <p className="mt-0.5 break-all font-mono text-xs text-zinc-800">{hash}</p>
          <Enlace href={`${SNOWTRACE}/tx/${hash}`} className="mt-2 text-xs">
            Ver en Snowtrace
          </Enlace>
        </div>
      )}
      {!!error && !pendienteFirma && <p className="mt-3 text-xs text-red-700">{explicarError(error)}</p>}
    </Tarjeta>
  );
}

// ---------------------------------------------------------------------------
// Pie de página: referencias técnicas del contrato
// ---------------------------------------------------------------------------

function PiePagina({ contrato }: { contrato: `0x${string}` }) {
  return (
    <footer className="mt-4 border-t border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-xs sm:px-6">
        <dl className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1">
          <div className="flex min-w-0 items-center gap-2">
            <dt className="text-zinc-500">Contrato</dt>
            <dd className="break-all font-mono text-zinc-800">{contrato}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-zinc-500">Red</dt>
            <dd className="font-mono text-zinc-800">Avalanche Fuji C-Chain · 43113</dd>
          </div>
        </dl>
        <Enlace href={`${SNOWTRACE}/address/${contrato}`} className="font-medium">
          Ver contrato en Snowtrace
        </Enlace>
      </div>
    </footer>
  );
}
