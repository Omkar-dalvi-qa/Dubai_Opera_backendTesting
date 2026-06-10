export interface UpdateManifestResponse {
  latestVersion: string;
  msiUrl: string;
  mandatory: boolean;
  releaseNotes: string;
  fileSizeBytes: number | null;
}

export interface GitHubReleaseAsset {
  name: string;
  size: number;
  url: string;
  browser_download_url: string;
}

export interface GitHubRelease {
  tag_name: string;
  body: string | null;
  assets: GitHubReleaseAsset[];
}

export interface ParsedReleaseMeta {
  mandatory: boolean;
  releaseNotes: string;
}

export interface CachedRelease {
  release: GitHubRelease;
  fetchedAt: number;
}
