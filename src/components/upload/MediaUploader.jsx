import { useRef, useState } from 'react';
import { Upload, X, Video, Loader2, PlayCircle, ImagePlus, ChevronLeft, ChevronRight, AlertCircle, Film, Crop, Check, Music } from 'lucide-react';
import { supabase, withTimeoutSafety, isMockMode, invokeFunction } from '../../lib/supabase';
import './MediaUploader.css';
import { notify } from '../common/ConfirmHost';
import tx from '../../lib/tx';

/**
 * Small WebP copy of an image for product lists (cards, search, rails).
 * The original stays untouched for the product page gallery.
 * Returns null when the browser can't encode WebP — lists then use the original.
 */
async function makeThumbnail(source, maxWidth = 720) {
  try {
    const bitmap = await createImageBitmap(source);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', 0.8));
    if (!blob || blob.type !== 'image/webp') return null;
    if (source.size && blob.size >= source.size) return null; // already light: lists use the original
    return new File([blob], 'thumb.webp', { type: 'image/webp' });
  } catch {
    return null;
  }
}

/**
 * Every picture is cropped to 16:10 (the shape of cards and the product page),
 * from the centre, so a shop looks tidy without any work. Already right? Left as is.
 */
async function cropTo1610(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const { width: w, height: h } = bitmap;
    const target = 16 / 10;
    if (Math.abs(w / h - target) < 0.02) { bitmap.close?.(); return { file, cropped: false }; }
    let cw = w, ch = h;
    if (w / h > target) cw = Math.round(h * target); else ch = Math.round(w / target);
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    canvas.getContext('2d').drawImage(bitmap, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
    bitmap.close?.();
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((res) => canvas.toBlob(res, type, 0.92));
    if (!blob) return { file, cropped: false };
    return { file: new File([blob], file.name.replace(/\.\w+$/, type === 'image/png' ? '.png' : '.jpg'), { type }), cropped: true };
  } catch {
    return { file, cropped: false };
  }
}

/* Pick the cover of a video: scrub to the right moment, keep that frame (cropped to 16:10). */
function FramePicker({ src, onPick, onClose }) {
  const vid = useRef(null);
  const [dur, setDur] = useState(0);
  const [t, setT] = useState(0);
  const [busy, setBusy] = useState(false);
  const grab = async () => {
    const v = vid.current;
    if (!v) return;
    setBusy(true);
    try {
      const w = v.videoWidth, h = v.videoHeight;
      let cw = w, ch = h;
      if (w / h > 1.6) cw = Math.round(h * 1.6); else ch = Math.round(w / 1.6);
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = ch;
      canvas.getContext('2d').drawImage(v, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.9));
      if (!blob) throw new Error('no frame');
      await onPick(new File([blob], 'cover.jpg', { type: 'image/jpeg' }));
    } catch {
      notify(tx('This video can’t be read here. Upload a picture as the cover instead.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fpick" role="dialog" aria-modal="true" aria-label={tx('Pick a cover from the video')}>
      <div className="fpick-scrim" onClick={onClose} />
      <div className="fpick-panel">
        <div className="fpick-h">
          <b>{tx('Pick a cover from the video')}</b>
          <button type="button" onClick={onClose} aria-label={tx('Close')}><X size={16} /></button>
        </div>
        <div className="fpick-stage">
          <video
            ref={vid}
            src={src}
            crossOrigin="anonymous"
            muted
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => { setDur(e.currentTarget.duration || 0); e.currentTarget.currentTime = Math.min(0.1, (e.currentTarget.duration || 1) / 2); }}
          />
        </div>
        <input
          type="range"
          min="0"
          max={dur || 1}
          step="0.04"
          value={t}
          onChange={(e) => { const v = Number(e.target.value); setT(v); if (vid.current) vid.current.currentTime = v; }}
          aria-label={tx('Moment of the video')}
        />
        <p className="fpick-note">{tx('Slide to the moment that shows your product best. It is cropped to 16:10, like every card.')}</p>
        <div className="fpick-f">
          <button type="button" className="btn btn-outline" onClick={onClose}>{tx('Cancel')}</button>
          <button type="button" className="btn btn-primary" onClick={grab} disabled={busy || !dur}>
            {busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{tx('Use this frame')}
          </button>
        </div>
      </div>
    </div>
  );
}

const AUDIO_TYPES = ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/mp4'];

/** A product needs a picture for its card: an image, or a video with its cover. */
// eslint-disable-next-line react-refresh/only-export-components
export const isCover = (m) => !m.isUploading && !!m.url && (m.type === 'image' || (m.type === 'video' && !!m.posterUrl));

export default function MediaUploader({ mediaItems, setMediaItems, maxImages = 10, maxVideos = 5 }) {
  const fileInputRef = useRef(null);
  const posterInputRef = useRef(null);
  const [activeVideoIdForPoster, setActiveVideoIdForPoster] = useState(null);
  const [framePick, setFramePick] = useState(null); // the video item whose cover is being picked
  const [croppedSome, setCroppedSome] = useState(false);

  const extractVideoFrame = (file) => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      
      const url = URL.createObjectURL(file);
      video.src = url;

      video.addEventListener('loadedmetadata', () => {
        // Seek to 0.1 seconds to avoid black frame on start
        video.currentTime = Math.min(0.1, video.duration / 2 || 0);
      });

      video.addEventListener('seeked', () => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (blob) {
            blob.name = `poster_${file.name}.jpg`;
            resolve(blob);
          } else {
            reject(new Error('Failed to generate poster blob'));
          }
        }, 'image/jpeg', 0.8);
      });

      video.addEventListener('error', (e) => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load video for frame extraction'));
      });
    });
  };

  const uploadToR2 = async (file, folder, onProgress) => {
    let safeType = file.type || (folder === 'product-videos' ? 'video/mp4' : 'image/jpeg');
    if (folder === 'product-images' && !['image/jpeg', 'image/png', 'image/webp'].includes(safeType)) {
      safeType = 'image/jpeg';
    }
    if (folder === 'product-videos' && !['video/mp4', 'video/webm'].includes(safeType)) {
      safeType = 'video/mp4';
    }
    if (folder === 'product-audio' && !AUDIO_TYPES.includes(safeType)) {
      safeType = 'audio/mpeg';
    }

    if (isMockMode) {
      if (onProgress) {
        onProgress(30);
        await new Promise(r => setTimeout(r, 400));
        onProgress(70);
        await new Promise(r => setTimeout(r, 400));
        onProgress(100);
      } else {
        await new Promise(r => setTimeout(r, 800));
      }
      return URL.createObjectURL(file);
    }

    try {
      const data = await invokeFunction('generate-upload-url', {
        folder, 
        filename: file.name || 'upload', 
        contentType: safeType,
        fileSize: file.size
      });

      const { uploadUrl, publicUrl } = data;

      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl, true);
        xhr.setRequestHeader('Content-Type', safeType);
        
        if (onProgress) {
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const percent = Math.round((event.loaded / event.total) * 100);
              onProgress(percent);
            }
          };
        }

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`S3 Upload failed with status ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error('Network error during upload'));
        xhr.send(file);
      });

      return publicUrl;
    } catch (err) {
      // Never fall back to a local blob: URL here — it would be saved on the
      // product and nobody else could see the picture.
      console.error('Media upload failed:', err);
      throw new Error('Upload failed. Check your connection and try again.');
    }
  };

  const processUploads = async (files) => {
    for (const original of files) {
      let file = original;
      if (file.type.startsWith('image/')) {
        const res = await cropTo1610(file);
        file = res.file;
        if (res.cropped) setCroppedSome(true);
      }
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      const isAudio = file.type.startsWith('audio/');

      if (!isVideo && !isImage && !isAudio) continue;
      if (isAudio && file.size > 20 * 1024 * 1024) {
        notify(`${file.name} is larger than 20MB.`);
        continue;
      }

      if (isVideo && file.size > 100 * 1024 * 1024) {
        notify(`${file.name} is larger than 100MB.`);
        continue;
      }
      if (isImage && file.size > 15 * 1024 * 1024) {
        notify(`${file.name} is larger than 15MB.`);
        continue;
      }

      const id = Date.now().toString() + Math.random().toString(36).substring(2, 9);
      
      const newItem = {
        id,
        type: isVideo ? 'video' : isAudio ? 'audio' : 'image',
        url: '',
        posterUrl: '',
        isUploading: true,
        progress: 0,
        error: '',
        previewUrl: URL.createObjectURL(file)
      };

      setMediaItems(prev => [...prev, newItem]);

      try {
        let posterUrl = '';
        let thumbUrl = '';
        
        if (isVideo) {
          // Extract and upload poster first
          try {
            const posterBlob = await extractVideoFrame(file);
            posterUrl = await uploadToR2(posterBlob, 'product-images');
            const thumb = await makeThumbnail(posterBlob);
            if (thumb) thumbUrl = await uploadToR2(thumb, 'product-images');
          } catch (posterErr) {
            console.error("Poster extraction failed:", posterErr);
            // Non-fatal, just no poster
          }
        } else if (isImage) {
          // Light copy for lists — non-fatal if it fails
          try {
            const thumb = await makeThumbnail(file);
            if (thumb) thumbUrl = await uploadToR2(thumb, 'product-images');
          } catch (thumbErr) {
            console.warn('Thumbnail generation failed:', thumbErr);
          }
        }

        // Upload main file
        const url = await uploadToR2(file, isVideo ? 'product-videos' : isAudio ? 'product-audio' : 'product-images', (progress) => {
          setMediaItems(prev => prev.map(item => item.id === id ? { ...item, progress } : item));
        });

        setMediaItems(prev => prev.map(item => 
          item.id === id ? { ...item, url, posterUrl, thumbUrl, isUploading: false } : item
        ));
      } catch (err) {
        console.error("Upload error:", err);
        setMediaItems(prev => prev.map(item => 
          item.id === id ? { ...item, isUploading: false, error: err.message } : item
        ));
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files?.length) {
      processUploads(Array.from(e.target.files));
    }
    e.target.value = '';
  };

  const handleRemove = (id) => {
    setMediaItems(prev => {
      const item = prev.find(i => i.id === id);
      if (item && item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return prev.filter(i => i.id !== id);
    });
  };

  const moveItem = (index, direction) => {
    setMediaItems(prev => {
      const newItems = [...prev];
      if (direction === -1 && index > 0) {
        [newItems[index], newItems[index - 1]] = [newItems[index - 1], newItems[index]];
      } else if (direction === 1 && index < newItems.length - 1) {
        [newItems[index], newItems[index + 1]] = [newItems[index + 1], newItems[index]];
      }
      return newItems;
    });
  };

  const handlePosterUpload = async (e, picked) => {
    const file = picked ? picked.file : e.target.files?.[0];
    const videoId = picked ? picked.id : activeVideoIdForPoster;
    setActiveVideoIdForPoster(null);
    if (posterInputRef.current) posterInputRef.current.value = '';

    if (!file || !videoId) return;

    if (file.size > 15 * 1024 * 1024) {
      notify("Poster image must be less than 15MB.");
      return;
    }

    setMediaItems(prev => prev.map(item => 
      item.id === videoId ? { ...item, isUploading: true, progress: 0 } : item
    ));

    try {
      const posterUrl = await uploadToR2(file, 'product-images', (progress) => {
        setMediaItems(prev => prev.map(item => item.id === videoId ? { ...item, progress } : item));
      });
      let thumbUrl = '';
      try {
        const thumb = await makeThumbnail(file);
        if (thumb) thumbUrl = await uploadToR2(thumb, 'product-images');
      } catch { /* lists fall back to the poster */ }
      setMediaItems(prev => prev.map(item => 
        item.id === videoId ? { ...item, posterUrl, thumbUrl, isUploading: false } : item
      ));
    } catch (err) {
      console.error("Custom poster upload error:", err);
      notify("Failed to upload custom poster");
      setMediaItems(prev => prev.map(item => 
        item.id === videoId ? { ...item, isUploading: false } : item
      ));
    }
  };

  return (
    <div className="media-uploader-container">
      <input 
        type="file" 
        multiple 
        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/mpeg,audio/wav,audio/ogg" 
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
      />
      <input 
        type="file" 
        accept="image/jpeg,image/png,image/webp" 
        ref={posterInputRef}
        onChange={handlePosterUpload}
        className="hidden"
      />

      <div className="media-uploader-grid">
        {mediaItems.map((item, index) => (
          <div key={item.id} className={`media-item-card ${item.error ? 'has-error' : ''}`}>
            
            <div className="media-item-preview">
              {item.type === 'video' ? (
                <>
                  <div className="media-item-video-badge"><Video size={14}/></div>
                  {item.posterUrl ? (
                    <img src={item.posterUrl} alt={tx('Video Poster')} />
                  ) : item.previewUrl ? (
                    <video src={item.previewUrl} muted />
                  ) : (
                    <div className="media-item-fallback"><PlayCircle size={24}/></div>
                  )}
                  {!item.isUploading && (item.previewUrl || item.url) && (
                    <button
                      type="button"
                      className="media-item-change-poster media-item-frame"
                      onClick={() => setFramePick(item)}
                      title={tx('Pick a cover from the video')}
                    >
                      <Film size={16} />
                    </button>
                  )}
                  {!item.isUploading && (
                    <button 
                      type="button"
                      className="media-item-change-poster"
                      onClick={() => {
                        setActiveVideoIdForPoster(item.id);
                        posterInputRef.current?.click();
                      }}
                      title={tx('Upload custom poster')}
                    >
                      <ImagePlus size={16} />
                    </button>
                  )}
                </>
              ) : item.type === 'audio' ? (
                <div className="media-item-fallback media-item-audio"><Music size={24} /><span>{tx('Sound preview')}</span></div>
              ) : (
                <img src={item.previewUrl || item.url} alt={tx('Media')} />
              )}
              
              {item.isUploading && (
                <div className="media-item-uploading-overlay">
                  <Loader2 className="spin text-white mb-2" size={24} />
                  <div className="media-item-progress-bar">
                    <div className="media-item-progress-fill" style={{ width: `${item.progress}%` }}></div>
                  </div>
                  <span className="text-white text-xs font-medium">{item.progress}%</span>
                </div>
              )}
            </div>

            <div className="media-item-actions">
              <button 
                type="button"
                className="media-action-btn"
                onClick={() => moveItem(index, -1)}
                disabled={index === 0}
              >
                <ChevronLeft size={16} />
              </button>
              <button 
                type="button"
                className="media-action-btn danger"
                onClick={() => handleRemove(item.id)}
              >
                <X size={16} />
              </button>
              <button 
                type="button"
                className="media-action-btn"
                onClick={() => moveItem(index, 1)}
                disabled={index === mediaItems.length - 1}
              >
                <ChevronRight size={16} />
              </button>
            </div>
            
            {item.error && (
              <div className="media-item-error" title={item.error}>
                <AlertCircle size={14} /> Failed
              </div>
            )}
          </div>
        ))}

        <div className="media-uploader-dropzone" onClick={() => fileInputRef.current?.click()}>
          <div className="media-uploader-dropzone-icon">
            <Upload size={24} />
          </div>
          <p className="media-uploader-dropzone-title">{tx('Add images, videos or a sound')}</p>
          <p className="media-uploader-dropzone-sub">{tx('JPEG, PNG, MP4, MP3, WAV')}</p>
        </div>
      </div>

      {!mediaItems.some(isCover) && (
        <div className="media-cover-guide">
          <img src="/demo/p5.webp" alt={tx('Example of a good cover')} loading="lazy" />
          <div>
            <b>{tx('A cover picture is required')}</b>
            <p>{tx('It is the first thing buyers see on your card. Show the result of your pack, with its name easy to read. Landscape 16:10, 1920 × 1200 px is ideal.')}</p>
          </div>
        </div>
      )}

      <div className="media-uploader-tips">
        <p><Crop size={14} /> {tx('Pictures are cropped to 16:10 from the centre, so your product looks the same on every card.')}{croppedSome ? ` ${tx('Done for the ones you added.')}` : ''}</p>
        {!mediaItems.some((m) => m.type === 'video') && (
          <p className="media-uploader-tip-video"><Video size={14} /> {tx('Add a short preview video: it plays when buyers hover your card, and it is the first thing they see on your page.')}</p>
        )}
      </div>

      {framePick && (
        <FramePicker
          src={framePick.previewUrl || framePick.url}
          onClose={() => setFramePick(null)}
          onPick={async (file) => { const id = framePick.id; setFramePick(null); await handlePosterUpload(null, { file, id }); }}
        />
      )}
    </div>
  );
}
