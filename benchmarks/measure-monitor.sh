#!/bin/bash
# Measures the CPU share and memory footprint of one running process, from outside it,
# with the same method as Sightglass's own scripts/measure-overhead.sh:
#   - CPU: the change in the process's CPU time (user + system, from ps) divided by the
#     wall time, as a share of one core (1% = one hundredth of one core, averaged).
#   - Memory: the physical footprint from footprint(1), the figure Activity Monitor shows,
#     read every 10 s; the peak and the last reading are kept.
#   - The 1-minute load average at the start and at the end is recorded, because a busy
#     Mac makes every figure noisier.
#
# Usage:
#   benchmarks/measure-monitor.sh --pid <pid> [--seconds 300] [--label <text>]
#   benchmarks/measure-monitor.sh --name <exact process name> [--seconds 300] [--label <text>]
#
# Prints one line of key=value pairs, suitable for appending to a results file.
# It reads only: ps, footprint, sysctl and uptime. It never starts, stops or signals
# the process it measures.
set -euo pipefail

PID=""; NAME=""; SECS=300; LABEL="run"
while [ $# -gt 0 ]; do
    case "$1" in
        --pid) PID="$2"; shift 2 ;;
        --name) NAME="$2"; shift 2 ;;
        --seconds) SECS="$2"; shift 2 ;;
        --label) LABEL="$2"; shift 2 ;;
        -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
        *) echo "unknown option: $1" >&2; exit 64 ;;
    esac
done
if [ -z "$PID" ] && [ -n "$NAME" ]; then
    PID="$(pgrep -x "$NAME" || true)"
    [ "$(printf '%s\n' "$PID" | grep -c .)" -eq 1 ] || { echo "need exactly one process named $NAME (found: ${PID:-none})" >&2; exit 1; }
fi
[ -n "$PID" ] || { echo "give --pid or --name" >&2; exit 64; }
kill -0 "$PID" 2>/dev/null || { echo "no process $PID" >&2; exit 1; }
[ "$SECS" -gt 0 ] 2>/dev/null || { echo "--seconds must be a positive integer" >&2; exit 64; }

cputime() {  # ps TIME as seconds: "M:SS.ss" or "H:MM:SS.ss"
    ps -o time= -p "$PID" | awk -F: '{ if (NF == 3) print $1 * 3600 + $2 * 60 + $3; else print $1 * 60 + $2 }'
}
footprint_mb() {
    footprint -p "$PID" 2>/dev/null | awk '/phys_footprint:/ { v = $2; u = $3; if (u == "KB") v /= 1024; if (u == "GB") v *= 1024; if (u == "B") v /= 1048576; print v; exit }'
}
load1() { sysctl -n vm.loadavg | awk '{ print $2 }'; }

COMMAND="$(ps -o comm= -p "$PID")"
LOAD_START="$(load1)"
START_CPU="$(cputime)"; START=$(date +%s)
PEAK=0; LAST=0
END=$((START + SECS))
while [ "$(date +%s)" -lt "$END" ]; do
    sleep 10
    kill -0 "$PID" 2>/dev/null || { echo "process $PID exited during the run" >&2; exit 1; }
    LAST="$(footprint_mb)"; LAST="${LAST:-0}"
    PEAK="$(echo "$LAST $PEAK" | awk '{ print ($1 > $2) ? $1 : $2 }')"
done
END_CPU="$(cputime)"; ELAPSED=$(( $(date +%s) - START ))
LOAD_END="$(load1)"
CPU_PCT="$(echo "$START_CPU $END_CPU $ELAPSED" | awk '{ printf "%.2f", ($2 - $1) / $3 * 100 }')"
printf 'label=%q pid=%s command=%q start=%s seconds=%s cpu_pct_one_core=%s cpu_time_start=%.2f cpu_time_end=%.2f footprint_peak_mb=%.1f footprint_last_mb=%.1f load1_start=%s load1_end=%s\n' \
    "$LABEL" "$PID" "$COMMAND" "$(date -u -r "$START" +%Y-%m-%dT%H:%M:%SZ)" "$ELAPSED" "$CPU_PCT" "$START_CPU" "$END_CPU" "$PEAK" "$LAST" "$LOAD_START" "$LOAD_END"
