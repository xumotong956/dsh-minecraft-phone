#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Import a Modrinth .mrpack as a Prism/Ely Forge instance (downloads 100s of mods).
Usage: import_mrpack.py <pack.mrpack> <instance-id> [--java /path/to/java]
Requires the same MC_PHONE_DATA / MC_PHONE_USER env as mcctl. Mods are downloaded
from the URLs in modrinth.index.json; client-overrides/overrides are extracted.
The instance gets a Forge component in mmc-pack.json; the launcher installs Forge
on first launch. No account setup is done here.
"""
import argparse, hashlib, json, os, re, shutil, sys, threading, time, urllib.request, zipfile, concurrent.futures
HOME = os.environ.get('MC_PHONE_HOME', '/home/mc')
DATA = os.environ.get('MC_PHONE_DATA', os.path.join(HOME, 'prismdata'))
def sha1(path):
    h = hashlib.sha1()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pack'); ap.add_argument('instance'); ap.add_argument('--java', default='/usr/lib/jvm/java-17-openjdk-arm64/bin/java')
    a = ap.parse_args()
    z = zipfile.ZipFile(a.pack); idx = json.loads(z.read('modrinth.index.json'))
    inst = os.path.join(DATA, 'instances', a.instance); mc = os.path.join(inst, 'minecraft')
    os.makedirs(mc, exist_ok=True)
    deps = idx.get('dependencies', {}); mcver = deps.get('minecraft', '1.20.1')
    comps = [{'important': True, 'uid': 'net.minecraft', 'version': mcver}]
    if deps.get('forge'): comps.append({'uid': 'net.minecraftforge', 'version': deps['forge']})
    elif deps.get('neoforge'): comps.append({'uid': 'net.neoforged', 'version': deps['neoforge']})
    elif deps.get('fabric-loader'): comps += [{'uid': 'net.fabricmc.fabric-loader', 'version': deps['fabric-loader']}]
    json.dump({'components': comps, 'formatVersion': 1}, open(os.path.join(inst, 'mmc-pack.json'), 'w'), indent=1)
    cfg = f"[General]\nConfigVersion=1.3\nInstanceType=OneSix\nname={idx.get('name', a.instance)}\nOverrideMemory=true\nMinMem=512\nMaxMem=2304\nOverrideJava=true\nOverrideJavaLocation=true\nJavaPath={a.java}\nAutomaticJava=false\n"
    open(os.path.join(inst, 'instance.cfg'), 'w').write(cfg)
    for prefix in ('overrides/', 'client-overrides/'):
        for n in z.namelist():
            if n.startswith(prefix) and not n.endswith('/'):
                rel = n[len(prefix):]; dst = os.path.join(mc, rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
                with open(dst, 'wb') as f: f.write(z.read(n))
    files = idx.get('files', [])
    done = {'ok': 0, 'skip': 0, 'fail': 0}; lock = threading.Lock()
    def fetch(item):
        path = os.path.join(mc, item['path']); os.makedirs(os.path.dirname(path), exist_ok=True)
        want = item['hashes']['sha1']
        if os.path.exists(path) and sha1(path) == want:
            with lock: done['skip'] += 1
            return
        tmp = path + '.part'
        for url in item.get('downloads', []):
            try:
                url = url.replace(' ', '%20')
                req = urllib.request.Request(url, headers={'User-Agent': 'dsh-minecraft-phone/0.1'})
                with urllib.request.urlopen(req, timeout=60) as r, open(tmp, 'wb') as f:
                    for b in iter(lambda: r.read(1 << 20), b''): f.write(b)
                if sha1(tmp) == want:
                    os.replace(tmp, path)
                    with lock: done['ok'] += 1
                    return
            except Exception as e:
                print('retry', item['path'], str(e)[:80], flush=True)
            try: os.remove(tmp)
            except Exception: pass
        with lock: done['fail'] += 1
        print('FAIL', item['path'], flush=True)
    t0 = time.time()
    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as ex:
        list(ex.map(fetch, files))
    print(json.dumps({'ok': done['fail'] == 0, 'files': len(files), **done, 'seconds': round(time.time() - t0), 'instance': inst}, ensure_ascii=False))
    if done['fail']: sys.exit(1)
if __name__ == '__main__': main()
