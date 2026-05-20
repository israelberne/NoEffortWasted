/** 路径编码解码器
 * Claude Code 将项目路径编码为目录名：
 * E:\AIPROJECT\CODE\OfferManager -> E--AIPROJECT-CODE-OfferManager
 */

export function decodeProjectPath(encoded: string): string {
  // E--AIPROJECT-CODE-OfferManager -> E:\AIPROJECT\CODE\OfferManager
  // 盘符后的第一个 -- 替换为 :\，后续 -- 替换为 \
  return encoded
    .replace(/^([A-Z])--/, '$1:\\')
    .replace(/--/g, '\\');
}

export function encodeProjectPath(path: string): string {
  // E:\AIPROJECT\CODE\OfferManager -> E--AIPROJECT-CODE-OfferManager
  return path
    .replace(/^([A-Z]):\\/, '$1--')
    .replace(/\\/g, '--')
    .replace(/\//g, '--');
}
