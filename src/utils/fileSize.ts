/**
 * Utility functions for accurate file size formatting
 */

export interface FileSizeResult {
  bytes: number;
  formatted: string;
  unit: string;
  value: number;
}

/**
 * Format bytes to human-readable size with exact precision
 * @param bytes - Number of bytes
 * @param decimals - Number of decimal places (default: 2)
 * @returns FileSizeResult with detailed size information
 */
export const formatFileSize = (
  bytes: number,
  decimals: number = 2
): FileSizeResult => {
  if (bytes === 0) {
    return { bytes: 0, formatted: '0 Bytes', unit: 'Bytes', value: 0 };
  }

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  const unit = sizes[i] || 'Bytes';

  return {
    bytes,
    formatted: `${value.toFixed(decimals)} ${unit}`,
    unit,
    value: parseFloat(value.toFixed(decimals)),
  };
};

/**
 * Format bytes with exact byte count included
 * @param bytes - Number of bytes
 * @returns Formatted string like "1.5 MB (1,572,864 bytes)"
 */
export const formatFileSizeExact = (bytes: number): string => {
  const { formatted } = formatFileSize(bytes);
  const exactBytes = bytes.toLocaleString();
  return `${formatted} (${exactBytes} bytes)`;
};

/**
 * Parse file size string to bytes
 * @param sizeStr - Size string like "1.5 MB", "500 KB"
 * @returns Number of bytes
 */
export const parseFileSize = (sizeStr: string): number => {
  const match = sizeStr.match(/^([\d.]+)\s*(bytes?|kb|mb|gb|tb|pb)?$/i);
  if (!match) return 0;

  const value = parseFloat(match[1] || '0');
  const unit = (match[2] || 'bytes').toLowerCase();

  const multipliers: Record<string, number> = {
    byte: 1,
    bytes: 1,
    kb: 1024,
    mb: 1024 ** 2,
    gb: 1024 ** 3,
    tb: 1024 ** 4,
    pb: 1024 ** 5,
  };

  return Math.round(value * (multipliers[unit] || 1));
};

/**
 * Get blob size with accurate formatting
 */
export const getBlobSize = (blob: Blob): FileSizeResult => {
  return formatFileSize(blob.size);
};

/**
 * Calculate percentage of target size achieved
 */
export const calculateSizeAccuracy = (
  actual: number,
  target: number
): number => {
  if (target === 0) return 0;
  return parseFloat(((actual / target) * 100).toFixed(2));
};
