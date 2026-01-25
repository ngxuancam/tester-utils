/**
 * Generator utilities for creating sample files
 */
import { LoremIpsum } from 'lorem-ipsum';

import type {
  AudioGenerationOptions,
  ImageFormat,
  ImageGenerationOptions,
  TextGenerationOptions,
} from '../types/toolkit.types';

// Initialize Lorem Ipsum generator
const createLoremGenerator = (
  wordsPerSentence = { min: 4, max: 16 },
  sentencesPerParagraph = { min: 4, max: 8 }
) => {
  return new LoremIpsum({
    wordsPerSentence,
    sentencesPerParagraph,
  });
};

/**
 * Convert hex color to RGB
 */
export const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (result && result[1] && result[2] && result[3]) {
    return {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16),
    };
  }
  return { r: 204, g: 204, b: 204 };
};

/**
 * Generate text content using lorem-ipsum library
 */
export const generateText = (options: TextGenerationOptions): string => {
  const {
    paragraphs,
    format,
    includeHeadings = false,
    includeLists = false,
    wordsPerSentence = { min: 4, max: 16 },
    sentencesPerParagraph = { min: 4, max: 8 },
  } = options;

  const generator = createLoremGenerator(
    wordsPerSentence,
    sentencesPerParagraph
  );
  const paragraphList: string[] = [];

  for (let i = 0; i < paragraphs; i++) {
    paragraphList.push(generator.generateParagraphs(1));
  }

  switch (format) {
    case 'html': {
      let html = '';
      for (let i = 0; i < paragraphList.length; i++) {
        if (includeHeadings && i % 3 === 0) {
          const headingWords = Math.floor(Math.random() * 3) + 2;
          html += `<h2>${generator.generateWords(headingWords)}</h2>\n`;
        }
        html += `<p>${paragraphList[i]}</p>\n`;
        if (includeLists && i % 2 === 1) {
          html += '<ul>\n';
          for (let j = 0; j < 3; j++) {
            html += `  <li>${generator.generateSentences(1)}</li>\n`;
          }
          html += '</ul>\n';
        }
      }
      return html;
    }

    case 'markdown': {
      let md = '';
      for (let i = 0; i < paragraphList.length; i++) {
        if (includeHeadings && i % 3 === 0) {
          const headingWords = Math.floor(Math.random() * 3) + 2;
          md += `## ${generator.generateWords(headingWords)}\n\n`;
        }
        md += `${paragraphList[i]}\n\n`;
        if (includeLists && i % 2 === 1) {
          for (let j = 0; j < 3; j++) {
            md += `- ${generator.generateSentences(1)}\n`;
          }
          md += '\n';
        }
      }
      return md;
    }

    case 'json': {
      const data = paragraphList.map((p, i) => ({
        id: i + 1,
        title: generator.generateWords(Math.floor(Math.random() * 3) + 2),
        content: p,
        createdAt: new Date().toISOString(),
      }));
      return JSON.stringify(data, null, 2);
    }

    default:
      return paragraphList.join('\n\n');
  }
};

/**
 * Generate image canvas by dimensions
 */
export const generateImageByDimensions = (
  width: number,
  height: number,
  backgroundColor: string,
  text?: string
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d')!;

  // Fill background
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, width, height);

  // Add text
  const displayText = text || `${width} × ${height}`;
  const fontSize = Math.min(width, height) / (text ? 10 : 15);
  ctx.font = `${fontSize}px Arial, sans-serif`;
  ctx.fillStyle = '#333333';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayText, width / 2, height / 2);

  return canvas;
};

/**
 * Generate image by target file size
 */
export const generateImageBySize = async (
  targetSizeMB: number,
  format: ImageFormat,
  backgroundColor: string,
  text?: string
): Promise<Blob> => {
  const targetBytes = targetSizeMB * 1024 * 1024;

  // Estimate dimensions based on target size
  const bytesPerPixel =
    format === 'jpeg' ? 0.3 : format === 'webp' ? 0.25 : 1.5;
  let dimension = Math.floor(Math.sqrt(targetBytes / bytesPerPixel));
  dimension = Math.min(dimension, 8192);
  dimension = Math.max(dimension, 100);

  const canvas = document.createElement('canvas');
  canvas.width = dimension;
  canvas.height = dimension;

  const ctx = canvas.getContext('2d')!;

  // Fill background with noise to increase file size
  const rgb = hexToRgb(backgroundColor);
  const imageData = ctx.createImageData(dimension, dimension);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const noise = Math.floor(Math.random() * 30) - 15;
    data[i] = Math.max(0, Math.min(255, rgb.r + noise));
    data[i + 1] = Math.max(0, Math.min(255, rgb.g + noise));
    data[i + 2] = Math.max(0, Math.min(255, rgb.b + noise));
    data[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);

  // Add text
  const displayText = text || `~${targetSizeMB}MB`;
  const fontSize = dimension / 15;
  ctx.font = `${fontSize}px Arial, sans-serif`;
  ctx.fillStyle = '#333333';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayText, dimension / 2, dimension / 2);

  // Convert to blob
  const mimeType =
    format === 'jpeg'
      ? 'image/jpeg'
      : format === 'webp'
        ? 'image/webp'
        : 'image/png';
  const quality = format === 'png' ? undefined : 0.92;

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size < targetBytes) {
          // Pad with additional data if needed
          const padding = new Uint8Array(Math.floor(targetBytes - blob.size));
          resolve(new Blob([blob, padding], { type: mimeType }));
        } else {
          resolve(blob!);
        }
      },
      mimeType,
      quality
    );
  });
};

/**
 * Generate image blob from options
 */
export const generateImage = async (
  options: ImageGenerationOptions
): Promise<Blob> => {
  const {
    mode,
    width = 800,
    height = 600,
    targetSizeMB = 1,
    format,
    backgroundColor,
    text,
  } = options;

  const mimeType =
    format === 'jpeg'
      ? 'image/jpeg'
      : format === 'webp'
        ? 'image/webp'
        : 'image/png';

  if (mode === 'filesize') {
    return generateImageBySize(targetSizeMB, format, backgroundColor, text);
  }

  const canvas = generateImageByDimensions(
    width,
    height,
    backgroundColor,
    text
  );

  return new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (b) => resolve(b!),
      mimeType,
      format === 'png' ? undefined : 0.92
    );
  });
};

/**
 * Generate WAV audio using Web Audio API
 */
export const generateAudio = (options: AudioGenerationOptions): Blob => {
  const { duration, frequency } = options;
  const sampleRate = 44100;
  const numSamples = sampleRate * duration;
  const amplitude = 0.3;

  // WAV header
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * bytesPerSample;
  const fileSize = 44 + dataSize;

  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // Helper to write string
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeString(0, 'RIFF');
  view.setUint32(4, fileSize - 8, true);
  writeString(8, 'WAVE');

  // fmt chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data chunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Generate sine wave samples
  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const sample =
      amplitude * Math.sin((2 * Math.PI * frequency * i) / sampleRate);
    const intSample = Math.max(
      -32768,
      Math.min(32767, Math.floor(sample * 32767))
    );
    view.setInt16(offset, intSample, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
};

/**
 * Get MIME type from format
 */
export const getMimeType = (
  type: 'text' | 'image' | 'audio',
  format: string
): string => {
  switch (type) {
    case 'text':
      if (format === 'html') return 'text/html';
      if (format === 'json') return 'application/json';
      return 'text/plain';
    case 'image':
      if (format === 'jpeg') return 'image/jpeg';
      if (format === 'webp') return 'image/webp';
      return 'image/png';
    case 'audio':
      return 'audio/wav';
    default:
      return 'application/octet-stream';
  }
};

/**
 * Get file extension from format
 */
export const getFileExtension = (
  type: 'text' | 'image' | 'audio',
  format: string
): string => {
  switch (type) {
    case 'text':
      if (format === 'html') return 'html';
      if (format === 'markdown') return 'md';
      if (format === 'json') return 'json';
      return 'txt';
    case 'image':
      return format;
    case 'audio':
      return 'wav';
    default:
      return 'bin';
  }
};

/**
 * Download blob as file
 */
export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Copy text to clipboard
 */
export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/**
 * Generate a corrupt/invalid file for testing
 */
export const generateCorruptFile = (options: {
  targetType: 'image' | 'pdf' | 'json' | 'xml' | 'zip' | 'binary';
  sizeMB: number;
  corruptionLevel: 'light' | 'medium' | 'heavy';
}): Blob => {
  const { targetType, sizeMB, corruptionLevel } = options;
  const sizeBytes = Math.floor(sizeMB * 1024 * 1024);

  // File signatures (magic bytes) for different formats
  const signatures: Record<string, number[]> = {
    image: [0xff, 0xd8, 0xff, 0xe0], // JPEG
    pdf: [0x25, 0x50, 0x44, 0x46], // %PDF
    json: [0x7b, 0x22], // {"
    xml: [0x3c, 0x3f, 0x78, 0x6d, 0x6c], // <?xml
    zip: [0x50, 0x4b, 0x03, 0x04], // PK..
    binary: [0x00, 0x00, 0x00, 0x00],
  };

  const corruptRatio: Record<string, number> = {
    light: 0.1,
    medium: 0.3,
    heavy: 0.7,
  };

  const buffer = new Uint8Array(sizeBytes);

  // Add file signature at the beginning
  const sig: number[] = signatures[targetType] ?? signatures.binary ?? [];
  for (let i = 0; i < sig.length && i < sizeBytes; i++) {
    const byte = sig[i];
    if (byte !== undefined) {
      buffer[i] = byte;
    }
  }

  // Fill rest with semi-random data
  for (let i = sig.length; i < sizeBytes; i++) {
    buffer[i] = Math.floor(Math.random() * 256);
  }

  // Apply corruption based on level
  const numCorruptions = Math.floor(
    sizeBytes * (corruptRatio[corruptionLevel] ?? 0.3)
  );
  for (let i = 0; i < numCorruptions; i++) {
    // Skip the first few bytes (signature area for light corruption)
    const minPos = corruptionLevel === 'light' ? sig.length : 0;
    const pos = minPos + Math.floor(Math.random() * (sizeBytes - minPos));
    buffer[pos] = Math.floor(Math.random() * 256);
  }

  const mimeTypes: Record<string, string> = {
    image: 'image/jpeg',
    pdf: 'application/pdf',
    json: 'application/json',
    xml: 'application/xml',
    zip: 'application/zip',
    binary: 'application/octet-stream',
  };

  return new Blob([buffer], {
    type: mimeTypes[targetType] || 'application/octet-stream',
  });
};

/**
 * Generate a large file for testing
 */
export const generateBigFile = async (options: {
  sizeMB: number;
  contentType: 'random' | 'text' | 'zeros' | 'pattern';
  format: 'bin' | 'txt' | 'dat';
}): Promise<Blob> => {
  const { sizeMB, contentType, format } = options;
  const sizeBytes = Math.floor(sizeMB * 1024 * 1024);
  const chunkSize = 1024 * 1024; // 1MB chunks
  const chunks: ArrayBuffer[] = [];

  for (let offset = 0; offset < sizeBytes; offset += chunkSize) {
    const remainingBytes = Math.min(chunkSize, sizeBytes - offset);
    const chunk = new Uint8Array(remainingBytes);

    switch (contentType) {
      case 'random':
        for (let i = 0; i < remainingBytes; i++) {
          chunk[i] = Math.floor(Math.random() * 256);
        }
        break;
      case 'text': {
        const text =
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ';
        const encoder = new TextEncoder();
        const encoded = encoder.encode(text);
        for (let i = 0; i < remainingBytes; i++) {
          const byte = encoded[i % encoded.length];
          chunk[i] = byte ?? 0;
        }
        break;
      }
      case 'zeros':
        chunk.fill(0);
        break;
      case 'pattern':
        for (let i = 0; i < remainingBytes; i++) {
          chunk[i] = i % 256;
        }
        break;
    }

    chunks.push(chunk.buffer as ArrayBuffer);

    // Allow UI to remain responsive
    if (offset % (chunkSize * 10) === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  const mimeTypes: Record<string, string> = {
    bin: 'application/octet-stream',
    txt: 'text/plain',
    dat: 'application/octet-stream',
  };

  return new Blob(chunks, {
    type: mimeTypes[format] ?? 'application/octet-stream',
  });
};

/**
 * Generate a simple PDF document
 */
export const generatePdf = (options: {
  title: string;
  content: string;
  pageCount: number;
}): Blob => {
  const { title, content, pageCount } = options;

  // Simple PDF structure (PDF 1.4 compatible)
  const objects: string[] = [];

  // Object 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages
  const pageRefs = Array.from(
    { length: pageCount },
    (_, i) => `${i + 4} 0 R`
  ).join(' ');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageRefs}] /Count ${pageCount} >>\nendobj\n`
  );

  // Object 3: Font
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );

  // Generate pages
  let objectIndex = 4;
  for (let page = 0; page < pageCount; page++) {
    const pageContent =
      page === 0
        ? content
        : `Page ${page + 1}\n\n${content.substring(0, 200)}...`;
    const pageTitle = page === 0 ? title : `${title} - Page ${page + 1}`;

    // Escape special characters for PDF
    const escapePdfText = (text: string) =>
      text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

    // Content stream
    const contentLines = pageContent.split('\n').slice(0, 40); // Limit lines per page
    const streamContent =
      `BT\n/F1 16 Tf\n50 750 Td\n(${escapePdfText(pageTitle)}) Tj\n/F1 12 Tf\n0 -30 Td\n` +
      contentLines
        .map(
          (line) => `(${escapePdfText(line.substring(0, 70))}) Tj\n0 -15 Td\n`
        )
        .join('') +
      'ET\n';

    // Content object
    objects.push(
      `${objectIndex} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${objectIndex + 1} 0 R /Resources << /Font << /F1 3 0 R >> >> >>\nendobj\n`
    );
    objectIndex++;

    // Stream object
    objects.push(
      `${objectIndex} 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`
    );
    objectIndex++;
  }

  // Build PDF
  let pdf = '%PDF-1.4\n%âãÏÓ\n';
  const xrefPositions: number[] = [];

  for (const obj of objects) {
    xrefPositions.push(pdf.length);
    pdf += obj;
  }

  // Cross-reference table
  const xrefStart = pdf.length;
  pdf += 'xref\n';
  pdf += `0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (const pos of xrefPositions) {
    pdf += `${pos.toString().padStart(10, '0')} 00000 n \n`;
  }

  // Trailer
  pdf += 'trailer\n';
  pdf += `<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += 'startxref\n';
  pdf += `${xrefStart}\n`;
  pdf += '%%EOF\n';

  return new Blob([pdf], { type: 'application/pdf' });
};
