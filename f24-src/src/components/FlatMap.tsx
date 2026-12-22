import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { RadarMapHandle, RadarMapProps } from './RadarMap';
import { initial } from '../utils/atlas';
import { paintPlane } from '../utils/aircraftIcons';
import { haversineNm } from '../utils/geo';

export const FlatMap = forwardRef<RadarMapHandle, RadarMapProps>(function FlatMap(props, ref) {
  const container = useRef<HTMLDivElement>(null);
  const current = useRef<L.Map | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const measure = useRef<L.Polyline | null>(null);
  useImperativeHandle(ref, () => ({
    flyTo(lon, lat, zoom = 9) {
      current.current?.setView([lat, lon], zoom + 1);
    },
    zoomIn() {
      current.current?.zoomIn();
    },
    zoomOut() {
      current.current?.zoomOut();
    },
    resetNorth() {
      current.current?.setView([initial.lat, initial.lon], initial.zoom + 1);
    },
  }));
  useEffect(() => {
    const map = L.map(container.current!, {
      zoomControl: false,
      zoomSnap: 0.25,
      minZoom: 2,
      maxZoom: 17,
      preferCanvas: true,
    }).setView([initial.lat, initial.lon], initial.zoom + 1);
    current.current = map;
    const emit = () => {
      const b = map.getBounds(),
        c = map.getCenter().wrap();
      latest.current.onViewportChange({
        lat: c.lat,
        lon: c.lng,
        zoom: map.getZoom() - 1,
        bbox: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
      });
    };
    map.on('moveend', emit);
    emit();
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container.current!);
    map.on('click', (e) => {
      if (!latest.current.measureActive) {
        latest.current.onSelectAircraft(null);
        return;
      }
      const path = (measure.current ??= L.polyline([], { color: '#df6729' }).addTo(map));
      path.addLatLng(e.latlng);
      let total = 0;
      const points = path.getLatLngs() as L.LatLng[];
      points.slice(1).forEach((p, i) => (total += haversineNm(p.lat, p.lng, points[i].lat, points[i].lng)));
      path
        .unbindTooltip()
        .bindTooltip(total.toFixed(1) + ' nm', { permanent: true })
        .openTooltip(e.latlng);
    });
    return () => {
      observer.disconnect();
      map.remove();
      current.current = null;
    };
  }, []);
  useEffect(() => {
    if(!props.layers.airspace)return
    const map=current.current!, ctrl=new AbortController()
    let lines:L.GeoJSON|undefined
    fetch('/fir.geojson',{signal:ctrl.signal}).then(r=>r.json()).then(data=>{if(!ctrl.signal.aborted) lines=L.geoJSON(data,{interactive:false,style:{weight:2,fill:false,dashArray:'7 5',color:['dark_radar','satellite'].includes(props.layers.mapStyle)?'#a2edec':'#476590'}}).addTo(map)}).catch(()=>{})
    return ()=>{ctrl.abort();lines?.remove()}
  },[props.layers.airspace,props.layers.mapStyle])
  useEffect(() => {
    if (!props.measureActive) {
      measure.current?.remove();
      measure.current = null;
    }
  }, [props.measureActive]);
  useEffect(() => {
    const map = current.current!;
    const style = props.layers.mapStyle;
    const layer =
      style === 'satellite'
        ? 'World_Imagery'
        : style === 'dark_radar'
          ? 'Canvas/World_Dark_Gray_Base'
          : 'World_Topo_Map';
    const tile = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/' + layer + '/MapServer/tile/{z}/{y}/{x}',
      { attribution: '© Esri', maxNativeZoom: 16 },
    ).addTo(map);
    return () => {
      tile.remove();
    };
  }, [props.layers.mapStyle]);
  useEffect(() => {
    const frame = props.rainViewer?.past[props.radarFrameIdx];
    if (!props.layers.rainRadar || !frame) return;
    const tile = L.tileLayer(props.rainViewer!.host + frame.path + '/256/{z}/{x}/{y}/6/1_1.png', {
      attribution: 'RainViewer',
      opacity: 0.6,
      maxNativeZoom: 7,
    }).addTo(current.current!);
    return () => {
      tile.remove();
    };
  }, [props.layers.rainRadar, props.radarFrameIdx, props.rainViewer]);
  useEffect(() => {
    const map = current.current!;
    const markers = L.layerGroup().addTo(map);
    const dark = ['satellite', 'dark_radar'].includes(props.layers.mapStyle);
    const update = () => {
      markers.clearLayers();
      const cells = new Set<string>();
      const plane = props.aircraft.find((p) => p.hex === props.selectedHex);
      const route = props.selectedDetail?.enrichment.route;
      if (plane && route) {
        const points = [route.origin, plane, route.destination];
        if (points.every((p) => Math.abs(p.lon - plane.lon) < 180))
          L.polyline(
            points.map((p) => [p.lat, p.lon] as [number, number]),
            { color: '#d46232', weight: 2, dashArray: '8 5', interactive: false },
          ).addTo(markers);
      }
      const bounds = map.getBounds();
      if (props.layers.airports)
        for (const a of props.airports) {
          L.circleMarker([a.lat, a.lon], { radius: 6, color: '#277c83' })
            .addTo(markers)
            .bindTooltip(a.iata||a.ident,{permanent:map.getZoom()>8,className:'apLabel'})
            .on('click', (e) => {
              L.DomEvent.stopPropagation(e);
              props.onSelectAirport(a);
            });
        }
      for (const p of props.aircraft) {
        const sel = p.hex === props.selectedHex;
        if (!bounds.contains([p.lat, p.lon])) continue;
        const pos = map.latLngToContainerPoint([p.lat, p.lon]);
        const key = Math.floor(pos.x / 35) + '/' + Math.floor(pos.y / 35);
        if (!sel && cells.has(key)) continue;
        cells.add(key);
        const el = document.createElement('canvas');
        el.width = el.height = 80;
        el.style.width = el.style.height = '100%';
        const ctx = el.getContext('2d')!;
        ctx.translate(40, 40);
        ctx.rotate((p.track * Math.PI) / 180);
        if (sel) {
          ctx.fillStyle = '#ffefdc';
          ctx.beginPath();
          ctx.arc(0, 0, 39, 0, 2 * Math.PI);
          ctx.fill();
        }
        paintPlane(
          ctx,
          p.category,
          sel ? '#ea632e' : dark ? '#ffe6aa' : '#163c3a',
          dark && !sel ? '#183330' : '#fff',
          5,p.typeCode,
        );
        const size = sel ? 46 : 33;
        const pin = L.marker([p.lat, p.lon], {
          icon: L.divIcon({ html: el, className: 'flatPlane', iconSize: [size, size] }),
          zIndexOffset: sel ? 1000 : 0,
        }).addTo(markers);
        const label = document.createElement('strong');
        label.textContent = p.callsign || p.reg || p.hex;
        pin.bindTooltip(label, { permanent: sel || props.layers.labels, direction: 'top', offset: [0, -12] });
        pin.on('click', () => props.onSelectAircraft(p));
      }
    };
    const plane = props.aircraft.find((p) => p.hex === props.selectedHex);
    if (plane && props.followSelected) map.panTo([plane.lat, plane.lon]);
    update();
    map.on('moveend', update);
    return () => {
      map.off('moveend', update);
      markers.remove();
    };
  }, [
    props.aircraft,
    props.selectedHex,
    props.selectedDetail,
    props.followSelected,
    props.layers,
    props.airports,
  ]);
  return <div className="flat" ref={container} />;
});
