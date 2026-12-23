"""Small helpers shared by the marketing-bot scripts: paths, and finding FFmpeg."""

from __future__ import annotations

import glob
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")


def find_tool(name: str) -> str:
    """Path to ffmpeg or ffprobe: the system one if installed, else the copy that ships with Remotion."""
    system = shutil.which(name)
    if system:
        return system
    exe = name + (".exe" if os.name == "nt" else "")
    bundled = glob.glob(os.path.join(HERE, "node_modules", "@remotion", "compositor-*", exe))
    if bundled:
        return bundled[0]
    sys.exit(f"{name} not found. Install FFmpeg, or run `npm ci` in marketing-bot so Remotion's copy is available.")


def run(cmd: list[str], **kwargs) -> subprocess.CompletedProcess:
    """Runs a command, and stops with its own error output if it fails."""
    done = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", **kwargs)
    if done.returncode != 0:
        tail = (done.stderr or done.stdout or "").strip()[-2000:]
        sys.exit(f"Command failed ({done.returncode}): {' '.join(cmd[:4])} ...\n{tail}")
    return done


def npx() -> str:
    return "npx.cmd" if os.name == "nt" else "npx"
