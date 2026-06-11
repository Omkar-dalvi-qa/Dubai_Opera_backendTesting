import { Request, Response as ExpressResponse } from 'express';
import {
  CachedRelease,
  GitHubRelease,
  GitHubReleaseAsset,
  ParsedReleaseMeta,
  UpdateManifestResponse,
} from './update.types';

const GITHUB_API = 'https://api.github.com';
const CACHE_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 10_000;

const UPDATE_META_PATTERN = /<!--\s*update-meta\s*([\s\S]*?)\s*-->/i;

export class UpdateService {
  private cachedRelease: CachedRelease | null = null;

  private get githubPat(): string {
    const pat = process.env['GITHUB_PAT_KEY'];
    if (!pat) {
      throw new Error('GITHUB_PAT_KEY is not configured');
    }
    return pat;
  }

  private get owner(): string {
    return process.env['GITHUB_RELEASES_OWNER'] ?? 'naivedya-13';
  }

  private get repo(): string {
    return process.env['GITHUB_RELEASES_REPO'] ?? 'opera-pos-releases';
  }

  private githubHeaders(accept = 'application/vnd.github+json'): Record<string, string> {
    return {
      Authorization: `Bearer ${this.githubPat}`,
      Accept: accept,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'nuvio-pos-update-proxy',
    };
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  }

  private parseVersionFromTag(tagName: string): string {
    return tagName.trim().replace(/^v/i, '');
  }

  parseReleaseMeta(body: string | null): ParsedReleaseMeta {
    const rawBody = body ?? '';
    let mandatory = false;
    let releaseNotes = rawBody.trim();

    const match = rawBody.match(UPDATE_META_PATTERN);
    if (match?.[1]) {
      try {
        const meta = JSON.parse(match[1].trim()) as { mandatory?: boolean };
        mandatory = Boolean(meta.mandatory);
      } catch {
        // Ignore invalid metadata; treat update as optional.
      }
      releaseNotes = rawBody.replace(UPDATE_META_PATTERN, '').trim();
    }

    return { mandatory, releaseNotes };
  }

  private findMsiAsset(release: GitHubRelease): GitHubReleaseAsset | null {
    return release.assets.find(asset => asset.name.toLowerCase().endsWith('.msi')) ?? null;
  }

  private async fetchLatestRelease(forceRefresh = false): Promise<GitHubRelease> {
    const now = Date.now();
    if (
      !forceRefresh &&
      this.cachedRelease &&
      now - this.cachedRelease.fetchedAt < CACHE_TTL_MS
    ) {
      return this.cachedRelease.release;
    }

    const url = `${GITHUB_API}/repos/${this.owner}/${this.repo}/releases/latest`;
    const response = await this.fetchWithTimeout(url, {
      method: 'GET',
      headers: this.githubHeaders(),
    });

    if (response.status === 404) {
      throw new Error('No GitHub release found for this repository');
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error('GitHub authentication failed. Check GITHUB_PAT_KEY permissions.');
    }

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`GitHub API error (${response.status}): ${text}`);
    }

    const release = (await response.json()) as GitHubRelease;
    this.cachedRelease = { release, fetchedAt: now };
    return release;
  }

  buildDownloadUrl(req: Request): string {
    const proto = req.get('x-forwarded-proto') ?? req.protocol;
    const host = req.get('x-forwarded-host') ?? req.get('host');
    return `${proto}://${host}/endpoint/v1/pos/update/download`;
  }

  async getUpdateManifest(req: Request): Promise<UpdateManifestResponse> {
    const release = await this.fetchLatestRelease();
    const msiAsset = this.findMsiAsset(release);

    if (!msiAsset) {
      throw new Error('No MSI asset found in the latest GitHub release');
    }

    const { mandatory, releaseNotes } = this.parseReleaseMeta(release.body);

    return {
      latestVersion: this.parseVersionFromTag(release.tag_name),
      msiUrl: this.buildDownloadUrl(req),
      mandatory,
      releaseNotes,
      fileSizeBytes: msiAsset.size ?? null,
    };
  }

  async streamLatestMsi(res: ExpressResponse): Promise<void> {
    const release = await this.fetchLatestRelease();
    const msiAsset = this.findMsiAsset(release);

    if (!msiAsset) {
      throw new Error('No MSI asset found in the latest GitHub release');
    }

    const version = this.parseVersionFromTag(release.tag_name);
    const assetResponse = await this.fetchWithTimeout(msiAsset.url, {
      method: 'GET',
      headers: this.githubHeaders('application/octet-stream'),
    });

    if (assetResponse.status === 401 || assetResponse.status === 403) {
      throw new Error('GitHub asset download authentication failed');
    }

    if (!assetResponse.ok || !assetResponse.body) {
      const text = await assetResponse.text();
      throw new Error(`Failed to download MSI asset (${assetResponse.status}): ${text}`);
    }

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="wrapper_pos-${version}.msi"`,
    );

    const contentLength = assetResponse.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    const reader = assetResponse.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
    } catch (error) {
      if (!res.headersSent) {
        throw error;
      }
      res.end();
      throw error;
    }
  }
}
