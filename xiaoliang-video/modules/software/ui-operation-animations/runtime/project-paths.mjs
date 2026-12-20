export function projectPaths(project) {
  if (!/^\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*(?:\/v\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*)?$/u.test(project ?? '')) {
    throw new Error('请指定项目 ID，Codex 试样还需带上版本目录，例如 20261212-codex-animation/v003-light。');
  }
  const root = new URL(`../projects/${project}/`, import.meta.url);
  return {
    source: new URL('source/', root),
    exports: new URL('exports/', root),
    review: new URL('review/', root),
  };
}
