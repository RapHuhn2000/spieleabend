"""Baut tv.apk. Braucht JAVA_HOME, ANDROID_HOME und SPIELEABEND_KEY (Ordner mit dem Signaturschlüssel)."""
import glob
import os
import shutil
import subprocess
import tempfile
import zipfile

here = os.path.dirname(os.path.abspath(__file__))
java = os.path.join(os.environ['JAVA_HOME'], 'bin')
sdk = os.environ['ANDROID_HOME']
tools = os.path.join(sdk, 'build-tools', '35.0.0')
platform = os.path.join(sdk, 'platforms', 'android-34', 'android.jar')
key = os.environ['SPIELEABEND_KEY']
os.environ['PATH'] = java + os.pathsep + os.environ['PATH']


def run(*args):
    subprocess.run(args, check=True)


with tempfile.TemporaryDirectory() as work:
    res, base, classes = (os.path.join(work, n) for n in ('res.zip', 'base.apk', 'classes'))
    run(os.path.join(tools, 'aapt2'), 'compile', '--dir', os.path.join(here, 'res'), '-o', res)
    run(os.path.join(tools, 'aapt2'), 'link', '-o', base, '-I', platform, res,
        '--manifest', os.path.join(here, 'AndroidManifest.xml'),
        '--min-sdk-version', '22', '--target-sdk-version', '34', '--version-code', '2', '--version-name', '1.1')
    sources = glob.glob(os.path.join(here, 'src', '**', '*.java'), recursive=True)
    run(os.path.join(java, 'javac'), '-encoding', 'utf-8', '--release', '8', '-classpath', platform, '-d', classes, *sources)
    built = glob.glob(os.path.join(classes, '**', '*.class'), recursive=True)
    run(os.path.join(java, 'java'), '-cp', os.path.join(tools, 'lib', 'd8.jar'), 'com.android.tools.r8.D8',
        '--release', '--min-api', '22', '--lib', platform, '--output', work, *built)
    with zipfile.ZipFile(base, 'a', zipfile.ZIP_DEFLATED) as apk:
        apk.write(os.path.join(work, 'classes.dex'), 'classes.dex')
    aligned = os.path.join(work, 'aligned.apk')
    run(os.path.join(tools, 'zipalign'), '-f', '4', base, aligned)
    out = os.path.join(here, '..', 'tv.apk')
    run(os.path.join(java, 'java'), '-jar', os.path.join(tools, 'lib', 'apksigner.jar'), 'sign',
        '--ks', os.path.join(key, 'spieleabend.keystore'), '--ks-pass', 'file:' + os.path.join(key, 'passwort.txt'),
        '--v4-signing-enabled', 'false', '--out', out, aligned)
    run(os.path.join(java, 'java'), '-jar', os.path.join(tools, 'lib', 'apksigner.jar'), 'verify', '--print-certs', out)
