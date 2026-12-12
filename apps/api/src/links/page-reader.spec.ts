import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { PageReader } from './page-reader';

/** Reads pages this test serves; nothing leaves the machine. */
class LocalPageReader extends PageReader {
  protected override isAllowed = (address: string) => address === '127.0.0.1';
}

describe('PageReader', () => {
  let server: Server;
  let base: string;
  let hits: string[];
  let respond: RequestListener;

  beforeAll(async () => {
    server = createServer((request, response) => {
      hits.push(request.url ?? '');
      respond(request, response);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  beforeEach(() => {
    hits = [];
  });
  afterAll(() => new Promise((resolve) => server.close(resolve)));

  const html = (body: string | Buffer, headers = {}): RequestListener => {
    return (_request, response) =>
      response.writeHead(200, { 'content-type': 'text/html', ...headers }).end(body);
  };
  const nothing = { title: null, description: null };

  it('reads a page, zipped or not, following redirects', async () => {
    const page = html(gzipSync('<title>Oi</title>'), { 'content-encoding': 'gzip' });
    respond = (request, response) =>
      request.url === '/a'
        ? response.writeHead(302, { location: '/b' }).end()
        : page(request, response);
    expect((await new LocalPageReader().read(`${base}/a`)).title).toBe('Oi');
    expect(hits).toEqual(['/a', '/b']);
  });

  it('never opens an address of this machine or of the home network', async () => {
    respond = html('<title>segredo</title>');
    const { port } = new URL(base);
    for (const host of ['127.0.0.1', 'localhost', '[::1]', '0x7f.1']) {
      expect(await new PageReader().read(`http://${host}:${port}/`)).toEqual(nothing);
    }
    expect(hits).toEqual([]);
  });

  it('checks every redirect, not only the first address', async () => {
    const { port } = new URL(base);
    respond = (_request, response) =>
      response.writeHead(302, { location: `http://127.0.0.2:${port}/painel` }).end();
    expect(await new LocalPageReader().read(base)).toEqual(nothing);
    respond = (_request, response) =>
      response.writeHead(302, { location: 'file:///etc/passwd' }).end();
    expect(await new LocalPageReader().read(base)).toEqual(nothing);
    expect(hits).toEqual(['/', '/']);
  });

  it('gives up on endless redirects, errors, and files that are not pages', async () => {
    respond = (_request, response) => response.writeHead(302, { location: '/' }).end();
    expect(await new LocalPageReader().read(base)).toEqual(nothing);
    expect(hits).toHaveLength(6);
    respond = (_request, response) => response.writeHead(404).end('<title>404</title>');
    expect(await new LocalPageReader().read(base)).toEqual(nothing);
    respond = html('<title>x</title>', { 'content-type': 'application/pdf' });
    expect(await new LocalPageReader().read(base)).toEqual(nothing);
  });

  it('stops reading at the cap, even when a small file unzips into a huge one', async () => {
    const bomb = gzipSync(
      Buffer.concat([Buffer.from('<title>Oi</title>'), Buffer.alloc(50_000_000)]),
    );
    respond = html(bomb, { 'content-encoding': 'gzip' });
    expect((await new LocalPageReader().read(base)).title).toBe('Oi');
  });
});
