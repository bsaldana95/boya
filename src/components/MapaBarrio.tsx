"use client";

import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CATEGORIAS_OFERTA, CATEGORIAS_PEDIDO, MUNICIPIO } from "@/lib/config";
import type { Oferta, Pedido } from "@/lib/types";

function iconoPunto(color: string, pulso: boolean, tam = 22) {
  return L.divIcon({
    className: "",
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
    html: `<div style="position:relative;width:${tam}px;height:${tam}px">
      ${pulso ? `<div style="position:absolute;inset:-8px;border-radius:9999px;background:${color};opacity:.3;animation:boyaPulso 1.6s ease-out infinite"></div>` : ""}
      <div style="position:absolute;inset:0;border-radius:9999px;background:${color};border:3px solid white;box-shadow:0 1px 6px rgba(0,0,0,.4)"></div>
    </div>`,
  });
}

const iconoRojo = () => iconoPunto("#d9342b", true, 24);
const iconoVerde = () => iconoPunto("#1e8e5a", false, 20);
const iconoElegido = () => iconoPunto("#ff6b35", true, 26);

function etiquetaPedido(id: string) {
  return CATEGORIAS_PEDIDO.find((c) => c.id === id)?.etiqueta ?? "Necesita ayuda";
}

function etiquetaOferta(id: string) {
  return CATEGORIAS_OFERTA.find((c) => c.id === id)?.etiqueta ?? id;
}

function haceCuanto(iso: string) {
  const min = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return `hace ${h} h`;
}

function ClickHandler({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick?.(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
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
}) {
  return (
    <>
      <style>{`@keyframes boyaPulso{0%{transform:scale(.6);opacity:.5}100%{transform:scale(1.6);opacity:0}}
      .leaflet-popup-content-wrapper{border-radius:16px;font-family:inherit}
      .leaflet-popup-content{margin:14px 16px;font-size:15px}`}</style>
      <MapContainer
        center={[MUNICIPIO.centro.lat, MUNICIPIO.centro.lng]}
        zoom={MUNICIPIO.zoom}
        className="h-full w-full"
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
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
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </>
  );
}
