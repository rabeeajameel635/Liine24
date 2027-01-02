// Higgsfield's cutting table takes sound only from a video, so a song is wrapped in a tiny black picture. An MP3 or AAC is copied as it is. A WAV is turned into AAC by the phone's own encoder, at the highest quality the table needs.
import { AudioSampleSink, AudioSampleSource, BlobSource, BufferTarget, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink, EncodedVideoPacketSource, Input, MP3, MP4, Mp4OutputFormat, Output, QTFF, WAVE, canEncodeAudio } from 'mediabunny';
import { AVCC, KEY } from './black.js';
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function wrap(blob) {
  const input = new Input({ source: new BlobSource(blob), formats: [MP3, MP4, QTFF, WAVE] }), track = await input.getPrimaryAudioTrack().catch(() => null);
  const raw = /^pcm/.test(track?.codec || ''), fine = { codec: 'aac', bitrate: 256e3 };
  if (!track || !raw && !['mp3', 'aac'].includes(track.codec)) throw new Error('kind');
  if (raw && !await canEncodeAudio('aac', { numberOfChannels: track.numberOfChannels, sampleRate: track.sampleRate, bitrate: fine.bitrate })) throw new Error('wav');
  const seconds = await track.computeDuration(), config = await track.getDecoderConfig(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const video = new EncodedVideoPacketSource('avc'), audio = raw ? new AudioSampleSource(fine) : new EncodedAudioPacketSource(track.codec); output.addVideoTrack(video, { frameRate: 1 }); output.addAudioTrack(audio); await output.start();
  const meta = { decoderConfig: { codec: 'avc1.42c00a', codedWidth: 128, codedHeight: 72, description: bytes(AVCC) } }, key = bytes(KEY), sink = new EncodedPacketSink(track);
  const picture = async () => { for (let n = 0; n < Math.ceil(seconds); n++) await video.add(new EncodedPacket(key, 'key', n, 1), n ? undefined : meta); video.close(); };
  const sound = async () => { if (raw) { for await (const s of new AudioSampleSink(track).samples()) { await audio.add(s); s.close(); } return audio.close(); } let first = true, zero = 0; for await (const p of sink.packets()) { if (first) zero = p.timestamp; await audio.add(zero ? p.clone({ timestamp: p.timestamp - zero }) : p, first ? { decoderConfig: config } : undefined); first = false; } audio.close(); };
  await Promise.all([picture(), sound()]); await output.finalize();
  return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), seconds };
}
