import subprocess

import numpy as np
import soundfile as sf

from sutradhar.render import deliver_master


def _rms_db(path, sr=48000):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(sr), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    return 20 * np.log10(np.sqrt(np.mean(x**2)))


def test_the_film_is_delivered_with_the_master_mix_at_its_own_level(tmp_path):
    sr, secs = 48000, 2.0
    t = np.arange(int(sr * secs)) / sr
    tone = 0.3 * np.sin(2 * np.pi * 440 * t)
    master = tmp_path / "master_mix.wav"
    sf.write(master, np.stack([tone, tone], 1), sr, subtype="PCM_16")
    # a render whose own sound is 6 dB under the master, as a renderer's audio pass can leave it
    mp4 = tmp_path / "film.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=black:s=64x64:d={secs}:r=30", "-i", str(master)]
        + ["-af", "volume=0.5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(mp4)],
        check=True,
    )
    assert abs(_rms_db(mp4) - _rms_db(master)) > 5
    deliver_master(mp4, master)
    assert abs(_rms_db(mp4) - _rms_db(master)) < 0.2
    probe = ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name", "-of", "csv=p=0", str(mp4)]
    streams = subprocess.run(probe, capture_output=True, text=True, check=True).stdout
    assert "h264,video" in streams and "aac,audio" in streams
    assert not (tmp_path / "film.mux.mp4").exists()
