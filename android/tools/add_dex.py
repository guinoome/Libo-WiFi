"""Write a new APK = aapt2's APK + classes.dex. Each entry keeps its compression
(resources.arsc must stay stored), and every header is written fresh so they match."""
import sys
import zipfile

src, dex, dst = sys.argv[1:4]
with zipfile.ZipFile(src) as zi, zipfile.ZipFile(dst, "w") as zo:
    for info in zi.infolist():
        out = zipfile.ZipInfo(info.filename, date_time=info.date_time)
        out.compress_type = info.compress_type
        zo.writestr(out, zi.read(info))
    zo.write(dex, "classes.dex", compress_type=zipfile.ZIP_DEFLATED)
