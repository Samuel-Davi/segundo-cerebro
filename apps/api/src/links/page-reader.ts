import { Injectable, Logger } from '@nestjs/common';
import { get as httpGet, type IncomingMessage } from 'node:http';
import { get as httpsGet } from 'node:https';
import { isIP } from 'node:net';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import type { Readable } from 'node:stream';
import { decodePage, pageInfoOf, type PageInfo } from './page-info';
import { guardedLookup, isPublicAddress } from './public-address';

const TIMEOUT_MS = 6000;
const MAX_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 5;
const NOTHING: PageInfo = { title: null, description: null };

// No name of ours in it: the sites people keep do not need to know who is asking.
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)',
  accept: 'text/html,application/xhtml+xml,application/json;q=0.5',
  'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8',
  'accept-encoding': 'gzip, deflate, br',
};

/** YouTube hides the title far down its page, so its public embed endpoint is asked instead. */
function youtubeEmbed(url: URL): URL | null {
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const isVideo =
    host === 'youtu.be' ||
    (host === 'youtube.com' && /^\/(watch|shorts\/|live\/|playlist)/.test(url.pathname));
  if (!isVideo) return null;
  const embed = new URL('https://www.youtube.com/oembed?format=json');
  embed.searchParams.set('url', url.href);
  return embed;
}

/**
 * Reads the title of a page someone wants to keep. The address comes from the person, so only
 * the open internet is reachable (see `public-address`), redirects are checked one by one, and
 * time and size are capped. A page that cannot be read is `null` fields, never an error.
 */
@Injectable()
export class PageReader {
  private readonly logger = new Logger(PageReader.name);
  /** Replaced only by tests, which serve pages from this machine. */
  protected isAllowed: (address: string) => boolean = isPublicAddress;

  async read(url: string): Promise<PageInfo> {
    try {
      const target = new URL(url);
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      const embed = youtubeEmbed(target);
      if (embed) {
        const page = await this.download(embed, signal);
        const data = JSON.parse(page.text) as { title?: unknown };
        return typeof data.title === 'string'
          ? { title: data.title.trim().slice(0, 200) || null, description: null }
          : NOTHING;
      }
      const { contentType, text } = await this.download(target, signal);
      return /html/i.test(contentType) ? pageInfoOf(text) : NOTHING;
    } catch (error) {
      // The address stays out of the log: what someone keeps is theirs.
      this.logger.debug(`Page not read: ${error instanceof Error ? error.message : 'unknown'}`);
      return NOTHING;
    }
  }

  private async download(start: URL, signal: AbortSignal) {
    let url = start;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response = await this.open(url, signal);
      const status = response.statusCode ?? 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.destroy();
        url = new URL(response.headers.location, url);
        continue;
      }
      if (status !== 200) {
        response.destroy();
        throw new Error(`Status ${status}`);
      }
      const contentType = response.headers['content-type'] ?? '';
      if (!/html|json/i.test(contentType)) {
        response.destroy();
        return { contentType, text: '' };
      }
      return { contentType, text: decodePage(await firstBytes(response), contentType) };
    }
    throw new Error('Too many redirects');
  }

  private open(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return Promise.reject(new Error('Protocol not allowed'));
    }
    // An address written as an IP never goes through the DNS lookup.
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (isIP(host) && !this.isAllowed(host)) {
      return Promise.reject(new Error('Address not allowed'));
    }
    const get = url.protocol === 'https:' ? httpsGet : httpGet;
    return new Promise((resolve, reject) => {
      get(
        url,
        { headers: HEADERS, signal, agent: false, lookup: guardedLookup((a) => this.isAllowed(a)) },
        resolve,
      ).on('error', reject);
    });
  }
}

/** Unzips and stops at the cap, which also stops a small file that unzips into a huge one. */
async function firstBytes(response: IncomingMessage): Promise<Buffer> {
  const decoder = {
    gzip: createGunzip,
    deflate: createInflate,
    br: createBrotliDecompress,
  }[response.headers['content-encoding'] ?? ''];
  let body: Readable = response;
  if (decoder) {
    const unzipped = decoder();
    response.on('error', (error) => unzipped.destroy(error));
    body = response.pipe(unzipped);
  }
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of body as AsyncIterable<Buffer>) {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= MAX_BYTES) break;
    }
  } finally {
    response.destroy();
  }
  return Buffer.concat(chunks).subarray(0, MAX_BYTES);
}
