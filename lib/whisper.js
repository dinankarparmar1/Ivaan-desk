// Local speech-to-text with whisper.cpp. The screen records your voice as a 16 kHz WAV and sends it here.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

function transcribe(cfg, wavBuffer) {
  return new Promise(resolve => {
    if (!cfg.whisperBin || !cfg.whisperModel) return resolve({ ok: false, error: 'Voice input needs WHISPER_BIN and WHISPER_MODEL in .env. You can still type.' });
    if (!fs.existsSync(cfg.whisperBin)) return resolve({ ok: false, error: `whisper not found at ${cfg.whisperBin}` });
    if (!fs.existsSync(cfg.whisperModel)) return resolve({ ok: false, error: `whisper model not found at ${cfg.whisperModel}` });
    const file = path.join(os.tmpdir(), `friday-${Date.now()}.wav`);
    fs.writeFileSync(file, Buffer.from(wavBuffer));
    execFile(cfg.whisperBin, ['-m', cfg.whisperModel, '-f', file, '-nt', '-np', '-l', 'auto'], { timeout: 60000 }, (err, stdout) => {
      try { fs.unlinkSync(file); } catch (e) { /* ignore */ }
      if (err) return resolve({ ok: false, error: 'whisper failed: ' + err.message });
      const text = String(stdout).replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
      resolve(text ? { ok: true, text } : { ok: false, error: 'I did not catch that.' });
    });
  });
}

module.exports = { transcribe };
