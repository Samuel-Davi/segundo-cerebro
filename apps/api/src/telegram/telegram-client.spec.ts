import { HttpTelegramClient } from './telegram-client';

const token = '123:invented-token';
const config = {
  token,
  chatId: '4242',
  userEmail: 'ana@example.com',
  webhookSecret: 'w',
  cronSecret: 'c',
};

function clientAnswering(answer: Response | Error) {
  const doFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>(async () => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { client: new HttpTelegramClient(config, doFetch), doFetch };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const accepted = () => json({ ok: true, result: {} });

describe('HttpTelegramClient', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sends plain text with one button per row, within 8 seconds', async () => {
    const timeout = jest.spyOn(AbortSignal, 'timeout');
    const { client, doFetch } = clientAnswering(accepted());
    await client.send({
      text: '<b>Horta</b> _x_ *y*',
      buttons: [
        { text: 'Feito: Horta', data: 'feito:1' },
        { text: 'Abrir projetos', url: 'https://app.example.com/projetos' },
      ],
    });

    expect(doFetch).toHaveBeenCalledTimes(1);
    const [url, init] = doFetch.mock.calls[0]!;
    expect(url).toBe(`https://api.telegram.org/bot${token}/sendMessage`);
    expect(init).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: expect.any(AbortSignal),
    });
    expect(timeout).toHaveBeenCalledWith(8000);
    // Exact: no `parse_mode`.
    expect(JSON.parse(String(init?.body))).toEqual({
      chat_id: '4242',
      text: '<b>Horta</b> _x_ *y*',
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Feito: Horta', callback_data: 'feito:1' }],
          [{ text: 'Abrir projetos', url: 'https://app.example.com/projetos' }],
        ],
      },
    });
  });

  it('sends no keyboard when there are no buttons', async () => {
    const { client, doFetch } = clientAnswering(accepted());
    await client.send({ text: 'Oi', buttons: [] });
    expect(JSON.parse(String(doFetch.mock.calls[0]![1]?.body))).toEqual({
      chat_id: '4242',
      text: 'Oi',
    });
  });

  it('answers a button', async () => {
    const { client, doFetch } = clientAnswering(accepted());
    await client.answerButton('77');
    const [url, init] = doFetch.mock.calls[0]!;
    expect(url).toBe(`https://api.telegram.org/bot${token}/answerCallbackQuery`);
    expect(JSON.parse(String(init?.body))).toEqual({ callback_query_id: '77' });
  });

  it.each([
    ['ok: false', () => json({ ok: false, description: `Bad Request: bot${token}` })],
    ['status 500', () => new Response('<html>', { status: 500 })],
    ['status 500 with ok: true', () => json({ ok: true }, 500)],
    ['a network error', () => new TypeError(`Failed to parse https://x/bot${token}/sendMessage`)],
  ])('throws on %s, naming the method and never the token', async (_case, answer) => {
    const { client } = clientAnswering(answer());
    const error = await client.send({ text: 'Oi', buttons: [] }).then(
      () => null,
      (reason: Error) => reason,
    );
    expect(error?.message).toContain('sendMessage');
    expect(error?.stack).not.toContain(token);
    expect(error?.cause).toBeUndefined();
  });

  it('refuses to work without a configuration', async () => {
    const doFetch = jest.fn();
    await expect(new HttpTelegramClient(null, doFetch).answerButton('1')).rejects.toThrow(
      'not configured',
    );
    expect(doFetch).not.toHaveBeenCalled();
  });
});
