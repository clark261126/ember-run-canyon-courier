#!/usr/bin/env python3
"""Render Ember Run screenshots with the same projection/palette as game/js/render.js.

No browser is available in this sandbox, so scenes are composed in PIL from
the game's own world maths (centreline, rings, fog). The game also exposes
?shot=title|play|boost|end poses for real browser captures.
"""
import math, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, HORIZON, FOV = 1280, 800, int(800 * 0.46), 340
P = dict(skyTop=(43,27,77), skyMid=(138,47,91), skyLow=(232,112,58), sun=(255,217,138),
         mesaFar=(91,42,74), mesaMid=(122,51,72), mesaNear=(147,64,47),
         floor=(184,92,51), floorDark=(156,74,44), river=(62,198,198), riverLight=(159,240,228),
         ring=(255,210,62), ringHit=(125,255,138), accent=(230,59,46),
         body=(244,234,216), dark=(38,48,62), hudText=(255,233,196))

def centre_x(z): return math.sin(z*0.0016)*22 + math.sin(z*0.00043+1.7)*14
def half_w(z, level): return max(17, 34-level*2.2+math.sin(z*0.0021)*4)
def wall_h(z): return 26+math.sin(z*0.0011+0.6)*7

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
        rings.append(dict(z=z, x=centre_x(z)+(rand()*2-1)*13, y=9+rand()*24,
                          r=max(8.5, 13.5-level*0.6), state='open'))
    return rings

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
        for y in range(H):
            t = min(1, y/(HORIZON*1.25))
            c = lerp(P['skyTop'], P['skyMid'], t/0.55) if t < 0.55 else lerp(P['skyMid'], P['skyLow'], (t-0.55)/0.45)
            d.line([(0, y), (W, y)], fill=c)
        for i in range(70):
            sx, sy = (i*173.3) % W, (i*97.7) % (HORIZON*0.55)
            d.rectangle([sx, sy, sx+2, sy+2], fill=(255,240,210, int(70+((i*37) % 10)*14)))
        sun_x, sun_y = W*0.68-centre_x(g['z'])*2, HORIZON-58
        glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse([sun_x-150, sun_y-150, sun_x+150, sun_y+150], fill=(255,160,80,110))
        self.img.paste(Image.alpha_composite(self.img.convert('RGBA'),
                       glow.filter(ImageFilter.GaussianBlur(60))).convert('RGB'), (0, 0))
        self.d = ImageDraw.Draw(self.img, 'RGBA'); d = self.d
        d.ellipse([sun_x-34, sun_y-34, sun_x+34, sun_y+34], fill=P['sun'])
        for i in range(6):
            cy = 52+i*44
            cx = ((i*331-g['z']*(0.6+i*0.22)) % (W+420))-210
            col = (255,150,110,90) if i % 2 else (90,40,90,115)
            d.ellipse([cx-150+i*12, cy-13-i*2, cx+150-i*12, cy+13+i*2], fill=col)
            d.ellipse([cx-20, cy-2, cx+180, cy+18], fill=col)

    def mesas(self):
        d, g = self.d, self.g
        for color, base, h, par, seed in [(P['mesaFar'], HORIZON+4, 92, 0.35, 11),
                                          (P['mesaMid'], HORIZON+16, 66, 0.7, 29),
                                          (P['mesaNear'], HORIZON+34, 44, 1.25, 47)]:
            off = (g['z']*par) % 360
            pts = [(-40, base)]
            x = -40
            while x <= W+360:
                i = round((x+off)/90)
                top = base-h*(0.45+((i*seed) % 10)/14)
                pts += [(x-off+26, top), (x-off+74, top), (x-off+90, base)]
                x += 90
            pts.append((W+40, base))
            d.polygon(pts, fill=color)

    def canyon(self):
        g, step, far = self.g, 46, 1500
        d = far
        while d > 0:
            z1, z0 = g['z']+d, g['z']+d-step
            c1, c0 = centre_x(z1), centre_x(z0)
            w1, w0 = half_w(z1, g['level']), half_w(z0, g['level'])
            h1, h0 = wall_h(z1), wall_h(z0)
            band = int(z0/step) % 2 == 0
            fog = min(0.82, d/far)
            self.poly([self.proj(c0-w0-26, 0, z0), self.proj(c0+w0+26, 0, z0),
                       self.proj(c1+w1+26, 0, z1), self.proj(c1-w1-26, 0, z1)],
                      shade(P['floor'] if band else P['floorDark'], fog))
            self.poly([self.proj(c0-w0-26, 0, z0), self.proj(c0-w0, h0, z0),
                       self.proj(c1-w1, h1, z1), self.proj(c1-w1-26, 0, z1)],
                      shade(P['mesaNear'] if band else (131,56,42), fog))
            self.poly([self.proj(c0+w0+26, 0, z0), self.proj(c1+w1+26, 0, z1),
                       self.proj(c1+w1, h1, z1), self.proj(c0+w0, h0, z0)],
                      shade((160,74,48) if band else P['mesaNear'], fog))
            r1 = c1+math.sin(z1*0.004)*w1*0.45
            r0 = c0+math.sin(z0*0.004)*w0*0.45
            self.poly([self.proj(r0-3.4, 0.15, z0), self.proj(r0+3.4, 0.15, z0),
                       self.proj(r1+3.4, 0.15, z1), self.proj(r1-3.4, 0.15, z1)],
                      shade(P['river'] if band else P['riverLight'], fog))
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
            if ring is nxt:
                for a in (-math.pi/2, math.pi/2):
                    mx, my = px+math.cos(a)*(r+14), py+math.sin(a)*(r+14)
                    d.polygon([(mx, my+(12 if a < 0 else -12)), (mx-10, my), (mx+10, my)], fill=color)

    def plane(self):
        g = self.g
        layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx, cy, s = W/2+g['bank']*60, H*0.74-g.get('pitch', 0)*26, 1.55
        def T(x, y): return (cx+x*s, cy+y*s)
        d.polygon([T(-128,16), T(-18,-6), T(18,-6), T(128,16), T(112,30), T(16,12), T(-16,12), T(-112,30)], fill=P['accent'])
        d.rectangle([T(-128,14), T(128,18)], fill=(255,255,255,64))
        d.ellipse([T(-21,-52), T(21,52)], fill=P['body'])
        d.polygon([T(-4,34), T(0,6), T(6,34), T(52,48), T(46,58), T(0,48), T(-46,58), T(-52,48)], fill=P['accent'])
        d.ellipse([T(-13,-44), T(13,0)], fill=P['dark'])
        d.ellipse([T(-9,-41), T(3,-19)], fill=(142,242,255))
        for fx, fy in [(-7,-12), (1,-12), (-3,-6)]:
            d.rectangle([T(fx,fy), T(fx+3,fy+3)], fill=P['ring'])
        d.ellipse([T(-44,-59), T(44,-45)], fill=(240,240,255,51))
        d.ellipse([T(-6,-58), T(6,-46)], fill=P['accent'])
        d.ellipse([T(-128,16), T(-120,24)], fill=(255,77,77))
        d.ellipse([T(120,16), T(128,24)], fill=(77,255,136))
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
        self.d.rounded_rectangle([x, y, x+w, y+h], 10, fill=(16,12,28,184),
                                 outline=(255,210,62,140), width=2)

    def hud(self):
        g, d = self.g, self.d
        self.panel(22, 22, 218, 132)
        d.text((38, 34), 'INSTRUMENTS', font=font(15), fill=P['ring'])
        hdg = int((math.degrees(math.atan2(centre_x(g['z']+120)-centre_x(g['z']), 120))+360) % 360)
        for i, txt in enumerate([f"ALT {int(g['y']*38):04d} ft", f"SPD {int(g['speed']*2.1):03d} kt",
                                 f"HDG {hdg:03d}°"]):
            d.text((38, 58+i*30), txt, font=font(25), fill=P['hudText'])
        self.panel(W-240, 22, 218, 132)
        d.text((W-224, 34), f"LEVEL {g['level']}   RINGS {g['ringsHit']}/8", font=font(15), fill=P['ring'])
        d.text((W-224, 56), f"{g['score']:06d}", font=font(34), fill=P['hudText'])
        d.text((W-224, 104), 'SCORE', font=font(14, bold=False), fill=(255,233,196,190))
        self.panel(22, H-96, 262, 74)
        for i, (label, frac, col) in enumerate([('HULL', g['hull']/100, (125,255,138) if g['hull'] > 35 else (255,90,90)),
                                                ('THR ', g['throttle'], P['ring'])]):
            y = H-80+i*32
            d.text((38, y), label, font=font(14), fill=P['hudText'])
            d.rounded_rectangle([90, y+2, 238, y+16], 7, fill=(255,255,255,40))
            d.rounded_rectangle([90, y+2, 90+148*min(1, frac), y+16], 7, fill=col)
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

    def overlay(self, title, lines, accent):
        d = self.d
        d.rectangle([0, 0, W, H], fill=(14,8,24,148))
        f = font(92, serif=True); tw = d.textlength(title, font=f)
        d.text((W/2-tw/2, H*0.34-46), title, font=f, fill=accent)
        for i, line in enumerate(lines):
            f2 = font(24, bold=False); tw = d.textlength(line, font=f2)
            d.text((W/2-tw/2, H*0.34+44+i*38), line, font=f2, fill=P['hudText'])

    def vignette(self):
        v = Image.new('L', (W, H), 0)
        vd = ImageDraw.Draw(v)
        vd.ellipse([-W*0.25, -H*0.35, W*1.25, H*1.35], fill=255)
        v = v.filter(ImageFilter.GaussianBlur(120))
        dark = Image.new('RGB', (W, H), (10, 4, 18))
        self.img = Image.composite(self.img, dark, v.point(lambda p: int(p*0.58+107)))
        self.d = ImageDraw.Draw(self.img, 'RGBA')

    def render(self, overlay=None):
        self.sky(); self.mesas(); self.canyon(); self.rings(); self.plane(); self.hud()
        if overlay: self.overlay(*overlay)
        self.vignette()
        return self.img

def base(level=2):
    return dict(level=level, score=2450, hull=82, x=0, y=20, z=0, speed=88,
                throttle=0.62, bank=0, pitch=0, rings=make_rings(level), ringsHit=0, message='')

out = os.path.join(os.path.dirname(__file__), '..', 'screenshots')
os.makedirs(out, exist_ok=True)

g = base(); g['z'] = g['rings'][2]['z']-115; g['x'] = g['rings'][2]['x']-6
g['y'] = g['rings'][2]['y']+2; g['bank'] = 0.35
g['rings'][0]['state'] = g['rings'][1]['state'] = 'hit'; g['ringsHit'] = 2
g['message'] = 'RING +312'
Scene(g).render().save(os.path.join(out, '01-play.png'), optimize=True)

g = base(); g['z'] = 240; g['y'] = 20; g['x'] = centre_x(240)
Scene(g).render(('EMBER RUN', [
    'Courier the last mail run through Ember Canyon at dusk.',
    'Thread every golden ring. Mind the walls. Bring her home.', '',
    'Mouse or WASD / arrows — fly      SHIFT — boost      SPACE — brake',
    'Click or press ENTER to take off'], P['ring'])).save(os.path.join(out, '02-title.png'), optimize=True)

g = base(); g['z'] = g['rings'][4]['z']-210; g['x'] = g['rings'][4]['x']+4
g['y'] = 26; g['speed'] = 128; g['throttle'] = 1; g['bank'] = -0.5; g['ringsHit'] = 4
for i in range(4): g['rings'][i]['state'] = 'hit'
g['message'] = 'BOOST — rings pay more at speed'
Scene(g).render().save(os.path.join(out, '03-boost.png'), optimize=True)

g = base(); g['z'] = g['rings'][7]['z']+200; g['x'] = centre_x(g['z']); g['y'] = 24
g['ringsHit'] = 8; g['score'] = 4980
for r in g['rings']: r['state'] = 'hit'
Scene(g).render(('DELIVERED!', [
    'Score 4980   ·   Hull bonus banked   ·   Level 2 clear',
    'The canyon lights come on behind you.', '',
    'Press ENTER for level 3 — narrower, faster'], P['ringHit'])).save(os.path.join(out, '04-delivered.png'), optimize=True)

for name in sorted(os.listdir(out)):
    print(name, os.path.getsize(os.path.join(out, name)))
