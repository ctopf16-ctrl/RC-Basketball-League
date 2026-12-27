# Measures and draws what listen.mjs recorded. Loudness is the broadcasting standard (BS.1770): LUFS, where 1 is about the smallest step you notice and 10 sounds twice as loud.
import sys, os, json, numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter, stft, resample_poly
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
cmd, OUT = sys.argv[1:3]; info = json.load(open(f'{OUT}/{cmd}.json')); BANDS = [('sub', 20, 60), ('bass', 60, 200), ('lowmid', 200, 600), ('mid', 600, 2000), ('high', 2000, 6000), ('air', 6000, 16000)]
def load(n):
    sr, x = wavfile.read(f'{OUT}/{n}.wav'); return sr, (x[:, None] if x.ndim == 1 else x).astype(float)
def kw(x, sr):
    def bi(f0, G, Q, hp):
        K = np.tan(np.pi * f0 / sr)
        if hp: a0 = 1 + K / Q + K * K; return [1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
        V = 10 ** (G / 20); Vb = V ** 0.4996667741545416; a0 = 1 + K / Q + K * K; return [(V + Vb * K / Q + K * K) / a0, 2 * (K * K - V) / a0, (V - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    for p in ((1681.97, 3.99984, 0.70718, False), (38.1355, 0, 0.50033, True)): b, a = bi(*p); x = lfilter(b, a, x, axis=0)
    return x
def blocks(x, sr, win=0.4, hop=0.1):
    y = kw(x, sr) ** 2; w, h = int(win * sr), max(1, int(hop * sr)); s = np.concatenate([np.zeros((1, y.shape[1])), np.cumsum(y, 0)]); n = max(1, (len(y) - w) // h + 1); i = np.arange(n) * h; j = np.minimum(i + w, len(y)); e = ((s[j] - s[i]) / w).sum(1) * (2 if x.shape[1] == 1 else 1); return -0.691 + 10 * np.log10(e + 1e-12)
def lufs(x, sr):
    b = blocks(x, sr); b = b[b > -70]
    if not len(b): return -99.
    m = lambda q: 10 * np.log10(np.mean(10 ** (q / 10))); return float(m(b[b > m(b) - 10]))
def loudest(x, sr, win=0.1): return float(blocks(x, sr, win, win / 4).max())
def split(x, sr):
    X = np.abs(np.fft.rfft(x.mean(1))) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr); t = X.sum() + 1e-20; return [100 * X[(f >= a) & (f < b)].sum() / t for _, a, b in BANDS], float((X * f).sum() / t)
def spec(ax, x, sr, title, top=12000):
    f, t, Z = stft(x.mean(1), sr, nperseg=min(1024, len(x)), noverlap=min(1024, len(x)) * 3 // 4); D = 20 * np.log10(np.abs(Z) + 1e-7); ax.pcolormesh(t, f, D, vmin=D.max() - 75, vmax=D.max(), cmap='magma', shading='auto', rasterized=True); ax.set_yscale('symlog', linthresh=200); ax.set_ylim(40, min(top, sr / 2)); ax.set_title(title, fontsize=7); ax.tick_params(labelsize=5)
db = lambda v: 20 * np.log10(v + 1e-9); share = lambda s: ' '.join(f'{b[0]} {v:3.0f}' for b, v in zip(BANDS, s))
if cmd == 'sounds':
    rows, takes = [], {}; print(f"{'sound':<16}{'secs':>6}{'heard':>7}{'loudest':>9}{'centre hz':>10}{'ms':>6}   where its energy is, %")
    for i in info:
        sr, x = load(i['file']); s, c = split(x, sr); e = np.abs(x).max(1); on = np.nonzero(e > 0.03)[0]; heard = on[-1] / sr if len(on) else 0; print(f"{i['name']:<16}{len(x)/sr:6.2f}{heard:7.2f}{loudest(x, sr):9.1f}{c:10.0f}{i['ms']:6.0f}   {share(s)}", end='')
        if ':' in i['name'] and '@' in i['file']:
            want = i['at'] or 440 * 2 ** ((int(i['name'].split(':')[1]) - 69) / 12); y = x.mean(1)[int(0.05 * sr):int(0.05 * sr) + sr]; Y = np.abs(np.fft.rfft(y * np.hanning(len(y)), 2 ** 19)); f = np.fft.rfftfreq(2 ** 19, 1 / sr); m = (f > want * 0.94) & (f < want * 1.06); g = f[m][Y[m].argmax()]; cents = 1200 * np.log2(g / want); print(f"   tuned {cents:+.0f} cents" + (' OUT OF TUNE' if abs(cents) > 12 else ''), end='')
        if i['loop']: j = np.abs(x[0] - x[-1]).max(); k = np.abs(np.diff(x, axis=0)).max(); print('   loop' + (f' CLICKS where it joins ({j:.2f} against {k:.2f})' if j > k * 1.5 + 0.02 else ''), end='')
        print(); rows.append((i['name'], sr, x)); takes.setdefault(i['group'], []).append((sr, x))
    for g, t in takes.items():
        if len(t) > 1 and '@' not in g and ':' not in g:
            def fp(sr, x): f, _, Z = stft(x.mean(1), sr, nperseg=512); b = np.array_split(np.abs(Z).mean(1), 24); v = np.log([q.mean() + 1e-6 for q in b]); return v - v.mean()
            P = [fp(*q) for q in t]; d = [np.sqrt(np.mean((a - b) ** 2)) for n, a in enumerate(P) for b in P[n + 1:]]
            if not any(n[0].startswith(g + ':') for n in rows): print(f'  {g}: {len(t)} takes, {np.mean(d)*8.7:.1f} dB apart on average' + (' (hard to tell apart: aim for 1 to 5)' if np.mean(d) * 8.7 < 0.8 else ''))
    rows = rows[:120]; n = len(rows); w = 8; h = -(-n // w); fig, ax = plt.subplots(h, w, figsize=(w * 2.1, h * 1.5), squeeze=False)
    for a in ax.flat: a.axis('off')
    for (nm, sr, x), a in zip(rows, ax.flat): a.axis('on'); spec(a, x, sr, nm)
elif cmd == 'cues':
    sr, r = load('ref'); R = lufs(r, sr); print(f'the music, medium heat: {R:.1f} LUFS\n{"cue":<20}{"loudest":>8}{"over music":>11}{"peak dB":>8}{"secs":>6}   where its energy is, %'); fig, ax = plt.subplots(-(-len(info) // 8), 8, figsize=(17, 1.5 * -(-len(info) // 8)), squeeze=False)
    for a in ax.flat: a.axis('off')
    for i, a in zip(info, ax.flat):
        if i.get('none'): print(f"{i['name']:<20} silent"); continue
        X = [load(f"{i['file']}.{k}") for k in range(3)]; l = [lufs(x[int(1.2 * sr):], sr) if i.get('long') else loudest(x, sr) for sr, x in X]; pk = max(np.abs(x).max() for _, x in X); x = X[0][1]; on = np.nonzero(np.abs(x).max(1) > 0.004)[0]; s, _ = split(x, sr); print(f"{i['name']:<20}{np.mean(l):8.1f}{np.mean(l)-R:+11.1f}{db(pk):8.1f}{(on[-1]/sr-0.2 if len(on) else 0):6.2f}   {share(s)}"); a.axis('on'); spec(a, x, sr, i['name'])
elif cmd == 'song':
    sr, x = load('song'); s, _ = split(x, sr); print(f"{info['name']}: {lufs(x, sr):.1f} LUFS, loudest moment {loudest(x, sr, 0.4):.1f}, peak {db(np.abs(x).max()):.1f} dB\n  {share(s)}"); L = {}
    for p in info['parts']:
        _, y = load('part ' + p); L[p] = lufs(y, sr); q, c = split(y, sr); print(f"  {p:<12}{L[p]:7.1f} LUFS alone   {share(q)}")
    for (t, n), (u, _) in zip(info['marks'], info['marks'][1:] + [[info['T'], '']]): seg = x[int(t * sr):int(u * sr)]; print(f"  {t:6.1f}s part {n:<8}{lufs(seg, sr):6.1f} LUFS   {share(split(seg, sr)[0])}") if len(seg) > sr else None
    k = 5; fig, ax = plt.subplots(k + 1, 1, figsize=(18, 14)); n = len(x) // k
    for i in range(k): spec(ax[i], x[i * n:(i + 1) * n], sr, f'{i*n/sr:.0f}s to {(i+1)*n/sr:.0f}s', 14000)
    b = blocks(x, sr); ax[k].plot(np.arange(len(b)) * 0.1, b, lw=0.7); ax[k].set_ylim(-50, -5); [ax[k].axvline(t, color='r', lw=0.5) or ax[k].text(t, -8, m, fontsize=7) for t, m in info['marks']]
elif cmd == 'match':
    X = {m: load('match ' + m) for m in ('all', 'music', 'fx')}; sr = X['all'][0]
    for m, (_, x) in X.items(): s, _ = split(x, sr); print(f"{m:<6}{lufs(x, sr):7.1f} LUFS, loudest 0.4s {loudest(x, sr, 0.4):.1f}, peak {db(np.abs(x).max()):.1f} dB, most voices at once {info[m]['most']}   {share(s)}")
    a, b = blocks(X['fx'][1], sr), blocks(X['music'][1], sr); n = min(len(a), len(b)); d = a[:n] - b[:n]; print(f"effects louder than the music {100*np.mean(d > 0):.0f}% of the time, buried (10 dB under) {100*np.mean(d < -10):.0f}%"); print('events:', ' '.join(f'{k} {v}' for k, v in info['all']['seen'].items()))
    fig, ax = plt.subplots(4, 1, figsize=(18, 11)); spec(ax[0], X['all'][1], sr, 'everything', 14000); spec(ax[1], X['music'][1], sr, 'music', 14000); spec(ax[2], X['fx'][1], sr, 'effects', 14000); ax[3].plot(np.arange(n) * 0.1, a[:n], lw=0.7, label='effects'); ax[3].plot(np.arange(n) * 0.1, b[:n], lw=0.7, label='music'); ax[3].set_ylim(-60, -5); ax[3].legend()
fig.tight_layout(); fig.savefig(f'{OUT}/{cmd}.png', dpi=80); print(f'picture: {OUT}/{cmd}.png   recordings beside it')
