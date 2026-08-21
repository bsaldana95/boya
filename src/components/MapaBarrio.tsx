"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MUNICIPIO } from "@/lib/config";
import { etiquetaOferta, etiquetaPedido, haceCuanto } from "@/lib/texto";
import type { Oferta, Pedido } from "@/lib/types";

function iconoPunto(color: string, pulso: boolean, tam = 22) {
  return L.divIcon({
    className: "",
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
    html: `<div style="position:relative;width:${tam}px;height:${tam}px">
      ${pulso ? `<div style="position:absolute;inset:-10px;border-radius:9999px;background:${color};opacity:.28;animation:boyaPulso 1.9s cubic-bezier(.2,.8,.2,1) infinite"></div>` : ""}
      <div style="position:absolute;inset:0;border-radius:9999px;background:radial-gradient(circle at 35% 28%, rgba(255,255,255,.55), transparent 58%), ${color};border:3px solid #fff;box-shadow:0 2px 4px rgba(6,29,47,.28), 0 6px 14px rgba(6,29,47,.28)"></div>
    </div>`,
  });
}

// Tamaños pensados para el pulgar: el punto ES el área tocable
const iconoRojo = () => iconoPunto("#d9342b", true, 30);
const iconoVerde = () => iconoPunto("#1e8e5a", false, 26);
const iconoElegido = () => iconoPunto("#ff6b35", true, 32);

// Encuadre automático: la primera vez que llegan puntos, el mapa se abre
// mostrándolos todos. Después no vuelve a moverse solo (no le pelea al usuario).
function Encuadre({ puntos }: { puntos: { lat: number; lng: number }[] }) {
  const mapa = useMap();
  const yaEncuadro = useRef(false);

  useEffect(() => {
    if (yaEncuadro.current || puntos.length === 0) return;
    yaEncuadro.current = true;
    if (puntos.length === 1) {
      mapa.setView([puntos[0].lat, puntos[0].lng], 15);
      return;
    }
    mapa.fitBounds(
      L.latLngBounds(puntos.map((p) => [p.lat, p.lng] as [number, number])),
      { padding: [26, 26], maxZoom: 15 },
    );
  }, [mapa, puntos]);

  return null;
}

function ClickHandler({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick?.(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Radar de lluvia en tiempo real (RainViewer agrega los radares del SMN/SINARAME).
// La resolución es gruesa al zoom de barrio: se ve la mancha de lluvia, alcanza
// para ver la tormenta venir.
function CapaRadar({ onFrame }: { onFrame: (time: number | null) => void }) {
  const [frame, setFrame] = useState<{ host: string; path: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    const cargar = () =>
      fetch("https://api.rainviewer.com/public/weather-maps.json")
        .then((r) => r.json())
        .then((d) => {
          const ultimo = d?.radar?.past?.[d.radar.past.length - 1];
          if (vivo && ultimo?.path) {
            setFrame({ host: d.host, path: ultimo.path });
            onFrame(ultimo.time ?? null);
          }
        })
        .catch(() => {});
    cargar();
    const timer = setInterval(cargar, 5 * 60000);
    return () => {
      vivo = false;
      clearInterval(timer);
      onFrame(null);
    };
  }, [onFrame]);

  if (!frame) return null;
  return (
    <TileLayer
      key={frame.path}
      url={`${frame.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`}
      opacity={0.7}
      maxNativeZoom={7}
      attribution='<a href="https://www.rainviewer.com">RainViewer</a>'
    />
  );
}

export default function MapaBarrio({
  pedidos,
  ofertas,
  miPedidoId,
  voyIds,
  onVoy,
  onResuelto,
  eligiendo,
  posElegida,
  onPick,
  radar = false,
}: {
  pedidos: Pedido[];
  ofertas: Oferta[];
  miPedidoId: number | null;
  voyIds: number[];
  onVoy: (id: number) => void;
  onResuelto: () => void;
  eligiendo: boolean;
  posElegida: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  radar?: boolean;
}) {
  const [frameRadar, setFrameRadar] = useState<number | null>(null);

  return (
    <>
      <style>{`@keyframes boyaPulso{0%{transform:scale(.55);opacity:.55}100%{transform:scale(1.75);opacity:0}}
      @media (prefers-reduced-motion: reduce){@keyframes boyaPulso{0%,100%{transform:scale(1);opacity:.3}}}
      .leaflet-popup-content-wrapper{border-radius:18px;font-family:inherit;box-shadow:0 4px 8px rgb(6 29 47/.1),0 24px 48px rgb(6 29 47/.18);border:1px solid rgb(14 58 92/.07)}
      .leaflet-popup-content{margin:15px 17px;font-size:15px}
      .leaflet-popup-tip{box-shadow:none}
      .leaflet-container{background:var(--agua-claro)}
      .leaflet-control-attribution{font-size:10px;border-radius:8px 0 0 0}`}</style>
      <MapContainer
        center={[MUNICIPIO.centro.lat, MUNICIPIO.centro.lng]}
        zoom={MUNICIPIO.zoom}
        className="h-full w-full"
        zoomControl={false}
      >
        {/* Basemap sobrio (CARTO Voyager): con menos ruido de color, los puntos
            rojos y verdes se leen de un vistazo. */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          subdomains="abcd"
          maxZoom={20}
        />
        {radar && <CapaRadar onFrame={setFrameRadar} />}
        {!eligiendo && <Encuadre puntos={[...pedidos, ...ofertas]} />}
        {eligiendo && <ClickHandler onPick={onPick} />}
        {posElegida && (
          <Marker position={[posElegida.lat, posElegida.lng]} icon={iconoElegido()} />
        )}

        {pedidos.map((p) => (
          <Marker key={`p${p.id}`} position={[p.lat, p.lng]} icon={iconoRojo()}>
            <Popup>
              <div style={{ minWidth: 190 }}>
                <p className="font-black text-rojo text-base">{etiquetaPedido(p.categoria)}</p>
                {p.detalle && <p className="mt-1">{p.detalle}</p>}
                <p className="text-gris mt-1">{haceCuanto(p.created_at)}</p>
                {p.en_camino > 0 && (
                  <p className="mt-1 font-bold text-verde">
                    {p.en_camino} {p.en_camino === 1 ? "vecino va" : "vecinos van"} en camino
                  </p>
                )}
                {miPedidoId === p.id ? (
                  <button
                    type="button"
                    onClick={onResuelto}
                    className="mt-2 w-full rounded-xl bg-verde text-white font-extrabold py-2.5"
                  >
                    Ya me ayudaron ✓
                  </button>
                ) : voyIds.includes(p.id) ? (
                  <p className="mt-2 text-center font-extrabold text-verde">
                    Avisamos que vas ✓
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => onVoy(p.id)}
                    className="mt-2 w-full rounded-xl bg-naranja text-white font-extrabold py-2.5"
                  >
                    Voy a ayudar
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {ofertas.map((o) => (
          <Marker key={`o${o.id}`} position={[o.lat, o.lng]} icon={iconoVerde()}>
            <Popup>
              <div style={{ minWidth: 170 }}>
                <p className="font-black text-verde text-base">{o.nombre} puede ayudar</p>
                <ul className="mt-1">
                  {o.categorias.map((c) => (
                    <li key={c}>• {etiquetaOferta(c)}</li>
                  ))}
                </ul>
                {o.detalle && <p className="mt-1 text-gris">{o.detalle}</p>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {radar && frameRadar && (
        <div className="absolute bottom-28 right-3 z-[1000] bg-white/95 rounded-xl px-3 py-1.5 text-xs font-bold text-gris shadow">
          Radar de lluvia ·{" "}
          {new Date(frameRadar * 1000).toLocaleTimeString("es-AR", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })}
        </div>
      )}
    </>
  );
}
