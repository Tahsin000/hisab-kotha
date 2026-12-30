"""Downloads what the cover scene needs: CC0 models, wood and light from Poly Haven, and two OFL fonts."""
import json
import os
import sys
import urllib.request

work = sys.argv[1]


def read(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(request).read()


def save(url, path):
    path = os.path.join(work, path)
    if os.path.exists(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = read(url)
    with open(path, "wb") as f:
        f.write(data)


def files(asset):
    return json.loads(read(f"https://api.polyhaven.com/files/{asset}"))


pens = files("stationery_supplies")["gltf"]["2k"]["gltf"]
save(pens["url"], "assets/stationery_supplies/stationery_supplies.gltf")
for name, item in pens["include"].items():
    save(item["url"], f"assets/stationery_supplies/{name}")
wood = files("wood_table")
for name in ("Diffuse", "Rough", "nor_gl"):
    save(wood[name]["4k"]["jpg"]["url"], f"assets/wood_table/{name}.jpg")
save(files("kiara_interior")["hdri"]["2k"]["hdr"]["url"], "assets/hdri/room.hdr")
fonts = "https://github.com/google/fonts/raw/main/ofl"
save(f"{fonts}/alkatra/Alkatra%5Bwght%5D.ttf", "fonts/alkatra.ttf")
save(f"{fonts}/atma/Atma-Medium.ttf", "fonts/atma.ttf")
