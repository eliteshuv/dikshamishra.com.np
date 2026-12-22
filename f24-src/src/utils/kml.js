const esc = (s) =>
  String(s || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/**
 * Generates a Google Earth Pro 3D KML with:
 * - gx:Track 4D timestamped trajectory + extruded altitude curtain
 * - Start / Peak / End Placemarks
 * - Animated gx:Tour 3D fly-along camera tour
 */
export function kml(points, name = 'Danfe Flight Track') {
  const label = esc(name);
  const first = points[0];
  const last = points[points.length - 1];
  const peak = points.reduce((best, p) => (p[2] > best[2] ? p : best), first);

  const whenXml = points.map((p) => '<when>' + new Date(p[3]).toISOString() + '</when>').join('');
  const coordXml = points
    .map((p) => '<gx:coord>' + [p[0], p[1], (p[2] * 0.3048).toFixed(1)].join(' ') + '</gx:coord>')
    .join('');

  // Sample up to 36 smooth tour camera keyframes
  const step = Math.max(1, Math.floor(points.length / 36));
  const tourFrames = [];
  for (let i = 0; i < points.length; i += step) {
    const p = points[i];
    const next = points[Math.min(points.length - 1, i + step)];
    const hdg =
      i < points.length - 1
        ? ((Math.atan2(next[0] - p[0], next[1] - p[1]) * 180) / Math.PI + 360) % 360
        : 0;
    const altM = Math.max(1500, p[2] * 0.3048 + 2200);
    tourFrames.push(
      `<gx:FlyTo><gx:duration>${i === 0 ? 1.8 : 1.1}</gx:duration><gx:flyToMode>smooth</gx:flyToMode><LookAt><longitude>${p[0]}</longitude><latitude>${p[1]}</latitude><altitude>${(p[2] * 0.3048).toFixed(0)}</altitude><heading>${hdg.toFixed(1)}</heading><tilt>62</tilt><range>${Math.round(altM * 1.4)}</range><altitudeMode>absolute</altitudeMode></LookAt></gx:FlyTo>`,
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
  <Document>
    <name>${label}</name>
    <description>4D Flight Trajectory exported from Danfe Aviation Intelligence (dikshamishra.com.np)</description>
    <Style id="danfeTrack">
      <LineStyle><color>ff8c9e18</color><width>4</width></LineStyle>
      <PolyStyle><color>44689415</color></PolyStyle>
    </Style>
    <Placemark>
      <name>${label} · 4D Timeline</name>
      <styleUrl>#danfeTrack</styleUrl>
      <gx:Track>
        <altitudeMode>absolute</altitudeMode>
        <extrude>1</extrude>
        ${whenXml}
        ${coordXml}
      </gx:Track>
    </Placemark>
    <Placemark>
      <name>Start · ${Math.round(first[2])} ft</name>
      <Point><altitudeMode>absolute</altitudeMode><coordinates>${first[0]},${first[1]},${(first[2] * 0.3048).toFixed(1)}</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Peak Altitude · ${Math.round(peak[2])} ft</name>
      <Point><altitudeMode>absolute</altitudeMode><coordinates>${peak[0]},${peak[1]},${(peak[2] * 0.3048).toFixed(1)}</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Latest Fix · ${Math.round(last[2])} ft</name>
      <Point><altitudeMode>absolute</altitudeMode><coordinates>${last[0]},${last[1]},${(last[2] * 0.3048).toFixed(1)}</coordinates></Point>
    </Placemark>
    <gx:Tour>
      <name>3D Fly-Along Tour · ${label}</name>
      <gx:Playlist>${tourFrames.join('')}</gx:Playlist>
    </gx:Tour>
  </Document>
</kml>`;
}

export function gpx(points, name = 'Danfe Flight Track') {
  const label = esc(name);
  const trkpts = points
    .map(
      (p) =>
        `<trkpt lat="${p[1]}" lon="${p[0]}"><ele>${(p[2] * 0.3048).toFixed(1)}</ele><time>${new Date(p[3]).toISOString()}</time></trkpt>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Danfe Aviation" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${label}</name><trkseg>${trkpts}</trkseg></trk></gpx>`;
}

export function saveFile(name, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
