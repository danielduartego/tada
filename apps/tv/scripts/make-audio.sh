#!/usr/bin/env bash
# Regenerates the TV's built-in audio clips (macOS only): spoken prompts with `say`
# and a synthesized cheer chime, converted to AAC .m4a with `afconvert`.
#   bash apps/tv/scripts/make-audio.sh        (everything)
#   bash apps/tv/scripts/make-audio.sh game   (only the Team Quest clips)
set -euo pipefail

OUT="$(cd "$(dirname "$0")/.." && pwd)/src/assets/audio"
VOICE="${VOICE:-Samantha}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

speak() { # name text
  local tmp="$TMP/${1//\//-}.aiff"
  say -v "$VOICE" -r 175 -o "$tmp" "$2"
  afconvert -f m4af -d aac -b 64000 "$tmp" "$OUT/$1.m4a"
  echo "  $1.m4a  \"$2\""
}

# Team Quest: every GAME_VOICE_LINES entry (text from @tada/shared) into game/<key>.m4a.
# Only these with `bash make-audio.sh game`.
mkdir -p "$OUT/game"
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
while IFS=$'\t' read -r key text; do
  [ -n "$key" ] && speak "game/$key" "$text"
done < <(cd "$ROOT" && npx tsx apps/tv/scripts/game-clips.ts)
[ "${1:-}" = game ] && exit 0

# Task prompts, by task icon key (played when a tile gets focus).
speak prompt-potty "Time to go potty!"
speak prompt-dress "Let's get dressed!"
speak prompt-breakfast "Breakfast time!"
speak prompt-teeth "Time to brush your teeth!"
# Praise and the morning's milestones.
speak great-job "Great job!"
speak all-done "All done! Cartoon time!"
speak warn-10 "Ten minutes until we leave"
speak warn-5 "Five minutes until we leave"
speak warn-1 "One minute until we leave"
speak time-to-go "Time to go!"


# Cheer: a bright rising C-E-G-C arpeggio with a soft decay (pure synthesis, no samples).
python3 - "$TMP/cheer.wav" <<'PY'
import math, struct, sys, wave
rate = 44100
notes = [(523.25, 0.00), (659.25, 0.09), (783.99, 0.18), (1046.5, 0.27)]
length = 0.95
samples = [0.0] * int(rate * length)
for freq, start in notes:
    s0 = int(start * rate)
    for i in range(s0, len(samples)):
        t = (i - s0) / rate
        env = min(1.0, t / 0.008) * math.exp(-t * 5.5)
        tone = math.sin(2 * math.pi * freq * t) + 0.35 * math.sin(4 * math.pi * freq * t)
        samples[i] += 0.22 * env * tone
with wave.open(sys.argv[1], 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
    w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x)) * 32000)) for x in samples))
PY
afconvert -f m4af -d aac -b 64000 "$TMP/cheer.wav" "$OUT/cheer.m4a"
echo "  cheer.m4a  (synthesized)"
