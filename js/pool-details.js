// Basamakları ve paslanmaz merdiveni hem 3B hem de plan için aynı iç sınıra oturt.
function clip(poly, nx, nz, limit) {
  const result = [];
  let a = poly[poly.length - 1], da = nx*a[0] + nz*a[1] - limit;
  for (const b of poly) {
    const db = nx*b[0] + nz*b[1] - limit;
    if ((da < 0) !== (db < 0)) {
      const t = da / (da - db);
      result.push([a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])]);
    }
    if (db < 0) result.push(b);
    a = b; da = db;
  }
  return result;
}

export function treads(c, outline, count = Math.max(2, Math.round(c.dmin / .27))) {
  const left = Math.min(...outline.map(p => p[0]));
  const center = outline.reduce((a, b) => b[0]+b[1] < a[0]+a[1] ? b : a);
  const corner = c.steps === 'corner';
  const reach = Math.min(count*.36, c.len*(c.shape === 'lshape' ? .34 : .45), corner ? c.wid*.72 : Infinity);
  const result = [];
  for (let i = 1; i <= count; i++) {
    let poly = outline;
    const r = reach * i/count;
    if (corner) {
      for (let j = 0; j < 32; j++) {
        const nx = Math.cos(j*Math.PI/16), nz = Math.sin(j*Math.PI/16);
        poly = clip(poly, nx, nz, center[0]*nx+center[1]*nz+r);
      }
    } else poly = clip(poly, 1, 0, left+r);
    result.push({ poly, y: -i*c.dmin/(count+1) });
  }
  return result;
}

export function ladderAnchor(c, outline) {
  // Uzun kenarda tam köşe yerine istenen konuma en yakın duvar noktasını seç.
  const x = c.len * (c.ex.has('fall') ? .36 : .25);
  let best;
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i+1)%outline.length];
    if (bx <= ax || x < ax || x > bx) continue;
    const len = Math.hypot(bx-ax,bz-az), z = az+(bz-az)*(x-ax)/(bx-ax);
    if (!best || z < best.z) best = { x, z, tx:(bx-ax)/len, tz:(bz-az)/len };
  }
  return best;
}

// Sadece suya bakan rıhtları çiz. Havuz duvarına denk gelen kenarları
// her basamakta yeniden kaplamak, aynı derinlikte birden fazla yüz üretir.
export function exposedEdges(poly,outline) {
  return poly.map(([x,z],i)=>{
    const [bx,bz]=poly[(i+1)%poly.length], u=(x+bx)*.5, v=(z+bz)*.5;
    if(Math.hypot(x-bx,z-bz)<1e-6) return false;
    return !outline.some(([ax,az],j)=>{
      const [ex,ez]=outline[(j+1)%outline.length], dx=ex-ax, dz=ez-az;
      const length2=dx*dx+dz*dz;
      if(length2<1e-14) return false;
      const q=((u-ax)*dx+(v-az)*dz)/length2;
      return q>=-1e-6 && q<=1.000001 && Math.abs((u-ax)*dz-(v-az)*dx)<1e-6*Math.sqrt(length2);
    });
  });
}
