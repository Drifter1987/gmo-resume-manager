export function splitLines(text: string | null | undefined): string[] {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function splitList(text: string | null | undefined): string[] {
  return String(text || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function dateRange(item: { start?: string; end?: string; current?: boolean }): string {
  const start = String(item.start || '').trim();
  const end = item.current ? 'Present' : String(item.end || '').trim();
  if (start && end) return start + ' — ' + end;
  return start || end;
}

export function slugify(text: string | null | undefined): string {
  const slug = String(text || 'resume')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'resume';
}

/** Replace characters the PDF base-14 fonts and strict XML readers dislike. */
export function ascii(value: string | null | undefined): string {
  return String(value == null ? '' : value)
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

/** Text for the PDF base-14 fonts: Latin-1 only (umlauts and accents stay), anything else becomes "?". */
export function pdfText(value: string | null | undefined): string {
  return String(value == null ? '' : value)
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u20AC/g, 'EUR')
    .replace(/[\u00A0\u2007\u202F]/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[^\u0000-\u00FF]/g, '?');
}

export function escXml(value: string | null | undefined): string {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&apos;';
    }
  });
}

export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function fromBase64(value: string): string {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export type SaveResult = 'downloaded' | 'opened' | 'cancelled';

export type ShareResult = 'shared' | 'unsupported' | 'cancelled';

interface WritableFile {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
}

interface FilePickerHandle {
  createWritable(): Promise<WritableFile>;
}

/**
 * Get a file out of the app.
 * Desktop browsers get a real save dialog (or a download link inside a hidden frame).
 * iOS cannot download blob files from a page, so the caller shows the system share
 * sheet first and falls back to this: the file in an in-app sheet with a Save to
 * Files link, a copy action and a Share button that can retry.
 */
export async function saveBlob(blob: Blob, filename: string): Promise<SaveResult> {
  const dot = filename.lastIndexOf('.');
  const extension = dot === -1 ? '.txt' : filename.slice(dot);
  const type = blob.type || 'application/octet-stream';

  /* Chrome and Edge open a save dialog with the file's real name and folder.
     Only the user dismissing it ends the export: a picker that refuses for any
     other reason — an embedded webview, a lost gesture, a browser with no dialog
     behind it — falls through to the download below. */
  const picker = (window as unknown as { showSaveFilePicker?: (options: unknown) => Promise<FilePickerHandle> })
    .showSaveFilePicker;

  if (typeof picker === 'function') {
    try {
      const handle = await picker({
        suggestedName: filename,
        types: [{ description: 'Export', accept: { [type]: [extension] } }]
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return 'downloaded';
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }

  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document);
  if (isIos) return 'opened';

  const url = URL.createObjectURL(blob);
  const frame = document.createElement('iframe');
  frame.style.display = 'none';
  frame.setAttribute('aria-hidden', 'true');
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc || !doc.body) {
    frame.remove();
    return 'opened';
  }

  const link = doc.createElement('a');
  link.href = url;
  link.download = filename;
  doc.body.appendChild(link);
  link.click();

  setTimeout(() => {
    URL.revokeObjectURL(url);
    if (frame.parentNode) frame.parentNode.removeChild(frame);
  }, 60000);

  return 'downloaded';
}


/**
 * Opens the system share sheet with the given files. On iOS that is the same sheet
 * that offers "Save Image", "Save to Files", WhatsApp, Mail and the rest.
 */
export async function shareFiles(files: File[], title?: string): Promise<ShareResult> {
  const nav = navigator as Navigator & {
    canShare?: (data?: { files?: File[] }) => boolean;
    share?: (data: { files?: File[]; title?: string }) => Promise<void>;
  };

  if (!nav.share) return 'unsupported';

  let shareable = true;
  if (nav.canShare) {
    try {
      shareable = nav.canShare({ files });
    } catch (error) {
      shareable = false;
    }
  }
  if (!shareable) return 'unsupported';

  try {
    await nav.share({ files, title });
    return 'shared';
  } catch (error) {
    if ((error as DOMException)?.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}
