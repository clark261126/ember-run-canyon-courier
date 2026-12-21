#!/usr/bin/env python3
"""Render Ember Run screenshots with the same projection/palette as game/js/render.js.

No browser is available in this sandbox, so scenes are composed in PIL from
the game's own world maths (centreline, rings, fog). The game also exposes
?shot=title|play|boost|end poses for real browser captures.
"""
import math, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, HORIZON, FOV = 1280, 800, int(800 * 0.44), 340
P = dict(skyZenith=(11,6,29), skyTop=(36,17,76), skyMid=(125,38,90), skyLow=(222,94,54),
         skyHorizon=(255,190,104), sun=(255,216,126), sunCore=(255,249,230),
         mtnFar=(51,22,74), mtnMid=(82,32,76), mesaMid=(116,45,70), mesaNear=(148,60,50),
         wallSun=(196,91,54), wallSunDark=(166,72,45), wallSunRim=(226,136,79),
         wallShade=(110,42,60), wallShadeDark=(88,32,51), wallShadeRim=(155,68,72),
         floor=(186,93,54), floorDark=(156,74,45), riverDeep=(22,77,109), river=(41,147,168),
         riverLight=(142,232,222), riverBank=(210,132,76), runway=(37,32,48), runwayEdge=(67,56,82),
         runwayMark=(248,236,212), beaconAmber=(255,174,56), beaconGreen=(110,255,146),
         ring=(255,210,62), ringHit=(125,255,138), ringMiss=(255,90,90), accent=(221,50,38),
         stripe=(255,210,62), body=(247,238,220), dark=(25,34,50), hudText=(255,239,214),
         hudCyan=(142,242,255), thermal=(255,174,74))

def centre_x(z): return math.sin(z*0.0016)*22 + math.sin(z*0.00043+1.7)*14
def half_w(z, level): return max(17, 34-level*2.2+math.sin(z*0.0021)*4)
def wall_h(z, side=1): return 27+math.sin(z*0.0011+0.6)*7+math.sin(z*0.0033+side*1.4)*3.2

def rng(seed):
    s = seed & 0xFFFFFFFF or 1
    def nxt():
        nonlocal s
        s = (s*1664525+1013904223) & 0xFFFFFFFF
        return s/4294967296
    return nxt

def make_rings(level):
    rand, rings = rng(1000+level*7919), []
    for i in range(8):
        z = 420 + i*260 + rand()*60
        rings.append(dict(z=z, x=centre_x(z)+(rand()*2-1)*13, y=9+rand()*22,
                          r=max(8.5, 13.5-level*0.6), state='open'))
    return rings

def make_stars(level, rings):
    rand, stars = rng(5000+level*104729), []
    for i in range(len(rings)-1):
        a, b = rings[i], rings[i+1]
        for k in (1, 2, 3):
            t = k/4
            stars.append(dict(z=a['z']+(b['z']-a['z'])*t,
                              x=a['x']+(b['x']-a['x'])*t+math.sin(t*math.pi)*(rand()*14-7),
                              y=a['y']+(b['y']-a['y'])*t+math.sin(t*math.pi)*(3.5+rand()*4.5),
                              state='open', spin=rand()*math.pi*2))
    return stars

def scenery_at(z):
    span = 1800
    base = int(z//span)*span
    items = []
    for rep in range(2):
        rand = rng(900+(base//span+rep)*31)
        for _ in range(8):
            cz = base+rep*span+rand()*span
            items.append(dict(kind='cloud', z=cz,
                              x=centre_x(cz)+(rand()*2-1)*155,
                              y=50+rand()*34, size=30+rand()*36, seed=rand()*10))
        for i in range(6):
            bz = base+rep*span+180+i*285+rand()*110
            side = -1 if i % 2 == 0 else 1
            items.append(dict(kind='balloon', z=bz,
                              x=centre_x(bz)+side*(30+rand()*34),
                              y=34+rand()*19, size=8.5+rand()*4.2, seed=rand()*10))
        for i in range(6):
            sz = base+rep*span+140+i*290+rand()*90
            side = 1 if i % 2 == 0 else -1
            items.append(dict(kind='spire', z=sz, side=side,
                              x=centre_x(sz)+side*(40+rand()*16),
                              y=wall_h(sz, side)-2, size=10+rand()*9, seed=rand()*10))
    return items

def make_thermals(level, rings):
    rand, thermals = rng(8200+level*4211), []
    for i in range(1, len(rings)-1, 2):
        a, b = rings[i], rings[i+1]
        z = (a['z']+b['z'])*0.5
        side = -1 if i % 4 == 1 else 1
        thermals.append(dict(z=z, x=centre_x(z)+side*(half_w(z, level)*0.36+rand()*4),
                             r=7.5, used=False, phase=rand()*math.pi*2))
    return thermals

def runway_span(rings):
    last = rings[-1]['z'] if rings else 420+8*260
    return dict(startZ=last+90, endZ=last+520, finishZ=last+320)

def font(size, bold=True, serif=False):
    names = (['/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'] if serif else
             ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else
              '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'])
    for n in names:
        if os.path.exists(n): return ImageFont.truetype(n, size)
    return ImageFont.load_default()

def lerp(a, b, t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
def shade(c, fog): return lerp(c, (138,62,84), fog)

class Scene:
    def __init__(self, g):
        self.g = g
        self.img = Image.new('RGB', (W, H))
        self.d = ImageDraw.Draw(self.img, 'RGBA')
    def proj(self, x, y, z):
        dz = max(1, z-self.g['z']); s = FOV/dz
        return (W/2+(x-self.g['x'])*s, HORIZON-(y-self.g['y'])*s, s)
    def poly(self, pts, color):
        self.d.polygon([(p[0], p[1]) for p in pts], fill=color)

    def sky(self):
        d, g = self.d, self.g
        stops = [(0, P['skyZenith']), (0.34, P['skyTop']), (0.62, P['skyMid']),
                 (0.86, P['skyLow']), (1, P['skyHorizon'])]
        for y in range(H):
            t = min(1, y/(HORIZON*1.25))
            c = stops[-1][1]
            for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
                if t <= t1:
                    c = lerp(c0, c1, (t-t0)/(t1-t0)); break
            d.line([(0, y), (W, y)], fill=c)
        for i in range(150):
            sx, sy = (i*173.3) % W, (i*97.7) % (HORIZON*0.72)
            tw = 0.55+0.45*math.sin(42*2+i*1.7)
            a = int(255*(0.12+((i*37) % 10)/15)*tw*max(0, 1-sy/(HORIZON*0.8)))
            sz = 3 if i % 9 == 0 else 2
            d.rectangle([sx, sy, sx+sz, sy+sz], fill=(255,240,210,a))
            if i % 23 == 0:
                d.line([(sx-4, sy+1), (sx+7, sy+1)], fill=(255,240,210,a))
                d.line([(sx+1, sy-4), (sx+1, sy+7)], fill=(255,240,210,a))
        sun_x, sun_y = W*0.585-centre_x(g['z'])*1.4, HORIZON-112
        glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse([sun_x-150, sun_y-150, sun_x+150, sun_y+150], fill=(255,160,80,110))
        self.img.paste(Image.alpha_composite(self.img.convert('RGBA'),
                       glow.filter(ImageFilter.GaussianBlur(60))).convert('RGB'), (0, 0))
        self.d = ImageDraw.Draw(self.img, 'RGBA'); d = self.d
        d.ellipse([sun_x-34, sun_y-34, sun_x+34, sun_y+34], fill=P['sun'])
        d.ellipse([sun_x-24, sun_y-24, sun_x+24, sun_y+24], fill=P['sunCore'])
        for i in range(9):
            a = -0.72+i*0.30+math.sin(42*0.05+i)*0.02
            d.polygon([(sun_x, sun_y),
                       (sun_x+math.cos(a)*1050, sun_y+math.sin(a)*1050),
                       (sun_x+math.cos(a+0.13)*1050, sun_y+math.sin(a+0.13)*1050)],
                      fill=(255,190,110,int(255*(0.036+(i % 3)*0.018))))
        for i in range(6):
            cy = 52+i*44
            cx = ((i*331-g['z']*(0.6+i*0.22)) % (W+420))-210
            for dy, col, shrink in [(9, (74,36,84,128), 1), (0, (255,150,110,107) if i % 2 else (150,70,110,122), 0.92), (-8, (255,205,160,97), 0.78)]:
                for k in range(6):
                    ox = (k-2.5)*(52-i*4)*shrink+math.sin(i*7+k*2.3)*14
                    rw = (58-abs(k-2.5)*9-i*3)*shrink; rh = 15+i*1.6
                    yy = cy+dy+abs(k-2.5)*3
                    d.ellipse([cx+ox-rw, yy-rh, cx+ox+rw, yy+rh], fill=col)
            d.arc([cx-(128-i*10), cy-6-(15+i*1.6), cx+(128-i*10), cy-6+(15+i*1.6)], 195, 345, fill=(255,220,170,128), width=2)
        # Lens flare ghosts + horizontal streak
        fx, fy = W/2-sun_x, H/2-sun_y
        for t, r, a in [(0.35, 46, 26), (0.62, 26, 36), (0.9, 64, 18), (1.25, 18, 42)]:
            gx, gy = sun_x+fx*t, sun_y+fy*t
            d.ellipse([gx-r, gy-r, gx+r, gy+r], fill=(255,190,120,a), outline=(255,170,150,a+24), width=2)
        d.line([(sun_x-260, sun_y), (sun_x+260, sun_y)], fill=(255,210,150,52), width=2)
        # Bird flocks
        for flock in range(3):
            bx = 330+flock*315+math.sin(42*0.16+flock*2.1)*46-(g['z']*0.015 % 90)
            by = 82+flock*56+math.sin(42*0.7+flock*2)*9
            sc = 1.25-flock*0.22
            for i in range(9):
                ox, oy = (i % 5)*34*sc-(i//5)*18*sc, abs(i-4)*8*sc
                flap = math.sin(42*9+i*1.3+flock)*8*sc
                d.line([(bx+ox-16*sc, by+oy-flap), (bx+ox-5*sc, by+oy+4*sc), (bx+ox, by+oy),
                        (bx+ox+5*sc, by+oy+4*sc), (bx+ox+16*sc, by+oy-flap)],
                       fill=(24,12,36,235), width=max(2, int(3.2*sc)))

    def mesas(self):
        d, g = self.d, self.g
        moff = (g['z']*0.16) % 180
        pts = [(-40, HORIZON+2)]
        x = -40
        while x <= W+180:
            i = round((x+moff)/60)
            pts += [(x-moff+30, HORIZON-78-((i*53) % 10)*11),
                    (x-moff+60, HORIZON-26-((i*31) % 7)*6)]
            x += 60
        pts.append((W+40, HORIZON+2))
        d.polygon(pts, fill=P['mtnFar'])
        crest = []
        x = -40
        while x <= W+180:
            i = round((x+moff)/60)
            crest += [(x-moff+30, HORIZON-78-((i*53) % 10)*11),
                      (x-moff+60, HORIZON-26-((i*31) % 7)*6)]
            x += 60
        d.line(crest, fill=(255,180,120,140), width=2)
        for color, rim, base, h, par, seed in [((107,42,88), (255,170,120,166), HORIZON-6, 118, 0.22, 7),
                                          (P['mtnMid'], (255,160,110,140), HORIZON+4, 92, 0.35, 11),
                                          (P['mesaMid'], (255,180,120,153), HORIZON+16, 66, 0.7, 29),
                                          (P['mesaNear'], (255,200,140,179), HORIZON+34, 44, 1.25, 47)]:
            off = (g['z']*par) % 360
            pts = [(-40, base)]; tops = []
            x = -40
            while x <= W+360:
                i = round((x+off)/90)
                top = base-h*(0.45+((i*seed) % 10)/14)
                tops.append((x-off+26, top, x-off+74))
                pts += [(x-off+26, top), (x-off+74, top), (x-off+90, base)]
                x += 90
            pts.append((W+40, base))
            d.polygon(pts, fill=color)
            for x0, top, x1 in tops:
                d.line([(x0, top), (x1, top)], fill=rim, width=3)
                for s_line in (1, 2):
                    sx = x0+(x1-x0)*s_line/3
                    d.line([(sx, top+3), (sx-7, base)], fill=(30,10,30,41), width=3)

    def canyon(self):
        g, step, far = self.g, 46, 1500
        d = far
        while d > 0:
            z1, z0 = g['z']+d, g['z']+d-step
            c1, c0 = centre_x(z1), centre_x(z0)
            w1, w0 = half_w(z1, g['level']), half_w(z0, g['level'])
            h1, h0 = wall_h(z1, 1), wall_h(z0, 1)
            h1L, h0L = wall_h(z1, -1), wall_h(z0, -1)
            band = int(z0/step) % 2 == 0
            fog = min(0.82, d/far)
            self.poly([self.proj(c0-w0-26, 0, z0), self.proj(c0+w0+26, 0, z0),
                       self.proj(c1+w1+26, 0, z1), self.proj(c1-w1-26, 0, z1)],
                      shade(P['floor'] if band else P['floorDark'], fog))
            self.poly([self.proj(c0-w0-26, 0, z0), self.proj(c0-w0, h0L, z0),
                       self.proj(c1-w1, h1L, z1), self.proj(c1-w1-26, 0, z1)],
                      shade(P['wallShade'] if band else P['wallShadeDark'], fog))
            self.poly([self.proj(c0+w0+26, 0, z0), self.proj(c1+w1+26, 0, z1),
                       self.proj(c1+w1, h1, z1), self.proj(c0+w0, h0, z0)],
                      shade(P['wallSun'] if band else P['wallSunDark'], fog))
            for f0, f1, col in [(0.16, 0.24, (255,170,110,41)), (0.38, 0.5, (70,26,34,97)), (0.56, 0.62, (255,190,130,56)), (0.68, 0.78, (255,170,110,51)), (0.86, 0.92, (70,26,34,77))]:
                self.poly([self.proj(c0-w0-26+26*f0, h0L*f0, z0), self.proj(c0-w0-26+26*f1, h0L*f1, z0),
                           self.proj(c1-w1-26+26*f1, h1L*f1, z1), self.proj(c1-w1-26+26*f0, h1L*f0, z1)], col)
                self.poly([self.proj(c0+w0+26-26*f0, h0*f0, z0), self.proj(c1+w1+26-26*f0, h1*f0, z1),
                           self.proj(c1+w1+26-26*f1, h1*f1, z1), self.proj(c0+w0+26-26*f1, h0*f1, z0)], col)
            for side in (-1, 1):
                a, b = self.proj(c0+side*w0, h0L if side < 0 else h0, z0), self.proj(c1+side*w1, h1L if side < 0 else h1, z1)
                self.d.line([(a[0], a[1]), (b[0], b[1])], fill=(255,196,130,int(128*(1-fog))),
                            width=max(1, int(3*(1-fog))))
            span = runway_span(g['rings'])
            if z1 > span['startZ'] and z0 < span['endZ']:
                rc0, rc1 = centre_x(z0), centre_x(z1)
                self.poly([self.proj(rc0-9, 0.3, z0), self.proj(rc0+9, 0.3, z0),
                           self.proj(rc1+9, 0.3, z1), self.proj(rc1-9, 0.3, z1)], shade(P['runwayEdge'], fog))
                self.poly([self.proj(rc0-7, 0.34, z0), self.proj(rc0+7, 0.34, z0),
                           self.proj(rc1+7, 0.34, z1), self.proj(rc1-7, 0.34, z1)], shade(P['runway'], fog))
                if int(z0/46) % 2 == 0:
                    self.poly([self.proj(rc0-0.7, 0.38, z0), self.proj(rc0+0.7, 0.38, z0),
                               self.proj(rc1+0.7, 0.38, z1), self.proj(rc1-0.7, 0.38, z1)], shade(P['runwayMark'], fog))
                for side in (-1, 1):
                    bp = self.proj(rc0+side*9.6, 1.2, z0)
                    on = math.sin(42*4+z0*0.05+side) > 0
                    rr = min(6, max(1.5, bp[2]*0.9))
                    self.d.ellipse([bp[0]-rr, bp[1]-rr, bp[0]+rr, bp[1]+rr],
                                   fill=P['beaconGreen'] if on else P['beaconAmber'])
            r1 = c1+math.sin(z1*0.004)*w1*0.45
            r0 = c0+math.sin(z0*0.004)*w0*0.45
            self.poly([self.proj(r0-3.6, 0.12, z0), self.proj(r0+3.6, 0.12, z0),
                       self.proj(r1+3.6, 0.12, z1), self.proj(r1-3.6, 0.12, z1)], shade(P['riverBank'], fog))
            self.poly([self.proj(r0-2.6, 0.16, z0), self.proj(r0+2.6, 0.16, z0),
                       self.proj(r1+2.6, 0.16, z1), self.proj(r1-2.6, 0.16, z1)],
                      shade(P['riverDeep'] if band else P['river'], fog))
            self.poly([self.proj(r0-1.2, 0.2, z0), self.proj(r0+1.2, 0.2, z0),
                       self.proj(r1+1.2, 0.2, z1), self.proj(r1-1.2, 0.2, z1)],
                      shade(P['river'] if band else P['riverLight'], fog))
            if math.sin(z0*0.11+42*3.2) > 0.25 and d < 900:
                ga, gb = self.proj(r0-1.6, 0.22, z0), self.proj(r1+1.6, 0.22, z1)
                self.d.line([(ga[0], ga[1]), (gb[0], gb[1])],
                            fill=(255,225,170,int(140*(1-d/900))), width=max(1, int(90/d)))
            if d < 1100:
                ra, rb = self.proj(r0+0.7, 0.24, z0), self.proj(r1+0.7, 0.24, z1)
                self.d.line([(ra[0], ra[1]), (rb[0], rb[1])],
                            fill=(255,190,110,int(128*(1-d/1100))), width=max(1, int(130/d)))
                for side in (-1, 1):
                    fa, fb = self.proj(r0+side*2.55, 0.2, z0), self.proj(r1+side*2.55, 0.2, z1)
                    self.d.line([(fa[0], fa[1]), (fb[0], fb[1])],
                                fill=(240,255,250,int(102*(1-d/1100))), width=max(1, int(46/d)))
                seg = int(z0/step)
                for k in range(3):
                    hsh = math.sin(seg*127.1+k*311.7)*43758.5453
                    fr = hsh-math.floor(hsh)
                    if fr < 0.45 or d < 170: continue
                    spx, spy, _ = self.proj(r0+(fr-0.5)*4.4, 0.26, z0+fr*step)
                    sr = min(7, max(1, 260/d)*(0.6+fr))
                    self.d.polygon([(spx, spy-sr*2.2), (spx+sr, spy), (spx, spy+sr*2.2), (spx-sr, spy)],
                                   fill=(255,246,214,int(217*(1-d/1100))))
            if 150 < d < 950:
                seg = int(z0/step)
                for k in range(4):
                    hsh = math.sin(seg*269.5+k*183.3)*28001.8384
                    fr = hsh-math.floor(hsh)
                    side = -1 if k % 2 == 0 else 1
                    fpx, fpy, fsc = self.proj(c0+side*(7+fr*(w0-4)), 0.3, z0+fr*step)
                    fs = min(13, max(1.2, fsc*(1.1+fr*1.6)))
                    if k % 3 == 2:
                        for lean in (-0.7, 0, 0.7):
                            self.d.line([(fpx, fpy), (fpx+lean*fs*1.5, fpy-fs*2.4)],
                                        fill=(64,84,44,int(217*(1-d/950))), width=max(1, int(fs*0.32)))
                    else:
                        self.d.polygon([(fpx-fs*1.6, fpy), (fpx-fs*0.5, fpy-fs*1.5),
                                        (fpx+fs*0.9, fpy-fs*1.1), (fpx+fs*1.7, fpy)],
                                       fill=shade((138,64,48) if k % 2 else (165,80,47), fog*0.7))
                        self.d.polygon([(fpx-fs*0.5, fpy-fs*1.5), (fpx+fs*0.9, fpy-fs*1.1),
                                        (fpx+fs*0.2, fpy-fs*0.55)],
                                       fill=(255,190,130,int(128*(1-d/950))))
            d -= step

    def rings(self):
        g, d = self.g, self.d
        nxt = next((r for r in g['rings'] if r['state'] == 'open'), None)
        for ring in sorted(g['rings'], key=lambda r: -r['z']):
            dz = ring['z']-g['z']
            if dz < 42 or dz > 1500: continue
            px, py, s = self.proj(ring['x'], ring['y'], ring['z'])
            r = ring['r']*s
            if r < 2: continue
            color = P['ringHit'] if ring['state'] == 'hit' else P['ring']
            alpha = int(255*max(0.3, min(1, 1.25-dz/1300)))
            lw = max(2, int(r*0.09))
            for rr, col, wdt in [(r, color+(alpha,), lw), (r*0.92, (255,255,255,200), max(1, int(r*0.03)))]:
                d.ellipse([px-rr, py-rr, px+rr, py+rr], outline=col, width=wdt)
            if ring['state'] == 'open' and r > 14:
                for i in range(12):
                    a = i/12*math.pi*2+42*0.9
                    d.line([(px+math.cos(a)*r*1.07, py+math.sin(a)*r*1.07),
                            (px+math.cos(a)*r*1.18, py+math.sin(a)*r*1.18)],
                           fill=color+(alpha,), width=max(2, int(r*0.045)))
            if ring is nxt:
                for a in (-math.pi/2, math.pi/2):
                    mx, my = px+math.cos(a)*(r+14), py+math.sin(a)*(r+14)
                    d.polygon([(mx, my+(12 if a < 0 else -12)), (mx-10, my), (mx+10, my)], fill=color)


    def scenery(self):
        g = self.g
        overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(overlay, 'RGBA')
        items = [it for it in scenery_at(g['z']) if 60 < it['z']-g['z'] < 2400]
        for it in sorted(items, key=lambda i: -i['z']):
            px, py, sc = self.proj(it['x'], it['y'], it['z'])
            dz = it['z']-g['z']
            fog_a = max(0.15, min(0.9, 1.35-dz/1700))
            if it['kind'] == 'cloud':
                w = it['size']*sc*2.3; h = w*0.42
                if w < 8: continue
                for layer, col in enumerate([(74,36,84), (178,84,110), (255,176,138)]):
                    ly = py+h*(0.32-layer*0.30)
                    alpha = int(255*fog_a*(0.34+layer*0.13))
                    for k in range(5):
                        ox = (k-2)*w*0.21+math.sin(it['seed']+k*2.1)*w*0.05
                        rw = w*(0.30-abs(k-2)*0.045)*(1-layer*0.13)
                        rh = h*(0.52-layer*0.08)
                        d.ellipse([px+ox-rw, ly-rh, px+ox+rw, ly+rh], fill=col+(alpha,))
            elif it['kind'] == 'spire':
                wdt, hgt = it['size']*sc, it['size']*2.6*sc
                if wdt < 4: continue
                alpha = int(255*fog_a)
                d.polygon([(px-wdt, py+hgt*0.4), (px-wdt*0.35, py-hgt*0.55), (px, py-hgt),
                           (px+wdt*0.4, py-hgt*0.5), (px+wdt, py+hgt*0.4)],
                          fill=(P['wallSunDark'] if it['side'] > 0 else P['wallShade'])+(alpha,))
                d.polygon([(px, py-hgt), (px+wdt*0.4, py-hgt*0.5), (px+wdt*0.15, py+hgt*0.4),
                           (px-wdt*0.1, py-hgt*0.3)],
                          fill=(P['wallSunRim'] if it['side'] > 0 else P['wallShadeRim'])+(alpha,))
            else:
                r = it['size']*sc
                if r < 3: continue
                alpha = int(255*fog_a)
                stripes = [(230,59,46), (255,210,62), (46,157,184), (244,234,216)]
                for i in range(4):
                    rr = r*(1-i*0.22)
                    d.ellipse([px-rr, py-r*1.12, px+rr, py+r*1.12],
                              fill=stripes[(i+int(it['seed'])) % 4]+(alpha,))
                for gx in (-0.62, -0.3, 0, 0.3, 0.62):
                    gr = max(1, r*math.sqrt(1-gx*gx))
                    d.arc([px-gr, py-r*1.12, px+gr, py+r*1.12], 270, 90, fill=(60,24,30,102), width=max(1, int(r*0.045)))
                d.rectangle([px-r*0.88, py-r*0.07, px+r*0.88, py+r*0.07], fill=(255,243,214,217))
                d.ellipse([px-r*0.65, py-r*0.9, px-r*0.05, py+r*0.1], fill=(255,220,180,90))
                br = max(1.4, r*0.13)
                d.ellipse([px-br, py+r*1.38-br, px+br, py+r*1.38+br], fill=(255,174,74,alpha))
                d.line([(px-r*0.45, py+r*0.85), (px-r*0.22, py+r*1.55)], fill=(40,24,30,alpha), width=max(1, int(r*0.05)))
                d.line([(px+r*0.45, py+r*0.85), (px+r*0.22, py+r*1.55)], fill=(40,24,30,alpha), width=max(1, int(r*0.05)))
                d.rectangle([px-r*0.26, py+r*1.55, px+r*0.26, py+r*1.97], fill=(122,74,40,alpha))
        overlay = overlay.filter(ImageFilter.GaussianBlur(2))
        self.img.paste(Image.alpha_composite(self.img.convert('RGBA'), overlay).convert('RGB'), (0, 0))
        self.d = ImageDraw.Draw(self.img, 'RGBA')

    def thermals(self):
        g, d = self.g, self.d
        for th in g.get('thermals', []):
            dz = th['z']-g['z']
            if dz < 30 or dz > 1400: continue
            bx, by, sc = self.proj(th['x'], 0, th['z'])
            tx, ty, _ = self.proj(th['x'], 34, th['z'])
            rw = max(6, th['r']*sc)
            alpha = int(255*max(0.2, min(0.95, 1.3-dz/1200))*(0.35 if th['used'] else 1))
            d.polygon([(bx-rw, by), (tx-rw*0.45, ty), (tx+rw*0.45, ty), (bx+rw, by)],
                      fill=(255,174,74,int(alpha*0.22)))
            for i in range(26):
                t = ((i/26)+42*0.22+th['phase']) % 1
                a = th['phase']+t*9+i
                px = bx+(tx-bx)*t+math.cos(a)*rw*(1-t*0.5)
                py = by+(ty-by)*t
                rr = max(1.2, rw*0.07*(1-t*0.6))
                d.ellipse([px-rr, py-rr, px+rr, py+rr],
                          fill=(255,190-int(t*60),110,int(alpha*0.85*(1-t))))
            nearest = min((q for q in g.get('thermals', []) if not q['used'] and q['z'] > g['z']), key=lambda q: q['z'], default=None)
            if not th['used'] and dz < 650 and th is nearest:
                label = f"THERMAL {int(dz)}m"; f = font(13)
                tw = d.textlength(label, font=f)
                d.rounded_rectangle([tx-tw/2-8, ty-30, tx+tw/2+8, ty-10], 6, fill=(16,12,28,153))
                d.text((tx-tw/2, ty-27), label, font=f, fill=P['thermal'])

    def stars(self):
        g, d = self.g, self.d
        for star in sorted(g.get('stars', []), key=lambda s2: -s2['z']):
            if star['state'] != 'open': continue
            dz = star['z']-g['z']
            if dz < 18 or dz > 1300: continue
            px, py, sc = self.proj(star['x'], star['y'], star['z'])
            r = max(3, 3.4*sc)
            alpha = int(255*max(0.3, min(1, 1.3-dz/1100)))
            d.ellipse([px-r*2.6, py-r*2.6, px+r*2.6, py+r*2.6], fill=(255,220,110,int(alpha*0.22)))
            pts = []
            for i in range(10):
                rad = r if i % 2 == 0 else r*0.45
                a = i/10*math.pi*2-math.pi/2+42*1.8+star['spin']
                pts.append((px+math.cos(a)*rad, py+math.sin(a)*rad))
            d.polygon(pts, fill=(255,210,62,alpha))
            d.ellipse([px-r*0.22, py-r*0.22, px+r*0.22, py+r*0.22], fill=(255,243,196,alpha))

    def rival(self):
        g = self.g
        rv = g.get('rival')
        if not rv: return
        dz = rv['z']-g['z']
        if dz < 25 or dz > 1500: return
        px, py, sc = self.proj(rv['x'], rv['y'], rv['z'])
        s = max(0.12, sc*0.62)
        layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        def T(x, y): return (px+x*s, py+y*s)
        d.polygon([T(-92,12), T(-14,-5), T(14,-5), T(92,12), T(80,23), T(12,10), T(-12,10), T(-80,23)], fill=(31,122,140))
        d.ellipse([T(-16,-42), T(16,42)], fill=(150,205,215))
        d.polygon([T(-3,28), T(0,6), T(5,28), T(40,40), T(35,48), T(0,39), T(-35,48), T(-40,40)], fill=(255,210,62))
        d.ellipse([T(-10,-35), T(10,-1)], fill=P['dark'])
        d.ellipse([T(-36,-48), T(36,-36)], fill=(240,240,255,64))
        layer = layer.rotate(-math.sin(rv['z']*0.004)*20, resample=Image.BICUBIC, center=(px, py))
        self.img.paste(Image.alpha_composite(self.img.convert('RGBA'), layer).convert('RGB'), (0, 0))
        self.d = ImageDraw.Draw(self.img, 'RGBA')
        if dz < 700:
            label = f"RIVAL {int(dz)}m"
            f = font(13); tw = self.d.textlength(label, font=f)
            ly = py-52*s-26
            self.d.rounded_rectangle([px-tw/2-8, ly, px+tw/2+8, ly+20], 6, fill=(16,12,28,153))
            self.d.text((px-tw/2, ly+3), label, font=f, fill=(142,242,255))

    def particles(self):
        g, d = self.g, self.d
        n = int(max(0, (g['speed']-55))*0.55)
        for i in range(n):
            seed = i*137.5
            cycle = (seed+42*(0.55+g['speed']/160)) % 1
            a = seed*2.39996
            r0 = 60+cycle*620
            x = W/2+math.cos(a)*r0*1.15
            y = H*0.52+math.sin(a)*r0*0.66
            ln = 8+cycle*cycle*(g['speed']*0.55)
            d.line([(x, y), (x+math.cos(a)*ln, y+math.sin(a)*ln*0.66)],
                   fill=(255,232,205,int(255*(0.05+cycle*0.30))), width=max(1, int(1+cycle*1.6)))

    def plane(self):
        g = self.g
        cx0, cy0 = W/2+g['bank']*60, H*0.74-g.get('pitch', 0)*26
        shx, shy, _ = self.proj(g['x']+3, 0.2, g['z']+26)
        self.d.ellipse([shx-150, shy-22, shx+150, shy+22], fill=(40,14,24,87))
        if g.get('boosting'):
            for fx in (-16, 16):
                fl = 90+math.sin(42*31+fx)*26
                for k in range(6):
                    t = k/6
                    wdt = 11*(1-t)
                    col = (255,246,214) if k == 0 else (255,174,74) if k < 3 else (255,90,60)
                    self.d.polygon([(cx0+fx-wdt, cy0+56+fl*t), (cx0+fx+wdt, cy0+56+fl*t),
                                    (cx0+fx-g['bank']*60*t, cy0+56+fl*(t+0.2))],
                                   fill=col+(int(230*(1-t*0.7)),))
        if g.get('drafting'):
            for sx in (-150, 150):
                pts = [(cx0+sx*(1-0.28*math.sin(t*math.pi)), cy0-190+280*t) for t in
                       (i/12 for i in range(13))]
                self.d.line(pts, fill=(142,242,255,140), width=3)
        for i in range(16):
            t = i/16
            ex = cx0+math.sin(42*7+i*1.9)*7*t-g['bank']*90*t
            ey = cy0+62+t*(90+g['throttle']*130)
            er = 5+t*26
            self.d.ellipse([ex-er, ey-er, ex+er, ey+er],
                           fill=(255,190-i*5,140,int(255*0.20*(1-t)*0.55)))
        layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx, cy, s = W/2+g['bank']*60, H*0.74-g.get('pitch', 0)*26, 1.55
        def T(x, y): return (cx+x*s, cy+y*s)
        d.polygon([T(-128,16), T(-18,-6), T(18,-6), T(128,16), T(112,30), T(16,12), T(-16,12), T(-112,30)], fill=P['accent'])
        d.rectangle([T(-128,14), T(128,18)], fill=(255,255,255,64))
        d.rectangle([T(-104,8), T(-70,13)], fill=P['stripe'])
        d.rectangle([T(70,8), T(104,13)], fill=P['stripe'])
        for sx in (-88, 88):
            d.ellipse([T(sx-8,9), T(sx+8,25)], fill=(255,243,214))
            d.ellipse([T(sx-4.5,12.5), T(sx+4.5,21.5)], fill=P['accent'])
        d.ellipse([T(-21,-52), T(21,52)], fill=P['body'])
        d.polygon([T(-4,34), T(0,6), T(6,34), T(52,48), T(46,58), T(0,48), T(-46,58), T(-52,48)], fill=P['accent'])
        d.ellipse([T(-13,-44), T(13,0)], fill=P['dark'])
        d.ellipse([T(-9,-41), T(3,-19)], fill=(142,242,255))
        for fx, fy in [(-7,-12), (1,-12), (-3,-6)]:
            d.rectangle([T(fx,fy), T(fx+3,fy+3)], fill=P['ring'])
        d.ellipse([T(-52,-61), T(52,-43)], fill=(240,240,255,41))
        for rr in (30, 44):
            d.arc([T(-rr,-52-rr*0.16), T(rr,-52+rr*0.16)], start=40, end=280,
                  fill=(255,240,220,90), width=3)
        d.ellipse([T(-6,-58), T(6,-46)], fill=P['accent'])
        for wx in (-96, -62, 62, 96):
            d.line([T(wx,2), T(wx+(-6 if wx < 0 else 6),24)], fill=(90,18,18,115), width=3)
        d.polygon([T(-112,30), T(112,30), T(16,12), T(-16,12)], fill=(70,10,20,71))
        for lx, col in [(-124, (255,77,77)), (124, (77,255,136))]:
            d.ellipse([T(lx-11,9), T(lx+11,31)], fill=col+(56,))
            d.ellipse([T(lx-4,16), T(lx+4,24)], fill=col)
        layer = layer.rotate(-g['bank']*31, resample=Image.BICUBIC, center=(cx, cy))
        self.img.paste(Image.alpha_composite(self.img.convert('RGBA'), layer).convert('RGB'), (0, 0))
        self.d = ImageDraw.Draw(self.img, 'RGBA')
        if g['speed'] > 105:
            for i in range(14):
                a = i/14*math.pi*2+0.7
                r0 = 330+(i % 4)*60
                self.d.line([(W/2+math.cos(a)*r0, H/2+math.sin(a)*r0*0.62),
                             (W/2+math.cos(a)*(r0+90), H/2+math.sin(a)*(r0+90)*0.62)],
                            fill=(255,230,200,90), width=2)

    def panel(self, x, y, w, h):
        self.d.rounded_rectangle([x, y, x+w, y+h], 10, fill=(18,13,36,210),
                                 outline=(255,210,62,166), width=2)
        self.d.rounded_rectangle([x+4, y+4, x+w-4, y+h-4], 7,
                                 outline=(255,233,196,51), width=1)
        for cx2 in (x+10, x+w-10):
            self.d.polygon([(cx2, y-1), (cx2+4, y+4), (cx2, y+9), (cx2-4, y+4)],
                           fill=(255,210,62,217))

    def hud(self):
        g, d = self.g, self.d
        self.panel(22, 22, 218, 164)
        d.text((38, 34), 'INSTRUMENTS', font=font(15), fill=P['ring'])
        hdg = int((math.degrees(math.atan2(centre_x(g['z']+120)-centre_x(g['z']), 120))+360) % 360)
        for i, txt in enumerate([f"ALT {int(g['y']*38):04d} ft", f"SPD {int(g['speed']*2.1):03d} kt",
                                 f"HDG {hdg:03d}°"]):
            d.text((38, 58+i*30), txt, font=font(25), fill=P['hudText'])
        wind = g.get('wind', dict(knots=0, dir=1, gusting=False))
        d.text((38, 152), f"WIND {'→' if wind['dir'] > 0 else '←'} {wind['knots']} kt"
               + (' GUST!' if wind['gusting'] else ''), font=font(17),
               fill=(255,154,90) if wind['gusting'] else P['hudCyan'])
        self.panel(W-240, 22, 218, 196)
        d.text((W-224, 34), f"SEC-0{g['level']} · LV {g['level']} · RINGS {g['ringsHit']}/8", font=font(14), fill=P['ring'])
        d.text((W-224, 56), f"{g['score']:06d}", font=font(34), fill=P['hudText'])
        d.text((W-224, 98), 'SCORE', font=font(14, bold=False), fill=(255,233,196,190))
        mult = 1+min(g.get('combo', 0), 8)*0.25
        d.text((W-224, 122), f"COMBO x{mult:.2f}".rstrip('0'), font=font(20),
               fill=(125,255,138) if g.get('combo', 0) >= 2 else (255,233,196,140))
        d.text((W-224, 150), f"★ {g.get('starsGot', 0)}/{len(g.get('stars', []))}  ♨ {g.get('thermalsHit', 0)}/{len(g.get('thermals', []))}",
               font=font(20), fill=P['ring'])
        pace = g.get('pace', ('B', (255,157,92)))
        d.text((W-224, 186), f"PACE {pace[0]}", font=font(17), fill=pace[1])
        d.text((W-140, 188), f"BEST {g.get('bestScore', 0):06d}", font=font(14), fill=(255,232,198,175))
        rv = g.get('rival')
        if rv:
            dz = int(rv['z']-g['z'])
            self.panel(W-284, H-96, 262, 74)
            label = f"RIVAL {dz}m AHEAD" if dz >= 0 else f"RIVAL {-dz}m BEHIND"
            d.text((W-268, H-84), label, font=font(15), fill=(142,242,255))
            frac = max(0, min(1, 0.5-dz/1600))
            d.rounded_rectangle([W-268, H-58, W-38, H-46], 6, fill=(255,255,255,40))
            d.rounded_rectangle([W-268, H-58, W-268+230*frac, H-46], 6,
                                fill=(255,154,90) if dz >= 0 else (125,255,138))
            d.text((W-268, H-38), 'beat her home: +400', font=font(12, bold=False), fill=P['hudText'])
        self.panel(22, H-124, 262, 102)
        turbo = g.get('turbo', 100)
        for i, (label, frac, col) in enumerate([('HULL', g['hull']/100, (125,255,138) if g['hull'] > 35 else (255,90,90)),
                                                ('TURBO', turbo/100, (255,174,74) if g.get('boosting') else P['hudCyan'] if turbo > 25 else (255,110,90)),
                                                ('THR ', g['throttle'], P['ring'])]):
            y = H-112+i*32
            d.text((38, y), label, font=font(14), fill=P['hudText'])
            d.rounded_rectangle([96, y+2, 238, y+16], 7, fill=(255,255,255,40))
            d.rounded_rectangle([96, y+2, 96+142*min(1, frac), y+16], 7, fill=col)
            d.rounded_rectangle([98, y+3, 98+138*min(1, frac), y+8], 3, fill=(255,255,255,102))
            for ti in range(1, 5):
                tx = 96+142*ti/5
                d.line([(tx, y+2), (tx, y+16)], fill=(12,9,24,140), width=2)
            d.text((243, y+2), f"{int(round(min(1, max(0, frac))*100))}%", font=font(12), fill=P['hudText'])
        if g.get('drafting') or g.get('boosting'):
            d.text((38, H-148), '◈ DRAFTING — TURBO CHARGING' if g.get('drafting') else '▲ TURBO BOOST',
                   font=font(15), fill=P['hudCyan'] if g.get('drafting') else (255,174,74))
        self.panel(W/2-150, 22, 300, 40)
        for dd in range(-60, 61, 15):
            val = (round(hdg/15)*15+dd) % 360
            label = {0:'N', 90:'E', 180:'S', 270:'W'}.get(val, f"{val//10:02d}")
            f = font(16); tw = d.textlength(label, font=f)
            d.text((W/2+dd*2.2-tw/2, 32), label, font=f,
                   fill=P['ring'] if dd == 0 else (255,233,196,180))
        d.polygon([(W/2, 58), (W/2-7, 48), (W/2+7, 48)], fill=P['accent'])
        if g.get('message'):
            f = font(30); tw = d.textlength(g['message'], font=f)
            d.rounded_rectangle([W/2-tw/2-22, 84, W/2+tw/2+22, 132], 12, fill=(16,12,28,140))
            d.text((W/2-tw/2, 92), g['message'], font=f, fill=P['ring'])
        # Course progress ribbon
        span = runway_span(g['rings'])
        rx, rw, ry = W/2-230, 460, H-34
        self.panel(rx-16, ry-22, rw+32, 44)
        d.line([(rx, ry), (rx+rw, ry)], fill=(255,233,196,128), width=3)
        frac = lambda z: max(0, min(1, z/span['finishZ']))
        for ring in g['rings']:
            col = P['ringHit'] if ring['state'] == 'hit' else P['ringMiss'] if ring['state'] == 'missed' else P['ring']
            cxr = rx+rw*frac(ring['z'])
            d.ellipse([cxr-5, ry-5, cxr+5, ry+5], fill=col)
        d.rectangle([rx+rw-2, ry-14, rx+rw+1, ry], fill=P['beaconGreen'])
        d.polygon([(rx+rw+1, ry-14), (rx+rw+15, ry-10), (rx+rw+1, ry-6)], fill=P['beaconGreen'])
        if rv:
            rvx = rx+rw*frac(rv['z'])
            d.polygon([(rvx, ry+12), (rvx-6, ry+20), (rvx+6, ry+20)], fill=P['hudCyan'])
        px2 = rx+rw*frac(g['z'])
        d.polygon([(px2, ry-12), (px2-7, ry-21), (px2+7, ry-21)], fill=P['accent'])
        if g.get('intro'):
            name, sub = g['intro']
            f = font(46, serif=True); tw = d.textlength(name, font=f)
            d.text((W/2-tw/2, 168), name, font=f, fill=P['ring'])
            f2 = font(21, bold=False); tw = d.textlength(sub, font=f2)
            d.text((W/2-tw/2, 232), sub, font=f2, fill=P['hudText'])

    def overlay(self, title, lines, accent):
        d = self.d
        d.rectangle([0, 0, W, H], fill=(14,8,24,133))
        card_w, card_h = 1020, 196+len(lines)*38
        card_x, card_y = W/2-card_w/2, H*0.34-132
        d.rounded_rectangle([card_x, card_y, card_x+card_w, card_y+card_h], 18,
                            fill=(20,12,38,196), outline=(255,210,62,153), width=2)
        d.rounded_rectangle([card_x+7, card_y+7, card_x+card_w-7, card_y+card_h-7], 13,
                            outline=(255,233,196,56), width=1)
        kick = '—  E M B E R   C A N Y O N   ·   D U S K   M A I L   R U N  —'
        f = font(17); tw = d.textlength(kick, font=f)
        d.text((W/2-tw/2, card_y+22), kick, font=f, fill=P['hudCyan'])
        f = font(92, serif=True); tw = d.textlength(title, font=f)
        d.text((W/2-tw/2, card_y+46), title, font=f, fill=accent)
        rule_y = card_y+164
        d.line([(W/2-330, rule_y), (W/2-26, rule_y)], fill=(255,210,62,191), width=2)
        d.line([(W/2+26, rule_y), (W/2+330, rule_y)], fill=(255,210,62,191), width=2)
        d.polygon([(W/2, rule_y-9), (W/2+11, rule_y), (W/2, rule_y+9), (W/2-11, rule_y)], fill=accent)
        for i, line in enumerate(lines):
            f2 = font(24, bold=False); tw = d.textlength(line, font=f2)
            d.text((W/2-tw/2, card_y+182+i*38), line, font=f2, fill=P['hudText'])

    def vignette(self):
        v = Image.new('L', (W, H), 0)
        vd = ImageDraw.Draw(v)
        vd.ellipse([-W*0.25, -H*0.35, W*1.25, H*1.35], fill=255)
        v = v.filter(ImageFilter.GaussianBlur(120))
        dark = Image.new('RGB', (W, H), (10, 4, 18))
        self.img = Image.composite(self.img, dark, v.point(lambda p: int(p*0.58+107)))
        self.d = ImageDraw.Draw(self.img, 'RGBA')

    def render(self, overlay=None):
        self.sky(); self.mesas(); self.scenery(); self.canyon(); self.thermals(); self.stars(); self.rings(); self.rival(); self.particles(); self.plane(); self.hud()
        if overlay: self.overlay(*overlay)
        self.vignette()
        return self.img

def base(level=2):
    rings = make_rings(level)
    return dict(level=level, sector='REDROCK GORGE', score=2450, bestScore=6120, hull=84, turbo=86,
                boosting=False, drafting=False, thermals=make_thermals(level, rings), thermalsHit=0,
                pace=('A', (142,242,255)), x=0, y=20, z=0, speed=88,
                throttle=0.62, bank=0, pitch=0, rings=rings, ringsHit=0, message='',
                stars=make_stars(level, rings), starsGot=5, combo=3,
                wind=dict(knots=12, dir=1, gusting=False),
                rival=dict(z=-60, x=0, y=20))

out = os.path.join(os.path.dirname(__file__), '..', 'screenshots')
os.makedirs(out, exist_ok=True)

g = base(); g['z'] = g['rings'][2]['z']-92; g['x'] = g['rings'][2]['x']-3.5
g['y'] = g['rings'][2]['y']+1.2; g['bank'] = 0.28; g['pitch'] = 0.05
g['speed'] = 92; g['throttle'] = 0.68; g['turbo'] = 84; g['thermalsHit'] = 1
g['rings'][0]['state'] = g['rings'][1]['state'] = 'hit'; g['ringsHit'] = 2
g['message'] = 'DEAD CENTRE +468 · COMBO x1.75'
g['thermals'][0]['z'] = g['z']+235; g['thermals'][0]['x'] = centre_x(g['z']+235)-30
g['intro'] = ('REDROCK GORGE', 'LEVEL 2 — Narrowing walls · crosswind gusts active')
g['wind'] = dict(knots=14, dir=1, gusting=False)
g['rival'] = dict(z=g['z']+255, x=g['rings'][2]['x']+50, y=g['rings'][2]['y']+14)
Scene(g).render().save(os.path.join(out, '01-play.png'), optimize=True)

g = base(); g['z'] = 190; g['rival'] = dict(z=380, x=centre_x(380)+12, y=24); g['y'] = 21; g['x'] = centre_x(190)
g['speed'] = 82; g['bank'] = 0.08; g['turbo'] = 100
Scene(g).render(('EMBER RUN', [
    'Courier the last mail run through Ember Canyon at dusk.',
    'Thread the rings, ride the thermals, draft the rival, beat her home.', '',
    'Mouse or WASD / arrows — fly   SHIFT — turbo   SPACE — brake   P — pause   M — mute',
    'Click or press ENTER to take off'], P['ring'])).save(os.path.join(out, '02-title.png'), optimize=True)

g = base(); g['z'] = g['rings'][6]['z']-150; g['x'] = g['rings'][6]['x']+4
g['y'] = 22.5; g['speed'] = 134; g['throttle'] = 1; g['turbo'] = 64
g['boosting'] = True; g['drafting'] = True; g['bank'] = -0.38; g['pitch'] = 0.08; g['ringsHit'] = 6
for i in range(6): g['rings'][i]['state'] = 'hit'
g['message'] = 'NEAR MISS +75 · TURBO +18%'; g['combo'] = 5; g['starsGot'] = 13; g['score'] = 4680
g['thermalsHit'] = 2; g['pace'] = ('S', (255,210,62))
g['wind'] = dict(knots=24, dir=1, gusting=True)
g['rival'] = dict(z=g['z']+150, x=g['x']-6, y=g['y']+3.5)
g['thermals'][2]['z'] = g['z']+280; g['thermals'][2]['x'] = centre_x(g['z']+280)+16
Scene(g).render().save(os.path.join(out, '03-boost.png'), optimize=True)

g = base(); span = runway_span(g['rings'])
g['z'] = span['startZ']-35; g['x'] = centre_x(g['z']); g['y'] = 14
g['speed'] = 76; g['throttle'] = 0.45; g['turbo'] = 92; g['pitch'] = -0.05; g['hull'] = 82
g['ringsHit'] = 8; g['score'] = 6120; g['bestScore'] = 6120; g['starsGot'] = 17; g['thermalsHit'] = 2; g['combo'] = 6
g['pace'] = ('S', (255,210,62))
g['wind'] = dict(knots=11, dir=-1, gusting=False)
g['rival'] = dict(z=g['z']-180, x=centre_x(g['z']-180), y=20)
for r in g['rings']: r['state'] = 'hit'
Scene(g).render(('DELIVERED!', [
    'S RANK — GOLD WINGS   ★★★',
    'Score 6120   ·   Rings 8/8 (5 perfect)   ·   ★ 17   ·   Thermals 2   ·   Near misses 3',
    'Hull bonus +410   ·   Beat the rival +400   ·   Best 6120', '',
    'Press ENTER for level 3 — narrower, faster, gustier'], P['ring'])).save(os.path.join(out, '04-delivered.png'), optimize=True)

for name in sorted(os.listdir(out)):
    print(name, os.path.getsize(os.path.join(out, name)))
