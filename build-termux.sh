#!/data/data/com.termux/files/usr/bin/bash
# EnergyHub BD — local debug build. Only a direct invocation requests a build.
set -euo pipefail
cd -- "$(dirname -- "$0")"
fail() { printf 'Error: %s\n' "$*" >&2; exit 1; }

mode=${1:---build}
case "$mode" in
    --check|--setup|--build) ;;
    *) fail "Usage: bash build-termux.sh [--check|--setup|--build]" ;;
esac
(( $# <= 1 )) || fail "Only one option is allowed."
[[ -n ${PREFIX:-} ]] || fail "Run this in Termux."
case "$(pwd -P)" in
    /storage/*|/sdcard/*|/mnt/media_rw/*) fail 'Extract or clone into $HOME, not shared storage.' ;;
esac

install_hint='pkg install -y openjdk-17 aapt2 curl unzip findutils coreutils'
export JAVA_HOME="$PREFIX/lib/jvm/java-17-openjdk"
export PATH="$JAVA_HOME/bin:$PREFIX/bin:$PATH"
[[ -x "$JAVA_HOME/bin/javac" ]] || fail "$install_hint"
for tool in aapt2 curl unzip sha256sum xargs; do
    command -v "$tool" >/dev/null || fail "$install_hint"
done
aapt2_bin=$(command -v aapt2)
"$aapt2_bin" version
"$JAVA_HOME/bin/java" -version
printf '%s  %s\n' cb0da6751c2b753a16ac168bb354870ebb1e162e9083f116729cec9c781156b8 \
    gradle/wrapper/gradle-wrapper.jar | sha256sum -c -

# Preserve an existing SDK. A fresh Termux install uses the private home directory.
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
if [[ -f local.properties ]] && grep -Eq '^[[:space:]]*sdk\.dir[[:space:]]*=' local.properties; then
    sdk_dir=$(sed -n 's/^[[:space:]]*sdk\.dir[[:space:]]*=[[:space:]]*//p' local.properties | tail -n 1)
    [[ "${sdk_dir%/}" == "${ANDROID_HOME%/}" ]] ||
        fail "Set ANDROID_HOME to match sdk.dir in local.properties, then retry."
fi

sdk_ready() {
    [[ -s "$ANDROID_HOME/platforms/android-34/android.jar" &&
       -s "$ANDROID_HOME/build-tools/34.0.0/lib/d8.jar" ]]
}

if [[ $mode == --check ]]; then
    printf 'SDK: %s\n' "$ANDROID_HOME"
    sdk_ready || fail 'SDK 34 or Build Tools 34.0.0 missing. Run bash build-termux.sh --setup'
    printf 'Local prerequisites found. No network access or build requested.\n'
    exit 0
fi

# Install only missing platform packages. sdkmanager asks the user about licenses.
if ! sdk_ready; then
    manager="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
    if [[ ! -f $manager ]]; then
        manager="$ANDROID_HOME/cmdline-tools/12.0/bin/sdkmanager"
    fi
    if [[ ! -f $manager ]]; then
        mkdir -p "$ANDROID_HOME/cmdline-tools"
        dest="$ANDROID_HOME/cmdline-tools/12.0"
        [[ ! -e $dest ]] || fail "Incomplete tools directory: $dest. Check it before retrying."
        tmp=$(mktemp -d "$ANDROID_HOME/.energyhub-tools.XXXXXXXX")
        trap 'rm -rf -- "$tmp"' EXIT
        curl --fail --location --retry 3 --proto '=https' \
            'https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip' \
            -o "$tmp/tools.zip"
        printf '%s  %s\n' 2d2d50857e4eb553af5a6dc3ad507a17adf43d115264b1afc116f95c92e5e258 \
            "$tmp/tools.zip" | sha256sum -c -
        unzip -q "$tmp/tools.zip" -d "$tmp"
        [[ -f "$tmp/cmdline-tools/bin/sdkmanager" ]] || fail 'Missing sdkmanager in the download.'
        mv -T -- "$tmp/cmdline-tools" "$dest"
        rm -rf -- "$tmp"
        trap - EXIT
    fi
    bash "$manager" --sdk_root="$ANDROID_HOME" 'platforms;android-34' 'build-tools;34.0.0'
    sdk_ready || fail 'SDK setup incomplete. Check the license prompt, storage and network.'
fi
if [[ $mode == --setup ]]; then
    printf 'SDK ready. No build requested.\n'
    exit 0
fi

# Android on ARM cannot run the usual Linux x86-64 aapt2 from Maven.
# Limit worker and Kotlin JVM overhead without changing CI or desktop settings.
export GRADLE_OPTS="${GRADLE_OPTS:-} -Dorg.gradle.native=false"
bash ./gradlew --no-daemon --no-watch-fs --max-workers=1 --console=plain \
    '-Dorg.gradle.jvmargs=-Xmx1280m -Dfile.encoding=UTF-8 -Dorg.gradle.native=false' \
    "-Pandroid.aapt2FromMavenOverride=$aapt2_bin" \
    -Pkotlin.compiler.execution.strategy=in-process :app:assembleDebug

apk="$PWD/app/build/outputs/apk/debug/app-debug.apk"
[[ -s $apk ]] || fail "Missing build output: $apk"
printf 'Debug APK: %s\n' "$apk"
downloads="$HOME/storage/downloads"
if [[ -d $downloads && -w $downloads ]]; then
    target="$downloads/EnergyHubBD-v1.0-debug.apk"
    if [[ -e $target ]]; then
        target="$downloads/EnergyHubBD-v1.0-debug-$(date +%Y%m%d-%H%M%S).apk"
    fi
    if [[ ! -e $target ]] && cp -- "$apk" "$target"; then
        printf 'Downloads: %s\n' "$target"
    else
        printf 'Copy failed. Your build is still in the project directory.\n' >&2
    fi
else
    printf 'To copy to Downloads, run termux-setup-storage and then:\n'
    printf 'cp -i %q "$HOME/storage/downloads/EnergyHubBD-v1.0-debug.apk"\n' "$apk"
fi
